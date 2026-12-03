import { createFocusTimer, parseFocusTimer, pauseFocusTimer, reconcileFocusTimer, resetFocusTimer, resumeFocusTimer, timerElapsed } from '../services/focusTimer';
import { computeWeeklySummary, weeklyBounds } from '../services/weeklySummary';
import { dayKey, initialData, makeTask, Task } from '../services/model';

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Athar stability check failed: ${message}`);
}
function rejected(action: () => unknown, message: string): void {
  let failed = false;
  try { action(); } catch { failed = true; }
  check(failed, message);
}
const minute = 60000;

/** Deterministic local-data tests; no native APIs, database writes, or task mutations. */
export function runStabilityChecks(): void {
  const now = new Date(2026, 11, 3, 12, 0, 0, 0).getTime();
  const idle = createFocusTimer(25 * minute, now, 4);
  check(idle.status === 'idle' && idle.taskId === null && timerElapsed(idle, now) === 0, 'idle defaults');
  const running = resumeFocusTimer(idle, 'task-one', now, 4);
  check(running.startedAt === now && running.resumedAt === now && running.taskId === 'task-one', 'exact start timestamp and linked task');
  const paused = pauseFocusTimer(running, now + 4 * minute, 4);
  check(paused.status === 'paused' && paused.elapsedMs === 4 * minute, 'pause captures elapsed time');
  check(timerElapsed(paused, now + 14 * minute) === 4 * minute, 'background time does not advance a paused timer');
  const restoredPaused = parseFocusTimer(JSON.stringify(paused));
  const resumed = resumeFocusTimer(restoredPaused, 'task-one', now + 14 * minute, 4);
  check(resumed.startedAt === now && resumed.resumedAt === now + 14 * minute, 'resume preserves original start and stores exact resume');
  check(timerElapsed(resumed, now + 20 * minute) === 10 * minute, 'resume uses accumulated progress plus wall clock');
  const restoredRunning = parseFocusTimer(JSON.stringify(resumed));
  const beforeEnd = reconcileFocusTimer(restoredRunning, now + 34 * minute, 4);
  check(beforeEnd.status === 'running' && timerElapsed(beforeEnd, now + 34 * minute) === 24 * minute, 'relaunch preserves a running session');
  const completed = reconcileFocusTimer(restoredRunning, now + 35 * minute, 4);
  check(completed.status === 'completed' && completed.elapsedMs === 25 * minute && completed.cycles === 1, 'background completion at exact deadline');
  check(reconcileFocusTimer(completed, now + 40 * minute, 4) === completed, 'completed cycle cannot be counted twice');
  const longOffline = reconcileFocusTimer(parseFocusTimer(JSON.stringify(running)), now + 2 * 86400000, 4);
  check(longOffline.status === 'completed' && longOffline.cycles === 0, 'old completion is not credited to a later logical day');
  const changed = resumeFocusTimer(paused, 'task-two', now + 14 * minute, 4);
  check(changed.taskId === 'task-two' && changed.elapsedMs === 0 && changed.startedAt === now + 14 * minute, 'new task never inherits unrelated progress');
  const restarted = resumeFocusTimer(completed, 'task-one', now + 40 * minute, 4);
  check(restarted.elapsedMs === 0 && restarted.cycles === 1 && restarted.status === 'running', 'completed session restarts cleanly');
  const reset = resetFocusTimer(completed, 5 * minute, now + 40 * minute, 4, 'break');
  check(reset.status === 'idle' && reset.phase === 'break' && reset.taskId === null && reset.cycles === 1, 'reset changes duration without losing daily cycles');
  const breakRunning = resumeFocusTimer(reset, 'task-one', now + 40 * minute, 4);
  check(reconcileFocusTimer(breakRunning, now + 45 * minute, 4).cycles === 1, 'break does not count as a focus cycle');
  check(timerElapsed(running, now - minute) === 0, 'clock rollback cannot yield negative elapsed time');

  const crossingStart = new Date(2026, 11, 4, 3, 50).getTime();
  const crossing = resumeFocusTimer(createFocusTimer(25 * minute, crossingStart, 4), 'task-one', crossingStart, 4);
  const newDay = reconcileFocusTimer(crossing, crossingStart + 25 * minute, 4);
  check(newDay.cycleDay === dayKey(new Date(crossingStart + 25 * minute), 4) && newDay.cycles === 1, 'custom day-start credits completion to the correct day');
  rejected(() => parseFocusTimer('{'), 'malformed timer JSON rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...running, version: 2 })), 'unsupported timer version rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...running, resumedAt: null })), 'running state without resume timestamp rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...running, durationMs: 0 })), 'invalid duration rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...running, elapsedMs: 26 * minute })), 'overflow elapsed time rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...running, status: ['running'] })), 'array-shaped timer status rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...running, phase: ['focus'] })), 'array-shaped timer phase rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...running, cycleDay: '2026-02-30' })), 'invalid cycle calendar date rejected');
  rejected(() => parseFocusTimer(JSON.stringify({ ...completed, elapsedMs: minute })), 'incomplete completed snapshot rejected');
  check(JSON.stringify(parseFocusTimer(JSON.stringify(resumed))) === JSON.stringify(resumed), 'storage round-trip preserves exact timestamps');

  const summaryNow = new Date(now);
  const { start, end } = weeklyBounds(summaryNow, 4);
  check(start.getDay() === 6 && start.getHours() === 4 && end.getDay() === 6 && end.getHours() === 4, 'Saturday week respects custom day start');
  const beforeSaturdayStart = weeklyBounds(new Date(2026, 11, 5, 3, 59), 4);
  check(beforeSaturdayStart.start.getTime() === start.getTime(), 'early Saturday belongs to the previous week');
  const nextSaturday = weeklyBounds(new Date(2026, 11, 5, 4, 0), 4);
  check(nextSaturday.start.getTime() === end.getTime(), 'week changes at exact custom day boundary');
  const weekDate = new Date(start);
  weekDate.setDate(weekDate.getDate() + 2);
  weekDate.setHours(9, 0, 0, 0);
  const weekIso = weekDate.toISOString();
  const futureIso = new Date(end.getTime() + minute).toISOString();
  const oldIso = new Date(start.getTime() - minute).toISOString();
  const task = (id: string, patch: Partial<Task>): Task => ({ ...makeTask(id), id, createdAt: oldIso, ...patch });
  const tasks: Task[] = [
    task('personal-one', { done: true, completedAt: weekIso, spaceId: 'personal' }),
    task('personal-two', { done: true, completedAt: weekIso, spaceId: 'personal' }),
    task('work-one', { done: true, completedAt: weekIso, spaceId: 'work' }),
    task('inbox-one', { done: true, completedAt: weekIso }),
    task('scheduled', { due: weekIso }),
    task('untimed-created', { createdAt: weekIso }),
    task('explicitly-deferred-week', { due: oldIso, deferredUntil: weekIso }),
    task('explicitly-deferred-next-week', { due: weekIso, deferredUntil: futureIso }),
    task('old-untimed', {}),
    task('old-completion', { done: true, completedAt: oldIso }),
    task('future-completion', { done: true, completedAt: futureIso }),
    task('trashed', { done: true, completedAt: weekIso, deletedAt: weekIso }),
  ];
  const before = JSON.stringify(tasks);
  const spaces = initialData().spaces;
  const summary = computeWeeklySummary(tasks, spaces, summaryNow, 4);
  check(summary.completed === 4 && summary.total === 7 && summary.percentage === 57, 'weekly percentage uses existing local task data');
  check(summary.mostActiveSpace === 'شخصي' && summary.mostActiveCount === 2, 'most active space uses completed tasks');
  check(JSON.stringify(tasks) === before, 'summary does not mutate task data');
  const empty = computeWeeklySummary([], spaces, summaryNow, 4);
  check(empty.total === 0 && empty.percentage === 0 && empty.mostActiveSpace === null, 'empty summary avoids division by zero');
  const boundary = computeWeeklySummary([
    task('at-start', { due: start.toISOString() }),
    task('at-end', { due: end.toISOString() }),
  ], spaces, summaryNow, 4);
  check(boundary.total === 1, 'week interval includes start and excludes end');
  const inbox = computeWeeklySummary([task('inbox-completed', { done: true, completedAt: weekIso })], spaces, summaryNow, 4);
  check(inbox.mostActiveSpace === 'الوارد', 'inbox can be most active');
  console.log('Athar timer persistence and weekly summary stability checks passed.');
}

runStabilityChecks();
