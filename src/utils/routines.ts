import type {
  PrayerAnchor,
  Routine,
  RoutineCompletion,
  RoutineDayStatus,
  RoutineDurationType,
  RoutineRepeatType,
  RoutineRuleSegment,
} from '../types';
import { addDaysISO, diffDaysISO, parseDateISO } from './dates';

export function computeRoutineEndDate(
  startDate: string,
  durationType: RoutineDurationType,
  durationDays: number | null,
  explicitEndDate: string | null = null
): string | null {
  if (durationType === 'forever') return null;
  if (durationType === 'until') return explicitEndDate;
  const days = Math.max(1, durationDays ?? 30);
  return addDaysISO(startDate, days - 1);
}

function matchesRuleSegment(
  dateISO: string,
  repeatType: RoutineRepeatType,
  weekdays: number[],
  intervalDays: number,
  anchorDate: string
): boolean {
  if (repeatType === 'daily') return true;
  if (repeatType === 'weekdays') {
    const dt = parseDateISO(dateISO);
    const list = weekdays.length > 0 ? weekdays : [dt.getDay()];
    return list.includes(dt.getDay());
  }
  const interval = Math.max(1, intervalDays || 1);
  const diff = diffDaysISO(anchorDate, dateISO);
  return diff >= 0 && diff % interval === 0;
}

export function isRoutineDueOnDate(
  routine: Routine,
  dateISO: string,
  ignoreArchived: boolean = false
): boolean {
  if (!ignoreArchived && routine.archived) return false;
  if (dateISO < routine.startDate) return false;
  if (routine.endDate && dateISO > routine.endDate) return false;

  const segments = routine.historySegments ?? [];
  for (const seg of segments) {
    if (dateISO >= seg.fromDate && (!seg.toDate || dateISO <= seg.toDate)) {
      return matchesRuleSegment(
        dateISO,
        seg.repeatType,
        seg.weekdays,
        seg.intervalDays,
        seg.anchorDate
      );
    }
  }

  const effectiveFrom = routine.ruleEffectiveFrom || routine.startDate;
  if (dateISO < effectiveFrom) {
    return false;
  }

  return matchesRuleSegment(
    dateISO,
    routine.repeatType,
    routine.weekdays,
    routine.intervalDays,
    effectiveFrom
  );
}

export function makeCompletionId(routineId: string, dateISO: string): string {
  return `${routineId}__${dateISO}`;
}

export function buildCompletionSet(completions: RoutineCompletion[]): Set<string> {
  const set = new Set<string>();
  for (const c of completions) {
    if (c.status === 'done') {
      set.add(makeCompletionId(c.routineId, c.dateISO));
    }
  }
  return set;
}

export function isRoutineDoneOnDate(
  routineId: string,
  dateISO: string,
  completionSet: Set<string>
): boolean {
  return completionSet.has(makeCompletionId(routineId, dateISO));
}

export function getRoutineDayStatus(
  routine: Routine,
  dateISO: string,
  effectiveTodayISO: string,
  completionSet: Set<string>
): RoutineDayStatus {
  if (isRoutineDoneOnDate(routine.id, dateISO, completionSet)) {
    return 'done';
  }
  if (!isRoutineDueOnDate(routine, dateISO)) {
    return 'not_scheduled';
  }
  if (dateISO < effectiveTodayISO) {
    return 'missed';
  }
  return 'not_yet';
}

export interface RoutineStats {
  dayIndex: number;
  totalDays: number | null;
  isEnded: boolean;
  scheduledCount: number;
  doneCount: number;
  missedCount: number;
  completionRate: number;
  currentStreak: number;
  bestStreak: number;
}

export function computeRoutineStats(
  routine: Routine,
  completionSet: Set<string>,
  effectiveTodayISO: string
): RoutineStats {
  const totalDays =
    routine.durationType === 'forever' || !routine.endDate
      ? null
      : Math.max(1, diffDaysISO(routine.startDate, routine.endDate) + 1);

  const isEnded = Boolean(routine.endDate && effectiveTodayISO > routine.endDate);

  const rawElapsed = diffDaysISO(routine.startDate, effectiveTodayISO) + 1;
  const dayIndex =
    rawElapsed < 0
      ? 0
      : totalDays !== null
        ? Math.min(rawElapsed, totalDays)
        : rawElapsed;

  const upperBound =
    routine.endDate && routine.endDate < effectiveTodayISO
      ? routine.endDate
      : effectiveTodayISO;

  let scheduledCount = 0;
  let doneCount = 0;
  let missedCount = 0;
  let runningStreak = 0;
  let bestStreak = 0;

  if (upperBound >= routine.startDate) {
    const span = Math.min(3660, diffDaysISO(routine.startDate, upperBound) + 1);
    const startCursor =
      span < diffDaysISO(routine.startDate, upperBound) + 1
        ? addDaysISO(upperBound, -(span - 1))
        : routine.startDate;

    const scheduledStates: boolean[] = [];

    for (let i = 0; i < span; i++) {
      const d = addDaysISO(startCursor, i);
      if (isRoutineDueOnDate(routine, d, true)) {
        scheduledCount += 1;
        const done = isRoutineDoneOnDate(routine.id, d, completionSet);
        if (done) {
          doneCount += 1;
          runningStreak += 1;
          if (runningStreak > bestStreak) bestStreak = runningStreak;
          scheduledStates.push(true);
        } else {
          if (d < effectiveTodayISO) {
            missedCount += 1;
          }
          // Today not-yet doesn't wipe running streak check before today; handled below
          if (d < effectiveTodayISO) {
            runningStreak = 0;
          }
          scheduledStates.push(false);
        }
      }
    }

    // Recompute currentStreak accurately from the end of scheduled days up to upperBound
    let streak = 0;
    let idx = scheduledStates.length - 1;
    // If the very last day is effectiveTodayISO and it is scheduled & not yet done, check streak up to previous scheduled day
    const lastScheduledIsTodayPending =
      upperBound === effectiveTodayISO &&
      isRoutineDueOnDate(routine, effectiveTodayISO) &&
      !isRoutineDoneOnDate(routine.id, effectiveTodayISO, completionSet);
    if (lastScheduledIsTodayPending && idx >= 0) {
      idx -= 1;
    }
    while (idx >= 0 && scheduledStates[idx]) {
      streak += 1;
      idx -= 1;
    }
    runningStreak = streak;
  }

  const denominator = scheduledCount > 0 ? scheduledCount : 1;
  const completionRate =
    scheduledCount === 0 ? 0 : Math.round((doneCount / denominator) * 100);

  return {
    dayIndex,
    totalDays,
    isEnded,
    scheduledCount,
    doneCount,
    missedCount,
    completionRate,
    currentStreak: runningStreak,
    bestStreak,
  };
}

export interface RoutineRuleEditPatch {
  title?: string;
  notes?: string;
  repeatType?: RoutineRepeatType;
  weekdays?: number[];
  intervalDays?: number;
  durationType?: RoutineDurationType;
  durationDays?: number | null;
  endDate?: string | null;
  timeOfDay?: string | null;
  prayerAnchor?: PrayerAnchor | null;
  reminderOffsetMinutes?: number | null;
  projectId?: string | null;
  labelIds?: string[];
  priority?: Routine['priority'];
}

export function applyRoutineEditFromToday(
  routine: Routine,
  patch: RoutineRuleEditPatch,
  effectiveTodayISO: string
): Routine {
  const prevEffective = routine.ruleEffectiveFrom || routine.startDate;
  const scheduleChanged =
    (patch.repeatType !== undefined && patch.repeatType !== routine.repeatType) ||
    (patch.intervalDays !== undefined && patch.intervalDays !== routine.intervalDays) ||
    (patch.weekdays !== undefined &&
      JSON.stringify(patch.weekdays) !== JSON.stringify(routine.weekdays));

  let nextSegments = [...(routine.historySegments ?? [])];
  let nextEffectiveFrom = prevEffective;

  if (scheduleChanged && effectiveTodayISO > prevEffective) {
    const yesterday = addDaysISO(effectiveTodayISO, -1);
    const frozen: RoutineRuleSegment = {
      fromDate: prevEffective,
      toDate: yesterday,
      repeatType: routine.repeatType,
      weekdays: [...routine.weekdays],
      intervalDays: routine.intervalDays,
      anchorDate: prevEffective,
    };
    nextSegments = [...nextSegments, frozen];
    nextEffectiveFrom = effectiveTodayISO;
  }

  const nextDurationType = patch.durationType ?? routine.durationType;
  const nextDurationDays =
    patch.durationDays !== undefined ? patch.durationDays : routine.durationDays;
  const nextEndDate =
    patch.endDate !== undefined
      ? patch.endDate
      : computeRoutineEndDate(
          routine.startDate,
          nextDurationType,
          nextDurationDays,
          routine.endDate
        );

  return {
    ...routine,
    ...patch,
    ruleEffectiveFrom: nextEffectiveFrom,
    historySegments: nextSegments,
    endDate: nextEndDate,
    updatedAt: new Date().toISOString(),
  };
}

export interface MissedRoutineOccurrence {
  routine: Routine;
  dateISO: string;
}

export function getMissedRoutineLogs(
  routines: Routine[],
  completionSet: Set<string>,
  effectiveTodayISO: string,
  lookbackDays: number = 30
): MissedRoutineOccurrence[] {
  const missed: MissedRoutineOccurrence[] = [];
  const windowStart = addDaysISO(effectiveTodayISO, -lookbackDays);

  for (const routine of routines) {
    if (routine.archived) continue;
    const scanStart = routine.startDate > windowStart ? routine.startDate : windowStart;
    const yesterday = addDaysISO(effectiveTodayISO, -1);
    const scanEnd =
      routine.endDate && routine.endDate < yesterday ? routine.endDate : yesterday;

    if (scanEnd < scanStart) continue;
    const span = diffDaysISO(scanStart, scanEnd) + 1;
    for (let i = 0; i < span; i++) {
      const d = addDaysISO(scanStart, i);
      if (
        isRoutineDueOnDate(routine, d) &&
        !isRoutineDoneOnDate(routine.id, d, completionSet)
      ) {
        missed.push({ routine, dateISO: d });
      }
    }
  }

  return missed.sort((a, b) => b.dateISO.localeCompare(a.dateISO));
}
