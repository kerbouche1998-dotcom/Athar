import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeActivityStreaks,
  computeProductivityStats,
  getPeriodRange,
} from './stats';
import type { FocusSession, HistoryEntry, Project, Routine, RoutineCompletion, Task } from '../types';

test('getPeriodRange respects weekStartDay (Saturday = 6 vs Monday = 1)', () => {
  // 2026-12-08 is a Tuesday
  const satWeek = getPeriodRange('week', '2026-12-08', 6);
  assert.deepEqual(satWeek, { startISO: '2026-12-05', endISO: '2026-12-11' });

  const monWeek = getPeriodRange('week', '2026-12-08', 1);
  assert.deepEqual(monWeek, { startISO: '2026-12-07', endISO: '2026-12-13' });

  const monthRange = getPeriodRange('month', '2026-12-08', 6);
  assert.deepEqual(monthRange, { startISO: '2026-12-01', endISO: '2026-12-31' });
});

test('computeActivityStreaks calculates current and best streaks accurately', () => {
  const active = new Set(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08']);
  const streaks = computeActivityStreaks(active, '2026-12-08');
  assert.equal(streaks.currentStreak, 2);
  assert.equal(streaks.bestStreak, 4);
});

test('computeProductivityStats aggregates tasks, focus time, routines, and breakdowns', () => {
  const projects: Project[] = [
    { id: 'p1', name: 'عمل', color: '#0f766e', icon: 'briefcase', archived: false, order: 0, viewMode: 'list', createdAt: '' },
  ];
  const tasks: Task[] = [
    {
      id: 't1',
      title: 'T1',
      notes: '',
      status: 'completed',
      dueDate: '2026-12-08',
      dueTime: null,
      isEvening: false,
      priority: 1,
      projectId: 'p1',
      sectionId: null,
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: null,
      order: 0,
      createdAt: '',
      updatedAt: '',
      completedAt: '2026-12-08T09:30:00',
    },
    {
      id: 't2',
      title: 'T2',
      notes: '',
      status: 'active',
      dueDate: '2026-12-08',
      dueTime: null,
      isEvening: false,
      priority: 2,
      projectId: 'p1',
      sectionId: null,
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: null,
      order: 1,
      createdAt: '',
      updatedAt: '',
      completedAt: null,
    },
  ];
  const history: HistoryEntry[] = [
    { id: 'h1', taskId: 't1', title: 'T1', projectId: 'p1', priority: 1, completedAt: '2026-12-08T09:30:00' },
  ];
  const routines: Routine[] = [
    {
      id: 'r1',
      title: 'R1',
      notes: '',
      repeatType: 'daily',
      weekdays: [],
      intervalDays: 1,
      startDate: '2026-12-07',
      durationType: 'forever',
      durationDays: null,
      endDate: null,
      ruleEffectiveFrom: '2026-12-07',
      historySegments: [],
      timeOfDay: null,
      reminderOffsetMinutes: null,
      projectId: null,
      labelIds: [],
      priority: 3,
      archived: false,
      order: 0,
      createdAt: '',
      updatedAt: '',
    },
  ];
  const routineCompletions: RoutineCompletion[] = [
    { id: 'r1__2026-12-08', routineId: 'r1', dateISO: '2026-12-08', status: 'done', completedAt: '2026-12-08T08:00:00' },
  ];
  const focusSessions: FocusSession[] = [
    {
      id: 'f1',
      taskId: 't1',
      taskTitle: 'T1',
      projectId: 'p1',
      phase: 'focus',
      startedAt: '2026-12-08T09:00:00',
      endedAt: '2026-12-08T09:25:00',
      durationMinutes: 25,
      plannedMinutes: 25,
      completed: true,
    },
  ];

  const stats = computeProductivityStats({
    tasks,
    history,
    routines,
    routineCompletions,
    focusSessions,
    projects,
    period: 'today',
    todayISO: '2026-12-08',
    weekStartDay: 6,
    lang: 'ar',
  });

  assert.equal(stats.completedTasks, 1);
  assert.equal(stats.completionRate, 50);
  assert.equal(stats.totalFocusMinutes, 25);
  assert.equal(stats.routineCompletionRate, 100);
  assert.equal(stats.currentStreak, 1);
  assert.equal(stats.byProject[0].completedTasks, 1);
  assert.equal(stats.byPriority.find((p) => p.priority === 1)?.count, 1);
  assert.equal(stats.insights.bestTimeOfDay, 'morning');
});
