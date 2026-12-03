import { dayKey } from './model';

export type TimerPhase = 'focus' | 'break';
export type TimerStatus = 'idle' | 'running' | 'paused' | 'completed';
export interface FocusTimerState {
  version: 1;
  status: TimerStatus;
  phase: TimerPhase;
  durationMs: number;
  elapsedMs: number;
  startedAt: number | null;
  resumedAt: number | null;
  taskId: string | null;
  cycles: number;
  cycleDay: string;
}
export function createFocusTimer(durationMs: number, now: number, dayStart: number, phase: TimerPhase = 'focus'): FocusTimerState {
  return { version: 1, status: 'idle', phase, durationMs, elapsedMs: 0, startedAt: null, resumedAt: null, taskId: null, cycles: 0, cycleDay: dayKey(new Date(now), dayStart) };
}
export function timerElapsed(state: FocusTimerState, now: number): number {
  const live = state.status === 'running' && state.resumedAt !== null ? Math.max(0, now - state.resumedAt) : 0;
  return Math.min(state.durationMs, Math.max(0, state.elapsedMs + live));
}
/** Pure wall-clock reconciliation; completion can only increment cycles once. */
export function reconcileFocusTimer(state: FocusTimerState, now: number, dayStart: number): FocusTimerState {
  const key = dayKey(new Date(now), dayStart);
  let next = state.cycleDay === key ? state : { ...state, cycleDay: key, cycles: 0 };
  if (state.status !== 'running' || timerElapsed(state, now) < state.durationMs) return next;
  const finishedAt = (state.resumedAt ?? now) + state.durationMs - state.elapsedMs;
  const count = state.phase === 'focus' && dayKey(new Date(finishedAt), dayStart) === key ? 1 : 0;
  next = { ...next, status: 'completed', elapsedMs: state.durationMs, cycles: next.cycles + count };
  return next;
}
export function pauseFocusTimer(state: FocusTimerState, now: number, dayStart: number): FocusTimerState {
  const next = reconcileFocusTimer(state, now, dayStart);
  return next.status === 'running' ? { ...next, status: 'paused', elapsedMs: timerElapsed(next, now) } : next;
}
export function resumeFocusTimer(state: FocusTimerState, taskId: string, now: number, dayStart: number): FocusTimerState {
  const next = reconcileFocusTimer(state, now, dayStart);
  const restarting = next.status === 'completed' || next.taskId !== taskId;
  return { ...next, taskId, status: 'running', elapsedMs: restarting ? 0 : timerElapsed(next, now), startedAt: restarting ? now : next.startedAt ?? now, resumedAt: now };
}
export function resetFocusTimer(state: FocusTimerState, durationMs: number, now: number, dayStart: number, phase: TimerPhase = state.phase): FocusTimerState {
  const next = reconcileFocusTimer(state, now, dayStart);
  return { ...createFocusTimer(durationMs, now, dayStart, phase), cycles: next.cycles };
}
export function parseFocusTimer(text: string): FocusTimerState {
  const raw: unknown = JSON.parse(text);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('حالة مؤقت أثر المحفوظة غير سليمة.');
  const state = raw as Record<string, unknown>;
  const timestamp = (value: unknown): boolean => value === null || (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 8640000000000000);
  const validDay = typeof state.cycleDay === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(state.cycleDay) && Number.isFinite(Date.parse(`${state.cycleDay}T12:00:00.000Z`)) && new Date(`${state.cycleDay}T12:00:00.000Z`).toISOString().slice(0, 10) === state.cycleDay;
  if (state.version !== 1 || typeof state.status !== 'string' || !['idle', 'running', 'paused', 'completed'].includes(state.status) || typeof state.phase !== 'string' || !['focus', 'break'].includes(state.phase) || typeof state.durationMs !== 'number' || !Number.isFinite(state.durationMs) || state.durationMs < 60000 || state.durationMs > 7200000 || typeof state.elapsedMs !== 'number' || !Number.isFinite(state.elapsedMs) || state.elapsedMs < 0 || state.elapsedMs > state.durationMs || !timestamp(state.startedAt) || !timestamp(state.resumedAt) || (state.taskId !== null && (typeof state.taskId !== 'string' || !state.taskId || state.taskId.length > 256)) || typeof state.cycles !== 'number' || !Number.isSafeInteger(state.cycles) || state.cycles < 0 || !validDay || (['running', 'paused'].includes(String(state.status)) && (state.startedAt === null || state.resumedAt === null || state.taskId === null)) || (state.status === 'completed' && state.elapsedMs !== state.durationMs) || (state.status === 'idle' && (state.elapsedMs !== 0 || state.startedAt !== null || state.resumedAt !== null || state.taskId !== null))) {
    throw new Error('تعذّر قراءة حالة مؤقت أثر. بيانات المهام لم تتغير.');
  }
  return state as unknown as FocusTimerState;
}
