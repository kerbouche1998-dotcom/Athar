import test from 'node:test';
import assert from 'node:assert/strict';
import type { FocusSession, Routine, Task } from '../types';
import {
  buildDayTimelineBlocks,
  computeDayCapacityStats,
  getMorningCandidateTasks,
  getMorningOverdueAndPending,
  getTaskQuadrant,
  groupTasksByQuadrant,
  isAfterEveningThreshold,
  minutesToTime24,
  snapTo15Minutes,
  time24ToMinutes,
} from './planning';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1',
    title: 'Sample',
    notes: '',
    status: 'active',
    dueDate: '2026-12-08',
    dueTime: null,
    isEvening: false,
    priority: 4,
    projectId: null,
    sectionId: null,
    labelIds: [],
    subtasks: [],
    checklist: [],
    reminders: [],
    recurrence: null,
    estimatedMinutes: 30,
    order: 0,
    createdAt: '2026-12-01T08:00:00Z',
    updatedAt: '2026-12-01T08:00:00Z',
    completedAt: null,
    ...overrides,
  };
}

test('computeDayCapacityStats detects overbooking against available hours', () => {
  const tasks = [
    makeTask({ id: 'a', estimatedMinutes: 240 }),
    makeTask({ id: 'b', estimatedMinutes: 300 }),
    makeTask({ id: 'c', status: 'completed', estimatedMinutes: 120 }),
  ];
  const stats = computeDayCapacityStats(tasks, 8);
  assert.equal(stats.estimatedMinutes, 540);
  assert.equal(stats.capacityMinutes, 480);
  assert.equal(stats.isOverbooked, true);

  const lightStats = computeDayCapacityStats([makeTask({ estimatedMinutes: 120 })], 8);
  assert.equal(lightStats.isOverbooked, false);
});

test('morning planning filters overdue and candidate tasks cleanly', () => {
  const tasks = [
    makeTask({ id: 'over', dueDate: '2026-12-07' }),
    makeTask({ id: 'today', dueDate: '2026-12-08' }),
    makeTask({ id: 'inbox', dueDate: null }),
    makeTask({ id: 'future', dueDate: '2026-12-10' }),
    makeTask({ id: 'arch', status: 'archived', dueDate: '2026-12-06' }),
  ];
  assert.deepEqual(
    getMorningOverdueAndPending(tasks, '2026-12-08').map((t) => t.id),
    ['over']
  );
  assert.deepEqual(
    getMorningCandidateTasks(tasks, '2026-12-08').map((t) => t.id),
    ['inbox', 'future']
  );
});

test('isAfterEveningThreshold evaluates local HH:mm cleanly', () => {
  const before = new Date(2026, 11, 8, 19, 45, 0);
  const atThreshold = new Date(2026, 11, 8, 20, 0, 0);
  const after = new Date(2026, 11, 8, 21, 15, 0);
  assert.equal(isAfterEveningThreshold('20:00', before), false);
  assert.equal(isAfterEveningThreshold('20:00', atThreshold), true);
  assert.equal(isAfterEveningThreshold('20:00', after), true);
});

test('time blocking snaps 15m, builds blocks, and detects overlaps', () => {
  assert.equal(snapTo15Minutes(548), 555); // 9:08 -> 9:15
  assert.equal(minutesToTime24(555), '09:15');
  assert.equal(time24ToMinutes('14:30'), 870);

  const tasks = [
    makeTask({ id: 't1', dueDate: '2026-12-08', dueTime: '09:00', estimatedMinutes: 60 }),
    makeTask({ id: 't2', dueDate: '2026-12-08', dueTime: '09:30', estimatedMinutes: 45 }),
    makeTask({ id: 't3', dueDate: '2026-12-08', dueTime: null }),
  ];
  const routines: Routine[] = [];
  const focusSessions: FocusSession[] = [];

  const result = buildDayTimelineBlocks({
    dateISO: '2026-12-08',
    tasks,
    routines,
    routineCompletionSet: new Set(),
    focusSessions,
    projectColorsById: {},
    dayStartsAt: '00:00',
    dayStartHour: 6,
    dayEndHour: 22,
  });

  assert.equal(result.unscheduledTasks.length, 1);
  assert.equal(result.unscheduledTasks[0].id, 't3');
  assert.equal(result.blocks.length, 2);
  assert.equal(result.blocks[0].hasOverlap, true);
  assert.equal(result.blocks[1].hasOverlap, true);
});

test('Eisenhower classifier respects automatic rules and manual overrides', () => {
  const today = '2026-12-08';
  const doTask = makeTask({ id: '1', priority: 1, dueDate: '2026-12-09' });
  const scheduleTask = makeTask({ id: '2', priority: 2, dueDate: '2026-12-20' });
  const delegateTask = makeTask({ id: '3', priority: 4, dueDate: '2026-12-07' });
  const eliminateTask = makeTask({ id: '4', priority: 3, dueDate: null });
  const overridden = makeTask({
    id: '5',
    priority: 1,
    dueDate: '2026-12-08',
    eisenhowerOverride: 'eliminate',
  });

  assert.equal(getTaskQuadrant(doTask, today), 'do');
  assert.equal(getTaskQuadrant(scheduleTask, today), 'schedule');
  assert.equal(getTaskQuadrant(delegateTask, today), 'delegate');
  assert.equal(getTaskQuadrant(eliminateTask, today), 'eliminate');
  assert.equal(getTaskQuadrant(overridden, today), 'eliminate');

  const grouped = groupTasksByQuadrant(
    [doTask, scheduleTask, delegateTask, eliminateTask, overridden],
    today
  );
  assert.equal(grouped.do.length, 1);
  assert.equal(grouped.schedule.length, 1);
  assert.equal(grouped.delegate.length, 1);
  assert.equal(grouped.eliminate.length, 2);
});
