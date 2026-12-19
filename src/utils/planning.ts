import type {
  EisenhowerQuadrant,
  FocusSession,
  PrayerSettings,
  Routine,
  Task,
} from '../types';
import { addDaysISO, getEffectiveTodayISO, pad2, parseDateISO } from './dates';
import {
  resolveRoutineEffectiveTime24,
  resolveTaskEffectiveTime24,
} from './prayerTimes';
import { isRoutineDueOnDate } from './routines';

export const DEFAULT_TASK_DURATION_MINUTES = 30;

export function getTaskEstimatedMinutes(task: Pick<Task, 'estimatedMinutes'>): number {
  return task.estimatedMinutes && task.estimatedMinutes > 0
    ? task.estimatedMinutes
    : DEFAULT_TASK_DURATION_MINUTES;
}

export function computeDayCapacityStats(
  tasksForDay: Task[],
  availableHoursPerDay: number
): {
  estimatedMinutes: number;
  capacityMinutes: number;
  ratio: number;
  isOverbooked: boolean;
} {
  const estimatedMinutes = tasksForDay
    .filter((t) => t.status === 'active')
    .reduce((sum, t) => sum + getTaskEstimatedMinutes(t), 0);
  const capacityMinutes = Math.max(60, Math.round(availableHoursPerDay * 60));
  const ratio = estimatedMinutes / capacityMinutes;
  return {
    estimatedMinutes,
    capacityMinutes,
    ratio,
    isOverbooked: estimatedMinutes > capacityMinutes,
  };
}

export function getMorningOverdueAndPending(tasks: Task[], todayISO: string): Task[] {
  return tasks
    .filter((t) => t.status === 'active' && t.dueDate !== null && t.dueDate < todayISO)
    .sort((a, b) => {
      if ((a.dueDate ?? '') !== (b.dueDate ?? '')) {
        return (a.dueDate ?? '').localeCompare(b.dueDate ?? '');
      }
      return a.priority - b.priority;
    });
}

export function getMorningCandidateTasks(tasks: Task[], todayISO: string): Task[] {
  return tasks
    .filter(
      (t) =>
        t.status === 'active' &&
        (t.dueDate === null || t.dueDate > todayISO)
    )
    .sort((a, b) => {
      // Inbox & undated tasks first, then nearest upcoming
      const aNoDate = a.dueDate === null ? 0 : 1;
      const bNoDate = b.dueDate === null ? 0 : 1;
      if (aNoDate !== bNoDate) return aNoDate - bNoDate;
      if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
        return a.dueDate.localeCompare(b.dueDate);
      }
      return a.priority - b.priority;
    });
}

export function isAfterEveningThreshold(
  eveningTime24: string,
  now: Date = new Date()
): boolean {
  const [hStr, mStr] = eveningTime24.split(':');
  const targetMin = (Number(hStr) || 20) * 60 + (Number(mStr) || 0);
  const currentMin = now.getHours() * 60 + now.getMinutes();
  return currentMin >= targetMin;
}

export function getEveningUnfinishedTasks(tasks: Task[], todayISO: string): Task[] {
  return tasks
    .filter((t) => t.status === 'active' && t.dueDate !== null && t.dueDate <= todayISO)
    .sort((a, b) => a.priority - b.priority || a.order - b.order);
}

// --- Time Blocking Helpers ---

export function time24ToMinutes(time24: string): number {
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function minutesToTime24(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 45, Math.round(totalMinutes)));
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function snapTo15Minutes(totalMinutes: number): number {
  return Math.round(totalMinutes / 15) * 15;
}

export interface TimelineBlock {
  id: string;
  kind: 'task' | 'routine' | 'focus';
  title: string;
  startMinutes: number;
  durationMinutes: number;
  color: string;
  completed: boolean;
  taskId?: string;
  routineId?: string;
  hasOverlap?: boolean;
}

export function buildDayTimelineBlocks(params: {
  dateISO: string;
  tasks: Task[];
  routines: Routine[];
  routineCompletionSet: Set<string>;
  focusSessions: FocusSession[];
  projectColorsById: Record<string, string>;
  dayStartsAt: string;
  dayStartHour: number;
  dayEndHour: number;
  defaultColor?: string;
  prayerSettings?: PrayerSettings;
  prayerFeatureEnabled?: boolean;
}): {
  blocks: TimelineBlock[];
  unscheduledTasks: Task[];
} {
  const {
    dateISO,
    tasks,
    routines,
    routineCompletionSet,
    focusSessions,
    projectColorsById,
    dayStartsAt,
    dayStartHour,
    dayEndHour,
    defaultColor = '#0f766e',
    prayerSettings,
    prayerFeatureEnabled = true,
  } = params;

  const minMinute = dayStartHour * 60;
  const maxMinute = dayEndHour * 60;

  const dayTasks = tasks.filter(
    (t) => t.status === 'active' && t.dueDate === dateISO
  );
  const resolvedTaskTime = (task: Task): string | null =>
    prayerSettings
      ? resolveTaskEffectiveTime24(task, dateISO, prayerSettings, prayerFeatureEnabled)
      : task.dueTime;

  const unscheduledTasks = dayTasks.filter((t) => !resolvedTaskTime(t));

  const rawBlocks: TimelineBlock[] = [];

  for (const task of dayTasks) {
    const effTime = resolvedTaskTime(task);
    if (!effTime) continue;
    const start = time24ToMinutes(effTime);
    const dur = Math.max(15, getTaskEstimatedMinutes(task));
    if (start + dur <= minMinute || start >= maxMinute) continue;
    rawBlocks.push({
      id: `tb_task_${task.id}`,
      kind: 'task',
      title: task.title,
      startMinutes: Math.max(minMinute, start),
      durationMinutes: Math.min(maxMinute - Math.max(minMinute, start), dur),
      color: (task.projectId && projectColorsById[task.projectId]) || defaultColor,
      completed: false,
      taskId: task.id,
    });
  }

  for (const routine of routines) {
    if (!isRoutineDueOnDate(routine, dateISO)) continue;
    const effTime = prayerSettings
      ? resolveRoutineEffectiveTime24(routine, dateISO, prayerSettings, prayerFeatureEnabled)
      : routine.timeOfDay;
    if (!effTime) continue;
    const start = time24ToMinutes(effTime);
    const dur = 30;
    if (start + dur <= minMinute || start >= maxMinute) continue;
    rawBlocks.push({
      id: `tb_routine_${routine.id}`,
      kind: 'routine',
      title: routine.title,
      startMinutes: Math.max(minMinute, start),
      durationMinutes: Math.min(maxMinute - Math.max(minMinute, start), dur),
      color: (routine.projectId && projectColorsById[routine.projectId]) || '#7c3aed',
      completed: routineCompletionSet.has(`${routine.id}__${dateISO}`),
      routineId: routine.id,
    });
  }

  for (const session of focusSessions) {
    if (session.phase !== 'focus') continue;
    const dt = new Date(session.startedAt);
    if (Number.isNaN(dt.getTime())) continue;
    if (getEffectiveTodayISO(dayStartsAt, dt) !== dateISO) continue;
    const start = dt.getHours() * 60 + dt.getMinutes();
    const dur = Math.max(15, session.durationMinutes || 25);
    if (start + dur <= minMinute || start >= maxMinute) continue;
    rawBlocks.push({
      id: `tb_focus_${session.id}`,
      kind: 'focus',
      title: session.taskTitle || 'Focus',
      startMinutes: Math.max(minMinute, start),
      durationMinutes: Math.min(maxMinute - Math.max(minMinute, start), dur),
      color: (session.projectId && projectColorsById[session.projectId]) || '#059669',
      completed: true,
      taskId: session.taskId ?? undefined,
    });
  }

  const blocksWithOverlaps = detectTimeBlockOverlaps(rawBlocks);
  return { blocks: blocksWithOverlaps, unscheduledTasks };
}

export function detectTimeBlockOverlaps(blocks: TimelineBlock[]): TimelineBlock[] {
  const sorted = [...blocks].sort((a, b) => a.startMinutes - b.startMinutes);
  return sorted.map((blk, i) => {
    const endA = blk.startMinutes + blk.durationMinutes;
    const overlaps = sorted.some((other, j) => {
      if (i === j) return false;
      // Focus logs are historical records; warn when scheduled tasks/routines overlap each other
      if (blk.kind === 'focus' || other.kind === 'focus') return false;
      const endB = other.startMinutes + other.durationMinutes;
      return blk.startMinutes < endB && other.startMinutes < endA;
    });
    return { ...blk, hasOverlap: overlaps };
  });
}

// --- Eisenhower Matrix Classifier ---

export function isTaskUrgent(task: Task, todayISO: string): boolean {
  if (!task.dueDate) return false;
  const twoDaysOutISO = addDaysISO(todayISO, 2);
  // Overdue or due within 48 hours (today, tomorrow, day after tomorrow)
  return task.dueDate <= twoDaysOutISO;
}

export function isTaskImportant(task: Task): boolean {
  return task.priority === 1 || task.priority === 2;
}

export function getTaskQuadrant(task: Task, todayISO: string): EisenhowerQuadrant {
  if (task.eisenhowerOverride) {
    return task.eisenhowerOverride;
  }
  const important = isTaskImportant(task);
  const urgent = isTaskUrgent(task, todayISO);
  if (important && urgent) return 'do';
  if (important && !urgent) return 'schedule';
  if (!important && urgent) return 'delegate';
  return 'eliminate';
}

export function groupTasksByQuadrant(
  tasks: Task[],
  todayISO: string
): Record<EisenhowerQuadrant, Task[]> {
  const grouped: Record<EisenhowerQuadrant, Task[]> = {
    do: [],
    schedule: [],
    delegate: [],
    eliminate: [],
  };

  for (const task of tasks) {
    if (task.status !== 'active') continue;
    const q = getTaskQuadrant(task, todayISO);
    grouped[q].push(task);
  }

  for (const key of ['do', 'schedule', 'delegate', 'eliminate'] as EisenhowerQuadrant[]) {
    grouped[key].sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      if ((a.dueDate ?? '9999-12-31') !== (b.dueDate ?? '9999-12-31')) {
        return (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
      }
      return a.order - b.order;
    });
  }

  return grouped;
}

// Helper for date comparison safely with local Date
export function formatTime24FromDate(dt: Date = new Date()): string {
  return `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

export function isSameMonthDay(isoA: string, isoB: string): boolean {
  const a = parseDateISO(isoA);
  const b = parseDateISO(isoB);
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
