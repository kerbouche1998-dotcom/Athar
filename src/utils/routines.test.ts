import test from 'node:test';
import assert from 'node:assert/strict';
import type { Routine, RoutineCompletion } from '../types';
import { getEffectiveTodayISO } from './dates';
import {
  applyRoutineEditFromToday,
  buildCompletionSet,
  computeRoutineEndDate,
  computeRoutineStats,
  getMissedRoutineLogs,
  getRoutineDayStatus,
  isRoutineDueOnDate,
  makeCompletionId,
} from './routines';

function makeRoutine(overrides: Partial<Routine> = {}): Routine {
  return {
    id: 'r1',
    title: 'ورد القرآن',
    notes: '',
    repeatType: 'daily',
    weekdays: [],
    intervalDays: 1,
    startDate: '2026-12-01',
    durationType: 'days',
    durationDays: 30,
    endDate: '2026-12-30',
    ruleEffectiveFrom: '2026-12-01',
    historySegments: [],
    timeOfDay: null,
    reminderOffsetMinutes: null,
    projectId: null,
    labelIds: [],
    priority: 4,
    archived: false,
    order: 0,
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    ...overrides,
  };
}

function makeCompletion(routineId: string, dateISO: string): RoutineCompletion {
  return {
    id: makeCompletionId(routineId, dateISO),
    routineId,
    dateISO,
    status: 'done',
    completedAt: `${dateISO}T20:00:00.000Z`,
  };
}

test('getEffectiveTodayISO respects dayStartsAt rollover hour', () => {
  const twoAM = new Date(2026, 11, 8, 2, 30, 0); // Dec 8, 02:30
  assert.equal(getEffectiveTodayISO('00:00', twoAM), '2026-12-08');
  assert.equal(getEffectiveTodayISO('04:00', twoAM), '2026-12-07');

  const fiveAM = new Date(2026, 11, 8, 5, 0, 0); // Dec 8, 05:00
  assert.equal(getEffectiveTodayISO('04:00', fiveAM), '2026-12-08');
});

test('computeRoutineEndDate computes inclusive end dates and forever mode', () => {
  assert.equal(computeRoutineEndDate('2026-12-01', 'days', 7), '2026-12-07');
  assert.equal(computeRoutineEndDate('2026-12-01', 'days', 30), '2026-12-30');
  assert.equal(computeRoutineEndDate('2026-12-01', 'forever', null), null);
  assert.equal(computeRoutineEndDate('2026-12-01', 'until', null, '2027-01-15'), '2027-01-15');
});

test('isRoutineDueOnDate supports daily, weekdays, interval, and end boundaries', () => {
  const daily = makeRoutine();
  assert.equal(isRoutineDueOnDate(daily, '2026-11-30'), false);
  assert.equal(isRoutineDueOnDate(daily, '2026-12-01'), true);
  assert.equal(isRoutineDueOnDate(daily, '2026-12-30'), true);
  assert.equal(isRoutineDueOnDate(daily, '2026-12-31'), false);

  // 2026-12-07 is Monday (1), 2026-12-09 is Wednesday (3)
  const weekdaysOnly = makeRoutine({ repeatType: 'weekdays', weekdays: [1, 3] });
  assert.equal(isRoutineDueOnDate(weekdaysOnly, '2026-12-07'), true);
  assert.equal(isRoutineDueOnDate(weekdaysOnly, '2026-12-08'), false);
  assert.equal(isRoutineDueOnDate(weekdaysOnly, '2026-12-09'), true);

  const everyThree = makeRoutine({ repeatType: 'interval', intervalDays: 3 });
  assert.equal(isRoutineDueOnDate(everyThree, '2026-12-01'), true);
  assert.equal(isRoutineDueOnDate(everyThree, '2026-12-02'), false);
  assert.equal(isRoutineDueOnDate(everyThree, '2026-12-04'), true);
});

test('computeRoutineStats computes Day X of Y, streaks, missed, and completion rate', () => {
  const routine = makeRoutine();
  const completions = buildCompletionSet([
    makeCompletion('r1', '2026-12-01'),
    makeCompletion('r1', '2026-12-02'),
    // missed 2026-12-03
    makeCompletion('r1', '2026-12-04'),
    makeCompletion('r1', '2026-12-05'),
  ]);

  // Evaluating on 2026-12-06 (Day 6 of 30) before checking today:
  // Days 1..6 scheduled = 6, done = 4, missed (days < Dec 6) = 1 (Dec 3), currentStreak = 2 (Dec 4, 5), bestStreak = 2
  const stats = computeRoutineStats(routine, completions, '2026-12-06');
  assert.equal(stats.dayIndex, 6);
  assert.equal(stats.totalDays, 30);
  assert.equal(stats.isEnded, false);
  assert.equal(stats.scheduledCount, 6);
  assert.equal(stats.doneCount, 4);
  assert.equal(stats.missedCount, 1);
  assert.equal(stats.currentStreak, 2);
  assert.equal(stats.bestStreak, 2);
  assert.equal(stats.completionRate, 67);

  assert.equal(getRoutineDayStatus(routine, '2026-12-03', '2026-12-06', completions), 'missed');
  assert.equal(getRoutineDayStatus(routine, '2026-12-06', '2026-12-06', completions), 'not_yet');
  assert.equal(getRoutineDayStatus(routine, '2026-12-05', '2026-12-06', completions), 'done');

  const endedStats = computeRoutineStats(routine, completions, '2026-12-31');
  assert.equal(endedStats.isEnded, true);
  assert.equal(endedStats.dayIndex, 30);
});

test('applyRoutineEditFromToday preserves past schedule history segments', () => {
  const original = makeRoutine({
    repeatType: 'daily',
    startDate: '2026-12-01',
    ruleEffectiveFrom: '2026-12-01',
  });

  // On 2026-12-08 (Monday), user switches routine to every 2 days from today onward
  const updated = applyRoutineEditFromToday(
    original,
    { repeatType: 'interval', intervalDays: 2 },
    '2026-12-08'
  );

  // Past days (Dec 1..7) must still follow the old daily rule
  assert.equal(isRoutineDueOnDate(updated, '2026-12-02'), true);
  assert.equal(isRoutineDueOnDate(updated, '2026-12-07'), true);

  // From Dec 8 onward, new rule (every 2 days anchored at Dec 8) applies
  assert.equal(isRoutineDueOnDate(updated, '2026-12-08'), true);
  assert.equal(isRoutineDueOnDate(updated, '2026-12-09'), false);
  assert.equal(isRoutineDueOnDate(updated, '2026-12-10'), true);
});

test('getMissedRoutineLogs returns missed past occurrences without future or today', () => {
  const routine = makeRoutine({ startDate: '2026-12-05', endDate: '2026-12-20', durationDays: 16 });
  const completions = buildCompletionSet([makeCompletion('r1', '2026-12-06')]);
  const missed = getMissedRoutineLogs([routine], completions, '2026-12-08', 30);
  assert.deepEqual(
    missed.map((m) => m.dateISO),
    ['2026-12-07', '2026-12-05']
  );
});
