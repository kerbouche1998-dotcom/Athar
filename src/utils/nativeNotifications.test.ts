import assert from 'node:assert/strict';
import test from 'node:test';
import type { FeatureFlags, PlanningSettings, PrayerSettings, Routine, Task } from '../types';
import { DEFAULT_FEATURE_FLAGS, DEFAULT_PLANNING, DEFAULT_PRAYER_SETTINGS } from '../store/useSettingsStore';
import {
  buildRepeatingDailyRoutines,
  buildRollingNotificationBatch,
  hashNotificationId,
} from './nativeNotifications';
import { makeCompletionId } from './routines';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task_1',
    title: 'قراءة كتاب',
    notes: '',
    status: 'active',
    dueDate: '2026-06-15',
    dueTime: '14:00',
    prayerAnchor: null,
    isEvening: false,
    priority: 2,
    projectId: null,
    sectionId: null,
    boardColumnId: null,
    labelIds: [],
    subtasks: [],
    checklist: [],
    recurrence: null,
    estimatedMinutes: null,
    reminders: [{ id: 'rem_1', offsetMinutes: 10 }],
    customFields: {},
    pinned: false,
    eisenhowerOverride: null,
    order: 0,
    createdAt: '2026-06-15T06:00:00.000Z',
    updatedAt: '2026-06-15T06:00:00.000Z',
    completedAt: null,
    ...overrides,
  };
}

function makeRoutine(overrides: Partial<Routine> = {}): Routine {
  return {
    id: 'routine_1',
    title: 'ورد القرآن',
    notes: '',
    repeatType: 'daily',
    weekdays: [],
    intervalDays: 1,
    startDate: '2026-06-01',
    durationType: 'days',
    durationDays: 30,
    endDate: '2026-06-30',
    ruleEffectiveFrom: '2026-06-01',
    historySegments: [],
    timeOfDay: '07:00',
    prayerAnchor: null,
    reminderOffsetMinutes: 0,
    projectId: null,
    labelIds: [],
    priority: 2,
    archived: false,
    order: 0,
    createdAt: '2026-06-01T06:00:00.000Z',
    updatedAt: '2026-06-01T06:00:00.000Z',
    ...overrides,
  };
}

test('hashNotificationId produces stable positive 31-bit integer IDs', () => {
  const idA1 = hashNotificationId('task:t1:r1:2026-06-15');
  const idA2 = hashNotificationId('task:t1:r1:2026-06-15');
  const idB = hashNotificationId('task:t1:r1:2026-06-16');

  assert.equal(idA1, idA2);
  assert.notEqual(idA1, idB);
  assert.ok(idA1 > 0 && idA1 <= 2147483647);
  assert.ok(idB > 0 && idB <= 2147483647);
});

test('fixed daily clock routine emits a repeating daily schedule when not done today', () => {
  const routine = makeRoutine();
  const nowMs = new Date(2026, 5, 15, 6, 0, 0).getTime();
  const repeating = buildRepeatingDailyRoutines({
    routines: [routine],
    effectiveTodayISO: '2026-06-15',
    completionSet: new Set(),
    lang: 'ar',
    nowMs,
    remindersEnabled: true,
    routinesEnabled: true,
  });

  assert.equal(repeating.length, 1);
  assert.equal(repeating[0].hour, 7);
  assert.equal(repeating[0].minute, 0);
  assert.equal(repeating[0].extra.isRepeatingDaily, true);
});

test('completed daily routine before today trigger time shifts off repeating to rolling tomorrow+', () => {
  const routine = makeRoutine();
  const nowMs = new Date(2026, 5, 15, 6, 0, 0).getTime();
  const doneSet = new Set([makeCompletionId(routine.id, '2026-06-15')]);

  const repeating = buildRepeatingDailyRoutines({
    routines: [routine],
    effectiveTodayISO: '2026-06-15',
    completionSet: doneSet,
    lang: 'ar',
    nowMs,
    remindersEnabled: true,
    routinesEnabled: true,
  });
  assert.equal(repeating.length, 0);

  const rolling = buildRollingNotificationBatch({
    tasks: [],
    routines: [routine],
    completionSet: doneSet,
    effectiveTodayISO: '2026-06-15',
    lang: 'ar',
    prayerSettings: DEFAULT_PRAYER_SETTINGS,
    planning: { ...DEFAULT_PLANNING, morningReminderEnabled: false, eveningReminderEnabled: false },
    flags: DEFAULT_FEATURE_FLAGS,
    nowMs,
  });

  // First scheduled occurrence must be tomorrow (2026-06-16), never today (2026-06-15)
  assert.ok(rolling.length > 0);
  assert.equal(rolling[0].extra.dateISO, '2026-06-16');
  assert.ok(!rolling.some((item) => item.extra.dateISO === '2026-06-15'));
});

test('never schedules notifications for completed or archived tasks', () => {
  const nowMs = new Date(2026, 5, 15, 8, 0, 0).getTime();
  const active = makeTask({ id: 'active_1', dueDate: '2026-06-15', dueTime: '12:00' });
  const done = makeTask({ id: 'done_1', status: 'completed', dueDate: '2026-06-15', dueTime: '13:00' });
  const archived = makeTask({ id: 'arch_1', status: 'archived', dueDate: '2026-06-15', dueTime: '15:00' });

  const rolling = buildRollingNotificationBatch({
    tasks: [active, done, archived],
    routines: [],
    completionSet: new Set(),
    effectiveTodayISO: '2026-06-15',
    lang: 'ar',
    prayerSettings: DEFAULT_PRAYER_SETTINGS,
    planning: { ...DEFAULT_PLANNING, morningReminderEnabled: false, eveningReminderEnabled: false },
    flags: DEFAULT_FEATURE_FLAGS,
    nowMs,
  });

  assert.equal(rolling.length, 1);
  assert.equal(rolling[0].extra.taskId, 'active_1');
});

test('rolling window enforces chronological sorting and caps at 150 notifications', () => {
  const nowMs = new Date(2026, 5, 15, 0, 5, 0).getTime();
  const tasks: Task[] = [];
  for (let i = 0; i < 200; i += 1) {
    const dayOffset = Math.floor(i / 10);
    const day = 15 + dayOffset;
    const hour = 8 + (i % 10);
    tasks.push(
      makeTask({
        id: `t_${i}`,
        title: `Task ${i}`,
        dueDate: `2026-06-${String(day).padStart(2, '0')}`,
        dueTime: `${String(hour).padStart(2, '0')}:30`,
      })
    );
  }

  const flags: FeatureFlags = { ...DEFAULT_FEATURE_FLAGS, prayerTimes: false };
  const planning: PlanningSettings = {
    ...DEFAULT_PLANNING,
    morningReminderEnabled: false,
    eveningReminderEnabled: false,
  };
  const prayer: PrayerSettings = { ...DEFAULT_PRAYER_SETTINGS };

  const rolling = buildRollingNotificationBatch({
    tasks,
    routines: [],
    completionSet: new Set(),
    effectiveTodayISO: '2026-06-15',
    lang: 'en',
    prayerSettings: prayer,
    planning,
    flags,
    nowMs,
    maxCount: 150,
  });

  assert.equal(rolling.length, 150);
  for (let i = 1; i < rolling.length; i += 1) {
    assert.ok(rolling[i].triggerAtMs >= rolling[i - 1].triggerAtMs);
  }
});

test('prayer-anchored routine uses rolling batch rather than fixed daily repeating', () => {
  const nowMs = new Date(2026, 5, 15, 2, 0, 0).getTime();
  const prayerRoutine = makeRoutine({
    id: 'routine_fajr',
    title: 'أذكار الصباح',
    timeOfDay: null,
    prayerAnchor: { prayer: 'fajr', relation: 'after', offsetMinutes: 15 },
    reminderOffsetMinutes: 0,
  });
  const algiersPrayer: PrayerSettings = {
    ...DEFAULT_PRAYER_SETTINGS,
    location: {
      name: 'الجزائر',
      latitude: 36.7538,
      longitude: 3.0588,
      source: 'city',
      cityCode: '16',
    },
  };

  const repeating = buildRepeatingDailyRoutines({
    routines: [prayerRoutine],
    effectiveTodayISO: '2026-06-15',
    completionSet: new Set(),
    lang: 'ar',
    nowMs,
    remindersEnabled: true,
    routinesEnabled: true,
  });
  assert.equal(repeating.length, 0);

  const rolling = buildRollingNotificationBatch({
    tasks: [],
    routines: [prayerRoutine],
    completionSet: new Set(),
    effectiveTodayISO: '2026-06-15',
    lang: 'ar',
    prayerSettings: algiersPrayer,
    planning: { ...DEFAULT_PLANNING, morningReminderEnabled: false, eveningReminderEnabled: false },
    flags: DEFAULT_FEATURE_FLAGS,
    nowMs,
  });

  const routineItems = rolling.filter((r) => r.kind === 'routine');
  assert.ok(routineItems.length > 5);
  assert.equal(routineItems[0].extra.dateISO, '2026-06-15');
});
