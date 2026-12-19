import type { FocusPhase, FocusSession, Language, PomodoroSettings } from '../types';
import { pad2 } from './dates';

export interface TimerSnapshot {
  status: 'idle' | 'running' | 'paused';
  phase: FocusPhase;
  plannedSeconds: number;
  endAtMs: number | null;
  pausedRemainingSeconds: number | null;
}

export function getPhaseDurationMinutes(phase: FocusPhase, settings: PomodoroSettings): number {
  switch (phase) {
    case 'focus':
      return Math.max(1, settings.focusMinutes || 25);
    case 'short_break':
      return Math.max(1, settings.shortBreakMinutes || 5);
    case 'long_break':
      return Math.max(1, settings.longBreakMinutes || 15);
  }
}

export function computeRemainingSeconds(timer: TimerSnapshot, nowMs: number = Date.now()): number {
  if (timer.status === 'running' && timer.endAtMs !== null) {
    return Math.max(0, Math.ceil((timer.endAtMs - nowMs) / 1000));
  }
  if (timer.status === 'paused' && timer.pausedRemainingSeconds !== null) {
    return Math.max(0, timer.pausedRemainingSeconds);
  }
  return Math.max(0, timer.plannedSeconds);
}

export function getNextPhaseAfterComplete(
  currentPhase: FocusPhase,
  completedFocusInCycle: number,
  sessionsBeforeLongBreak: number
): { nextPhase: FocusPhase; nextCycleCount: number } {
  const target = Math.max(1, sessionsBeforeLongBreak || 4);
  if (currentPhase === 'focus') {
    const nextCount = completedFocusInCycle + 1;
    if (nextCount >= target) {
      return { nextPhase: 'long_break', nextCycleCount: 0 };
    }
    return { nextPhase: 'short_break', nextCycleCount: nextCount };
  }
  return { nextPhase: 'focus', nextCycleCount: completedFocusInCycle };
}

export function getTaskTotalFocusMinutes(focusSessions: FocusSession[], taskId: string): number {
  let total = 0;
  for (const s of focusSessions) {
    if (s.phase === 'focus' && s.taskId === taskId) {
      total += Math.max(0, s.durationMinutes);
    }
  }
  return total;
}

export function formatTimerMMSS(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${pad2(mins)}:${pad2(secs)}`;
}

export function formatDurationHM(totalMinutes: number, lang: Language): string {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (lang === 'ar') {
    if (h === 0) return `${m} د`;
    if (m === 0) return `${h} س`;
    return `${h} س ${m} د`;
  }
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}
