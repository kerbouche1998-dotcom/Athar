import test from 'node:test';
import assert from 'node:assert/strict';
import { computeMotivationProfile, getTaskPriorityXP } from './motivation';
import type { FocusSession, HistoryEntry, RoutineCompletion, Task } from '../types';

test('priority XP rewards higher priorities more XP', () => {
  assert.ok(getTaskPriorityXP(1) > getTaskPriorityXP(2));
  assert.ok(getTaskPriorityXP(2) > getTaskPriorityXP(3));
  assert.ok(getTaskPriorityXP(3) > getTaskPriorityXP(4));
});

test('computeMotivationProfile calculates total XP, Arabic level, and unlocks badges', () => {
  const tasks: Task[] = [];
  const history: HistoryEntry[] = [
    { id: 'h1', taskId: 't1', title: 'Urgent', projectId: null, priority: 1, completedAt: '2026-12-08T10:00:00Z' }, // 40 XP
    { id: 'h2', taskId: 't2', title: 'Normal', projectId: null, priority: 4, completedAt: '2026-12-08T11:00:00Z' }, // 15 XP
  ];
  const routineCompletions: RoutineCompletion[] = [
    { id: 'r1__2026-12-08', routineId: 'r1', dateISO: '2026-12-08', status: 'done', completedAt: '2026-12-08T07:00:00Z' }, // 15 XP
  ];
  const focusSessions: FocusSession[] = [
    {
      id: 'f1',
      taskId: 't1',
      taskTitle: 'Urgent',
      projectId: null,
      phase: 'focus',
      startedAt: '2026-12-08T09:00:00Z',
      endedAt: '2026-12-08T09:25:00Z',
      durationMinutes: 25, // 50 XP
      plannedMinutes: 25,
      completed: true,
    },
  ];

  const profile = computeMotivationProfile({
    tasks,
    history,
    routineCompletions,
    focusSessions,
    bestStreak: 7,
  });

  // 40 + 15 + 15 + 50 = 120 XP -> Level 2 ("خطوة واثقة")
  assert.equal(profile.totalXP, 120);
  assert.equal(profile.level.level, 2);
  assert.equal(profile.badges.find((b) => b.id === 'first_task')?.unlocked, true);
  assert.equal(profile.badges.find((b) => b.id === 'first_focus')?.unlocked, true);
  assert.equal(profile.badges.find((b) => b.id === 'streak_7')?.unlocked, true);
  assert.equal(profile.badges.find((b) => b.id === 'tasks_100')?.unlocked, false);
});
