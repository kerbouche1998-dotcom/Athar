import { create } from 'zustand';
import { notificationService } from '../services/notificationService';
import type { FocusPhase, Task } from '../types';
import {
  computeRemainingSeconds,
  getNextPhaseAfterComplete,
  getPhaseDurationMinutes,
} from '../utils/focus';
import { playFocusCompleteChime, triggerFocusVibration } from '../utils/focusAudio';
import { useSettingsStore } from './useSettingsStore';
import { useTaskStore } from './useTaskStore';

const FOCUS_STORAGE_KEY = 'athar_focus_timer_v1';

interface PersistedFocusState {
  status: 'idle' | 'running' | 'paused';
  phase: FocusPhase;
  taskId: string | null;
  taskTitle: string | null;
  projectId: string | null;
  plannedSeconds: number;
  startedAtMs: number | null;
  endAtMs: number | null;
  pausedRemainingSeconds: number | null;
  completedFocusInCycle: number;
  isOpen: boolean;
}

interface FocusStoreState extends PersistedFocusState {
  wakeLockActive: boolean;
  lastCompletedNotice: FocusPhase | null;

  openFocus: (task?: Task | null, autoStart?: boolean) => void;
  closeOverlay: () => void;
  linkTask: (task: Task | null) => void;
  switchPhase: (phase: FocusPhase) => void;
  start: (task?: Task | null) => void;
  pause: () => void;
  resume: () => void;
  stop: () => Promise<void>;
  syncWithClock: () => Promise<void>;
  clearCompletedNotice: () => void;
  setWakeLockActive: (active: boolean) => void;
}

function getDefaultPersisted(): PersistedFocusState {
  const { pomodoro } = useSettingsStore.getState();
  const focusMins = Math.max(1, pomodoro?.focusMinutes || 25);
  return {
    status: 'idle',
    phase: 'focus',
    taskId: null,
    taskTitle: null,
    projectId: null,
    plannedSeconds: focusMins * 60,
    startedAtMs: null,
    endAtMs: null,
    pausedRemainingSeconds: null,
    completedFocusInCycle: 0,
    isOpen: false,
  };
}

function loadInitialFocusState(): PersistedFocusState {
  const fallback = getDefaultPersisted();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(FOCUS_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PersistedFocusState>;
    return {
      ...fallback,
      ...parsed,
      isOpen: parsed.status === 'running' ? Boolean(parsed.isOpen) : false,
    };
  } catch {
    return fallback;
  }
}

function persistFocusState(state: PersistedFocusState): void {
  if (typeof window === 'undefined') return;
  const clean: PersistedFocusState = {
    status: state.status,
    phase: state.phase,
    taskId: state.taskId,
    taskTitle: state.taskTitle,
    projectId: state.projectId,
    plannedSeconds: state.plannedSeconds,
    startedAtMs: state.startedAtMs,
    endAtMs: state.endAtMs,
    pausedRemainingSeconds: state.pausedRemainingSeconds,
    completedFocusInCycle: state.completedFocusInCycle,
    isOpen: state.isOpen,
  };
  window.localStorage.setItem(FOCUS_STORAGE_KEY, JSON.stringify(clean));
}

let completingLock = false;

export const useFocusStore = create<FocusStoreState>((set, get) => {
  const initial = loadInitialFocusState();

  return {
    ...initial,
    wakeLockActive: false,
    lastCompletedNotice: null,

    openFocus: (task = null, autoStart = false) => {
      const state = get();
      if (state.status === 'idle') {
        const { pomodoro } = useSettingsStore.getState();
        const plannedSeconds = getPhaseDurationMinutes(state.phase, pomodoro) * 60;
        const next: PersistedFocusState = {
          ...state,
          taskId: task ? task.id : state.taskId,
          taskTitle: task ? task.title : state.taskTitle,
          projectId: task ? task.projectId : state.projectId,
          plannedSeconds,
          isOpen: true,
        };
        set(next);
        persistFocusState(next);
        if (autoStart) {
          get().start(task);
        }
      } else {
        set({ isOpen: true });
        persistFocusState({ ...get(), isOpen: true });
      }
    },

    closeOverlay: () => {
      set({ isOpen: false });
      persistFocusState({ ...get(), isOpen: false });
    },

    linkTask: (task) => {
      const next: PersistedFocusState = {
        ...get(),
        taskId: task ? task.id : null,
        taskTitle: task ? task.title : null,
        projectId: task ? task.projectId : null,
      };
      set(next);
      persistFocusState(next);
    },

    switchPhase: (phase) => {
      notificationService.cancelFocusEndNotification();
      const { pomodoro } = useSettingsStore.getState();
      const plannedSeconds = getPhaseDurationMinutes(phase, pomodoro) * 60;
      const next: PersistedFocusState = {
        ...get(),
        status: 'idle',
        phase,
        plannedSeconds,
        startedAtMs: null,
        endAtMs: null,
        pausedRemainingSeconds: null,
      };
      set({ ...next, lastCompletedNotice: null });
      persistFocusState(next);
    },

    start: (task) => {
      const { pomodoro, language } = useSettingsStore.getState();
      const current = get();
      const phase = current.phase;
      const durationMinutes = getPhaseDurationMinutes(phase, pomodoro);
      const plannedSeconds = durationMinutes * 60;
      const nowMs = Date.now();
      const endAtMs = nowMs + plannedSeconds * 1000;

      const resolvedTaskId = task !== undefined ? (task ? task.id : null) : current.taskId;
      const resolvedTaskTitle = task !== undefined ? (task ? task.title : null) : current.taskTitle;
      const resolvedProjectId =
        task !== undefined ? (task ? task.projectId : null) : current.projectId;

      const next: PersistedFocusState = {
        ...current,
        status: 'running',
        taskId: resolvedTaskId,
        taskTitle: resolvedTaskTitle,
        projectId: resolvedProjectId,
        plannedSeconds,
        startedAtMs: nowMs,
        endAtMs,
        pausedRemainingSeconds: null,
        isOpen: true,
      };
      set({ ...next, lastCompletedNotice: null });
      persistFocusState(next);

      notificationService.scheduleFocusEndNotification(
        endAtMs,
        phase,
        resolvedTaskTitle,
        language
      );
    },

    pause: () => {
      const current = get();
      if (current.status !== 'running') return;
      const remaining = computeRemainingSeconds(current, Date.now());
      notificationService.cancelFocusEndNotification();

      const next: PersistedFocusState = {
        ...current,
        status: 'paused',
        endAtMs: null,
        pausedRemainingSeconds: Math.max(1, remaining),
      };
      set(next);
      persistFocusState(next);
    },

    resume: () => {
      const current = get();
      if (current.status !== 'paused') return;
      const { language } = useSettingsStore.getState();
      const remaining = Math.max(1, current.pausedRemainingSeconds ?? current.plannedSeconds);
      const nowMs = Date.now();
      const endAtMs = nowMs + remaining * 1000;

      const next: PersistedFocusState = {
        ...current,
        status: 'running',
        endAtMs,
        pausedRemainingSeconds: null,
      };
      set(next);
      persistFocusState(next);

      notificationService.scheduleFocusEndNotification(
        endAtMs,
        current.phase,
        current.taskTitle,
        language
      );
    },

    stop: async () => {
      const current = get();
      notificationService.cancelFocusEndNotification();

      // Log partial focus session if >= 1 minute elapsed
      if (current.status !== 'idle' && current.phase === 'focus' && current.startedAtMs) {
        const remaining = computeRemainingSeconds(current, Date.now());
        const elapsedSeconds = Math.max(0, current.plannedSeconds - remaining);
        const elapsedMinutes = Math.floor(elapsedSeconds / 60);
        if (elapsedMinutes >= 1) {
          await useTaskStore.getState().recordFocusSession({
            taskId: current.taskId,
            taskTitle: current.taskTitle,
            projectId: current.projectId,
            phase: 'focus',
            startedAt: new Date(current.startedAtMs).toISOString(),
            endedAt: new Date().toISOString(),
            durationMinutes: elapsedMinutes,
            plannedMinutes: Math.round(current.plannedSeconds / 60),
            completed: false,
          });
        }
      }

      const { pomodoro } = useSettingsStore.getState();
      const plannedSeconds = getPhaseDurationMinutes(current.phase, pomodoro) * 60;
      const next: PersistedFocusState = {
        ...current,
        status: 'idle',
        plannedSeconds,
        startedAtMs: null,
        endAtMs: null,
        pausedRemainingSeconds: null,
      };
      set(next);
      persistFocusState(next);
    },

    syncWithClock: async () => {
      const current = get();
      if (current.status !== 'running' || current.endAtMs === null || completingLock) return;

      const remaining = computeRemainingSeconds(current, Date.now());
      if (remaining > 0) return;

      completingLock = true;
      try {
        notificationService.cancelFocusEndNotification();
        playFocusCompleteChime();
        triggerFocusVibration();

        const plannedMinutes = Math.max(1, Math.round(current.plannedSeconds / 60));
        const startedAt = new Date(current.startedAtMs ?? current.endAtMs - current.plannedSeconds * 1000).toISOString();
        const endedAt = new Date(current.endAtMs).toISOString();

        await useTaskStore.getState().recordFocusSession({
          taskId: current.taskId,
          taskTitle: current.taskTitle,
          projectId: current.projectId,
          phase: current.phase,
          startedAt,
          endedAt,
          durationMinutes: plannedMinutes,
          plannedMinutes,
          completed: true,
        });

        if (current.phase === 'focus') {
          useTaskStore.getState().triggerCelebration(plannedMinutes * 2);
        }

        const { pomodoro } = useSettingsStore.getState();
        const { nextPhase, nextCycleCount } = getNextPhaseAfterComplete(
          current.phase,
          current.completedFocusInCycle,
          pomodoro.sessionsBeforeLongBreak
        );
        const nextPlannedSeconds = getPhaseDurationMinutes(nextPhase, pomodoro) * 60;

        const next: PersistedFocusState = {
          ...current,
          status: 'idle',
          phase: nextPhase,
          plannedSeconds: nextPlannedSeconds,
          startedAtMs: null,
          endAtMs: null,
          pausedRemainingSeconds: null,
          completedFocusInCycle: nextCycleCount,
        };
        set({ ...next, lastCompletedNotice: current.phase });
        persistFocusState(next);
      } finally {
        completingLock = false;
      }
    },

    clearCompletedNotice: () => set({ lastCompletedNotice: null }),
    setWakeLockActive: (wakeLockActive) => set({ wakeLockActive }),
  };
});
