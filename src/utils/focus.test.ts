import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeRemainingSeconds,
  formatDurationHM,
  formatTimerMMSS,
  getNextPhaseAfterComplete,
  getTaskTotalFocusMinutes,
} from './focus';
import type { FocusSession } from '../types';

test('computeRemainingSeconds uses Date timestamps accurately when running', () => {
  const baseNow = 1_700_000_000_000;
  const endAt = baseNow + 25 * 60 * 1000;

  assert.equal(
    computeRemainingSeconds(
      {
        status: 'running',
        phase: 'focus',
        plannedSeconds: 1500,
        endAtMs: endAt,
        pausedRemainingSeconds: null,
      },
      baseNow + 90_000 // 90 seconds elapsed
    ),
    1410
  );

  // When phone sleeps past endAt, clamps cleanly to 0
  assert.equal(
    computeRemainingSeconds(
      {
        status: 'running',
        phase: 'focus',
        plannedSeconds: 1500,
        endAtMs: endAt,
        pausedRemainingSeconds: null,
      },
      endAt + 60_000
    ),
    0
  );
});

test('getNextPhaseAfterComplete switches to long break after configured cycle', () => {
  assert.deepEqual(getNextPhaseAfterComplete('focus', 0, 4), {
    nextPhase: 'short_break',
    nextCycleCount: 1,
  });
  assert.deepEqual(getNextPhaseAfterComplete('focus', 3, 4), {
    nextPhase: 'long_break',
    nextCycleCount: 0,
  });
  assert.deepEqual(getNextPhaseAfterComplete('short_break', 2, 4), {
    nextPhase: 'focus',
    nextCycleCount: 2,
  });
});

test('getTaskTotalFocusMinutes sums only focus sessions for matching taskId', () => {
  const sessions: FocusSession[] = [
    {
      id: '1',
      taskId: 't1',
      taskTitle: 'A',
      projectId: null,
      phase: 'focus',
      startedAt: '2026-12-08T10:00:00.000Z',
      endedAt: '2026-12-08T10:25:00.000Z',
      durationMinutes: 25,
      plannedMinutes: 25,
      completed: true,
    },
    {
      id: '2',
      taskId: 't1',
      taskTitle: 'A',
      projectId: null,
      phase: 'short_break',
      startedAt: '2026-12-08T10:25:00.000Z',
      endedAt: '2026-12-08T10:30:00.000Z',
      durationMinutes: 5,
      plannedMinutes: 5,
      completed: true,
    },
    {
      id: '3',
      taskId: 't1',
      taskTitle: 'A',
      projectId: null,
      phase: 'focus',
      startedAt: '2026-12-08T10:30:00.000Z',
      endedAt: '2026-12-08T10:45:00.000Z',
      durationMinutes: 15,
      plannedMinutes: 25,
      completed: false,
    },
  ];
  assert.equal(getTaskTotalFocusMinutes(sessions, 't1'), 40);
  assert.equal(formatTimerMMSS(125), '02:05');
  assert.equal(formatDurationHM(90, 'en'), '1h 30m');
  assert.equal(formatDurationHM(90, 'ar'), '1 س 30 د');
});
