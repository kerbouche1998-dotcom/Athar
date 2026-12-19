import type {
  FocusSession,
  HistoryEntry,
  Language,
  Priority,
  Project,
  Routine,
  RoutineCompletion,
  StatsPeriod,
  Task,
} from '../types';
import {
  addDaysISO,
  diffDaysISO,
  formatDateISO,
  getEffectiveTodayISO,
  getStartOfWeekISO,
  parseDateISO,
} from './dates';
import { buildCompletionSet, isRoutineDoneOnDate, isRoutineDueOnDate } from './routines';

export interface DailyChartPoint {
  dateISO: string;
  label: string;
  completedTasks: number;
  focusMinutes: number;
  routinesDone: number;
}

export interface HeatmapCell {
  dateISO: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ProjectBreakdownItem {
  projectId: string | null;
  name: string;
  color: string;
  completedTasks: number;
  focusMinutes: number;
}

export interface PriorityBreakdownItem {
  priority: Priority;
  color: string;
  count: number;
}

export type TimeBucket = 'morning' | 'afternoon' | 'evening' | 'night';

export interface ProductivityInsights {
  bestWeekday: number | null; // 0..6
  bestWeekdayCount: number;
  bestTimeOfDay: TimeBucket | null;
  dailyAverageTasks: number;
}

export interface WeeklySummary {
  weekStartISO: string;
  weekEndISO: string;
  tasksCompleted: number;
  prevWeekTasksCompleted: number;
  deltaTasks: number;
  routinesDone: number;
  focusMinutes: number;
  activeDays: number;
}

export interface ProductivityStats {
  period: StatsPeriod;
  startISO: string;
  endISO: string;
  completedTasks: number;
  completionRate: number;
  totalFocusMinutes: number;
  routineCompletionRate: number;
  routinesDoneCount: number;
  routinesScheduledCount: number;
  currentStreak: number;
  bestStreak: number;
  dailySeries: DailyChartPoint[];
  heatmapWeeks: HeatmapCell[][];
  byProject: ProjectBreakdownItem[];
  byPriority: PriorityBreakdownItem[];
  insights: ProductivityInsights;
  weeklySummary: WeeklySummary;
}

function isoToEffectiveDate(
  isoTimestamp: string,
  dayStartsAt: string = '00:00'
): { dateISO: string; hour: number; weekday: number } | null {
  if (!isoTimestamp) return null;
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return null;
  const dateISO = getEffectiveTodayISO(dayStartsAt, dt);
  const effectiveDt = parseDateISO(dateISO);
  return {
    dateISO,
    hour: dt.getHours(),
    weekday: effectiveDt.getDay(),
  };
}

export function getPeriodRange(
  period: StatsPeriod,
  todayISO: string,
  weekStartDay: 0 | 1 | 5 | 6
): { startISO: string; endISO: string } {
  if (period === 'today') {
    return { startISO: todayISO, endISO: todayISO };
  }
  if (period === 'week') {
    const startISO = getStartOfWeekISO(todayISO, weekStartDay);
    return { startISO, endISO: addDaysISO(startISO, 6) };
  }
  if (period === 'month') {
    const dt = parseDateISO(todayISO);
    const first = formatDateISO(new Date(dt.getFullYear(), dt.getMonth(), 1, 12, 0, 0));
    const last = formatDateISO(new Date(dt.getFullYear(), dt.getMonth() + 1, 0, 12, 0, 0));
    return { startISO: first, endISO: last };
  }
  // year
  const dt = parseDateISO(todayISO);
  return {
    startISO: `${dt.getFullYear()}-01-01`,
    endISO: `${dt.getFullYear()}-12-31`,
  };
}

export function getTimeBucket(hour: number): TimeBucket {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'night';
}

export function computeActivityStreaks(
  activeDatesSet: Set<string>,
  todayISO: string
): { currentStreak: number; bestStreak: number } {
  if (activeDatesSet.size === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const sorted = Array.from(activeDatesSet).sort();
  let bestStreak = 0;
  let running = 0;
  let prev: string | null = null;

  for (const d of sorted) {
    if (d > todayISO) continue;
    if (prev && diffDaysISO(prev, d) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prev = d;
  }

  let currentStreak = 0;
  let cursor = activeDatesSet.has(todayISO) ? todayISO : addDaysISO(todayISO, -1);
  while (activeDatesSet.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysISO(cursor, -1);
  }

  return { currentStreak, bestStreak };
}

function getHeatmapLevel(count: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (count === 1) return 1;
  if (count <= 3) return 2;
  if (count <= 5) return 3;
  return 4;
}

export interface ComputeStatsParams {
  tasks: Task[];
  history: HistoryEntry[];
  routines: Routine[];
  routineCompletions: RoutineCompletion[];
  focusSessions: FocusSession[];
  projects: Project[];
  period: StatsPeriod;
  todayISO: string;
  weekStartDay: 0 | 1 | 5 | 6;
  dayStartsAt?: string;
  lang: Language;
}

export function computeProductivityStats(params: ComputeStatsParams): ProductivityStats {
  const {
    tasks,
    history,
    routines,
    routineCompletions,
    focusSessions,
    projects,
    period,
    todayISO,
    weekStartDay,
    dayStartsAt = '00:00',
    lang,
  } = params;

  const { startISO, endISO } = getPeriodRange(period, todayISO, weekStartDay);
  const clampedEndISO = endISO > todayISO ? todayISO : endISO;

  const taskMap = new Map(tasks.map((t) => [t.id, t]));
  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const completionSet = buildCompletionSet(routineCompletions);

  // Deduplicate completions using history entries; also map activity per day globally
  const dayTasksCount = new Map<string, number>();
  const dayFocusMinutes = new Map<string, number>();
  const dayRoutinesCount = new Map<string, number>();
  const activeDatesSet = new Set<string>();

  const periodHistoryEntries: Array<{
    entry: HistoryEntry;
    dateISO: string;
    hour: number;
    weekday: number;
  }> = [];

  for (const entry of history) {
    const parsed = isoToEffectiveDate(entry.completedAt, dayStartsAt);
    if (!parsed) continue;
    dayTasksCount.set(parsed.dateISO, (dayTasksCount.get(parsed.dateISO) ?? 0) + 1);
    activeDatesSet.add(parsed.dateISO);
    if (parsed.dateISO >= startISO && parsed.dateISO <= endISO) {
      periodHistoryEntries.push({ entry, ...parsed });
    }
  }

  for (const comp of routineCompletions) {
    if (comp.status !== 'done') continue;
    dayRoutinesCount.set(comp.dateISO, (dayRoutinesCount.get(comp.dateISO) ?? 0) + 1);
    activeDatesSet.add(comp.dateISO);
  }

  const periodFocusSessions: Array<{
    session: FocusSession;
    dateISO: string;
    hour: number;
    weekday: number;
  }> = [];

  for (const session of focusSessions) {
    if (session.phase !== 'focus' || session.durationMinutes <= 0) continue;
    const parsed = isoToEffectiveDate(session.startedAt, dayStartsAt);
    if (!parsed) continue;
    dayFocusMinutes.set(
      parsed.dateISO,
      (dayFocusMinutes.get(parsed.dateISO) ?? 0) + session.durationMinutes
    );
    activeDatesSet.add(parsed.dateISO);
    if (parsed.dateISO >= startISO && parsed.dateISO <= endISO) {
      periodFocusSessions.push({ session, ...parsed });
    }
  }

  const completedTasks = periodHistoryEntries.length;
  const totalFocusMinutes = periodFocusSessions.reduce(
    (sum, item) => sum + item.session.durationMinutes,
    0
  );

  // Completion rate: completed in period / (completed in period + active tasks due in period)
  const pendingDueInPeriod = tasks.filter(
    (t) =>
      t.status === 'active' &&
      t.dueDate !== null &&
      t.dueDate >= startISO &&
      t.dueDate <= endISO
  ).length;
  const completionDenom = completedTasks + pendingDueInPeriod;
  const completionRate =
    completionDenom === 0 ? 0 : Math.round((completedTasks / completionDenom) * 100);

  // Routine adherence in period (up to today)
  let routinesScheduledCount = 0;
  let routinesDoneCount = 0;
  if (clampedEndISO >= startISO && routines.length > 0) {
    const span = Math.min(366, Math.max(0, diffDaysISO(startISO, clampedEndISO) + 1));
    for (let i = 0; i < span; i++) {
      const d = addDaysISO(startISO, i);
      for (const routine of routines) {
        if (isRoutineDueOnDate(routine, d, true)) {
          routinesScheduledCount += 1;
          if (isRoutineDoneOnDate(routine.id, d, completionSet)) {
            routinesDoneCount += 1;
          }
        }
      }
    }
  }
  const routineCompletionRate =
    routinesScheduledCount === 0
      ? 0
      : Math.round((routinesDoneCount / routinesScheduledCount) * 100);

  // Streaks across all activity
  const { currentStreak, bestStreak } = computeActivityStreaks(activeDatesSet, todayISO);

  // Daily chart series
  const dailySeries: DailyChartPoint[] = [];
  if (period === 'year') {
    const dt = parseDateISO(todayISO);
    const year = dt.getFullYear();
    const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
    for (let m = 0; m < 12; m++) {
      const monthPrefix = `${year}-${m + 1 < 10 ? `0${m + 1}` : m + 1}`;
      let mTasks = 0;
      let mFocus = 0;
      let mRoutines = 0;
      for (const [d, c] of dayTasksCount.entries()) {
        if (d.startsWith(monthPrefix)) mTasks += c;
      }
      for (const [d, mins] of dayFocusMinutes.entries()) {
        if (d.startsWith(monthPrefix)) mFocus += mins;
      }
      for (const [d, c] of dayRoutinesCount.entries()) {
        if (d.startsWith(monthPrefix)) mRoutines += c;
      }
      const label = new Intl.DateTimeFormat(locale, { month: 'short' }).format(
        new Date(year, m, 15, 12, 0, 0)
      );
      dailySeries.push({
        dateISO: `${monthPrefix}-01`,
        label,
        completedTasks: mTasks,
        focusMinutes: mFocus,
        routinesDone: mRoutines,
      });
    }
  } else {
    const seriesStart = period === 'today' ? addDaysISO(todayISO, -6) : startISO;
    const seriesEnd = period === 'today' ? todayISO : endISO;
    const span = Math.min(31, Math.max(1, diffDaysISO(seriesStart, seriesEnd) + 1));
    const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
    for (let i = 0; i < span; i++) {
      const d = addDaysISO(seriesStart, i);
      const dt = parseDateISO(d);
      const label =
        period === 'week' || period === 'today'
          ? new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(dt)
          : `${dt.getDate()}`;
      dailySeries.push({
        dateISO: d,
        label,
        completedTasks: dayTasksCount.get(d) ?? 0,
        focusMinutes: dayFocusMinutes.get(d) ?? 0,
        routinesDone: dayRoutinesCount.get(d) ?? 0,
      });
    }
  }

  // GitHub-style Activity Heatmap (last 16 weeks aligned to weekStartDay)
  const currentWeekStart = getStartOfWeekISO(todayISO, weekStartDay);
  const totalHeatmapWeeks = 16;
  const heatmapOrigin = addDaysISO(currentWeekStart, -(totalHeatmapWeeks - 1) * 7);
  const heatmapWeeks: HeatmapCell[][] = [];

  for (let w = 0; w < totalHeatmapWeeks; w++) {
    const weekCol: HeatmapCell[] = [];
    for (let d = 0; d < 7; d++) {
      const dateISO = addDaysISO(heatmapOrigin, w * 7 + d);
      if (dateISO > todayISO) {
        weekCol.push({ dateISO, count: 0, level: 0 });
        continue;
      }
      const tCount = dayTasksCount.get(dateISO) ?? 0;
      const rCount = dayRoutinesCount.get(dateISO) ?? 0;
      const fSessions = Math.ceil((dayFocusMinutes.get(dateISO) ?? 0) / 25);
      const count = tCount + rCount + fSessions;
      weekCol.push({
        dateISO,
        count,
        level: getHeatmapLevel(count),
      });
    }
    heatmapWeeks.push(weekCol);
  }

  // Breakdown by project
  const projectAgg = new Map<string, ProjectBreakdownItem>();
  const ensureProjAgg = (projectId: string | null) => {
    const key = projectId ?? '__none__';
    if (!projectAgg.has(key)) {
      const proj = projectId ? projectMap.get(projectId) : null;
      projectAgg.set(key, {
        projectId,
        name: proj ? proj.name : lang === 'ar' ? 'الوارد / بدون مشروع' : 'Inbox / No Project',
        color: proj ? proj.color : '#64748b',
        completedTasks: 0,
        focusMinutes: 0,
      });
    }
    return projectAgg.get(key)!;
  };

  for (const item of periodHistoryEntries) {
    const rec = ensureProjAgg(item.entry.projectId);
    rec.completedTasks += 1;
  }
  for (const item of periodFocusSessions) {
    const rec = ensureProjAgg(item.session.projectId);
    rec.focusMinutes += item.session.durationMinutes;
  }
  const byProject = Array.from(projectAgg.values()).sort(
    (a, b) => b.completedTasks * 20 + b.focusMinutes - (a.completedTasks * 20 + a.focusMinutes)
  );

  // Breakdown by priority
  const priorityCounts: Record<Priority, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
  for (const item of periodHistoryEntries) {
    const sourceTask = taskMap.get(item.entry.taskId);
    const priority: Priority = item.entry.priority ?? sourceTask?.priority ?? 4;
    priorityCounts[priority] += 1;
  }
  const byPriority: PriorityBreakdownItem[] = [
    { priority: 1, color: '#dc2626', count: priorityCounts[1] },
    { priority: 2, color: '#ea580c', count: priorityCounts[2] },
    { priority: 3, color: '#2563eb', count: priorityCounts[3] },
    { priority: 4, color: '#64748b', count: priorityCounts[4] },
  ];

  // Insights (from period, falling back to overall if period has 0 items)
  const insightEntries =
    periodHistoryEntries.length > 0 || periodFocusSessions.length > 0
      ? { tasks: periodHistoryEntries, focus: periodFocusSessions }
      : {
          tasks: history
            .map((entry) => {
              const p = isoToEffectiveDate(entry.completedAt, dayStartsAt);
              return p ? { entry, ...p } : null;
            })
            .filter(Boolean) as Array<{
            entry: HistoryEntry;
            dateISO: string;
            hour: number;
            weekday: number;
          }>,
          focus: focusSessions
            .filter((s) => s.phase === 'focus')
            .map((session) => {
              const p = isoToEffectiveDate(session.startedAt, dayStartsAt);
              return p ? { session, ...p } : null;
            })
            .filter(Boolean) as Array<{
            session: FocusSession;
            dateISO: string;
            hour: number;
            weekday: number;
          }>,
        };

  const weekdayBuckets = [0, 0, 0, 0, 0, 0, 0];
  const timeBuckets: Record<TimeBucket, number> = {
    morning: 0,
    afternoon: 0,
    evening: 0,
    night: 0,
  };

  for (const item of insightEntries.tasks) {
    weekdayBuckets[item.weekday] += 1;
    timeBuckets[getTimeBucket(item.hour)] += 1;
  }
  for (const item of insightEntries.focus) {
    weekdayBuckets[item.weekday] += 1;
    timeBuckets[getTimeBucket(item.hour)] += 1;
  }

  let bestWeekday: number | null = null;
  let bestWeekdayCount = 0;
  weekdayBuckets.forEach((cnt, wd) => {
    if (cnt > bestWeekdayCount) {
      bestWeekdayCount = cnt;
      bestWeekday = wd;
    }
  });

  let bestTimeOfDay: TimeBucket | null = null;
  let bestTimeCount = 0;
  (Object.keys(timeBuckets) as TimeBucket[]).forEach((bucket) => {
    if (timeBuckets[bucket] > bestTimeCount) {
      bestTimeCount = timeBuckets[bucket];
      bestTimeOfDay = bucket;
    }
  });

  const periodDaysCount = Math.max(1, diffDaysISO(startISO, clampedEndISO >= startISO ? clampedEndISO : startISO) + 1);
  const dailyAverageTasks = Number((completedTasks / periodDaysCount).toFixed(1));

  // Weekly Summary (always current week respecting weekStartDay)
  const weekStartISO = getStartOfWeekISO(todayISO, weekStartDay);
  const weekEndISO = addDaysISO(weekStartISO, 6);
  const prevWeekStartISO = addDaysISO(weekStartISO, -7);
  const prevWeekEndISO = addDaysISO(weekStartISO, -1);

  let wkTasks = 0;
  let prevWkTasks = 0;
  let wkRoutines = 0;
  let wkFocus = 0;
  const wkActiveDays = new Set<string>();

  for (let i = 0; i < 7; i++) {
    const d = addDaysISO(weekStartISO, i);
    const pd = addDaysISO(prevWeekStartISO, i);
    const tC = dayTasksCount.get(d) ?? 0;
    const rC = dayRoutinesCount.get(d) ?? 0;
    const fM = dayFocusMinutes.get(d) ?? 0;
    wkTasks += tC;
    wkRoutines += rC;
    wkFocus += fM;
    if (tC + rC + fM > 0) wkActiveDays.add(d);
    if (pd <= prevWeekEndISO) {
      prevWkTasks += dayTasksCount.get(pd) ?? 0;
    }
  }

  return {
    period,
    startISO,
    endISO,
    completedTasks,
    completionRate,
    totalFocusMinutes,
    routineCompletionRate,
    routinesDoneCount,
    routinesScheduledCount,
    currentStreak,
    bestStreak,
    dailySeries,
    heatmapWeeks,
    byProject,
    byPriority,
    insights: {
      bestWeekday,
      bestWeekdayCount,
      bestTimeOfDay,
      dailyAverageTasks,
    },
    weeklySummary: {
      weekStartISO,
      weekEndISO,
      tasksCompleted: wkTasks,
      prevWeekTasksCompleted: prevWkTasks,
      deltaTasks: wkTasks - prevWkTasks,
      routinesDone: wkRoutines,
      focusMinutes: wkFocus,
      activeDays: wkActiveDays.size,
    },
  };
}
