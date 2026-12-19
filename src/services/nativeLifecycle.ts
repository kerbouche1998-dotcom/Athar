import { App } from '@capacitor/app';
import { useAppLockStore } from '../store/useAppLockStore';
import { useFocusStore } from '../store/useFocusStore';
import { getDoubleBackToastMessage, useNativeUiStore } from '../store/useNativeUiStore';
import { useSettingsStore } from '../store/useSettingsStore';
import { useTaskStore } from '../store/useTaskStore';
import { closeTopOverlay } from '../utils/overlayStack';
import { isNative } from '../utils/platform';
import { buildCompletionSet, isRoutineDoneOnDate } from '../utils/routines';
import { keepAwakeService } from './keepAwakeService';
import { notificationService } from './notificationService';

function getCurrentHashPath(): string {
  if (typeof window === 'undefined') return '/';
  const raw = (window.location.hash || '#/').replace(/^#/, '');
  const path = raw.split('?')[0] || '/';
  return path.startsWith('/') ? path : `/${path}`;
}

export function handleAppResume(): void {
  useAppLockStore.getState().checkResumeLock();
  useNativeUiStore.getState().bumpDayRollover();
  const focus = useFocusStore.getState();
  focus.syncWithClock();
  if (useFocusStore.getState().status === 'running') {
    void keepAwakeService.acquire().then((ok) => {
      useFocusStore.getState().setWakeLockActive(ok);
    });
  }
  void notificationService.refreshPermissionStatuses();
  useTaskStore.getState().resyncAllNotifications();
  if (isNative) {
    void notificationService.rebuildAllNativeNotifications();
  }
}

export function setupNativeLifecycle(onNavigateBack?: () => void): () => void {
  let disposed = false;
  let lastBackPressMs = 0;
  const handles: Array<{ remove: () => Promise<void> }> = [];

  notificationService.registerAppHandlers({
    getSnapshot: () => {
      const taskState = useTaskStore.getState();
      if (!taskState.initialized) return null;
      const settings = useSettingsStore.getState();
      const focus = useFocusStore.getState();
      return {
        tasks: taskState.tasks,
        routines: taskState.routines,
        routineCompletions: taskState.routineCompletions,
        language: settings.language,
        dayStartsAt: settings.dayStartsAt,
        planning: settings.planning,
        prayer: settings.prayer,
        featureFlags: settings.featureFlags,
        focusSession:
          focus.status === 'running' && focus.endAtMs
            ? {
                endAtMs: focus.endAtMs,
                phase: focus.phase,
                taskTitle: focus.taskTitle,
              }
            : null,
      };
    },
    onOpenTask: (taskId) => {
      useTaskStore.getState().setActiveTaskDetailId(taskId);
    },
    onCompleteTask: async (taskId) => {
      const state = useTaskStore.getState();
      const target = state.tasks.find((t) => t.id === taskId);
      if (target && target.status === 'active') {
        await state.toggleTaskCompletion(taskId);
      }
      if (isNative) {
        await notificationService.rebuildAllNativeNotifications();
      }
    },
    onOpenRoutine: (routineId) => {
      useTaskStore.getState().setActiveRoutineDetailId(routineId);
    },
    onCompleteRoutine: async (routineId, dateISO) => {
      const state = useTaskStore.getState();
      const set = buildCompletionSet(state.routineCompletions);
      if (!isRoutineDoneOnDate(routineId, dateISO, set)) {
        await state.toggleRoutineCompletion(routineId, dateISO);
      }
      if (isNative) {
        await notificationService.rebuildAllNativeNotifications();
      }
    },
    onOpenPlanning: (ritual) => {
      if (typeof window !== 'undefined') {
        window.location.hash = '#/';
      }
      if (ritual === 'evening') {
        useTaskStore.getState().setEveningReviewOpen(true);
      } else {
        useTaskStore.getState().setMorningPlanningOpen(true);
      }
    },
  });

  void notificationService.initNative().then(() => {
    if (!disposed && isNative) {
      void notificationService.rebuildAllNativeNotifications();
    }
  });

  if (isNative) {
    void App.addListener('backButton', ({ canGoBack }) => {
      if (disposed) return;

      // Never allow hardware Back to dismiss the App Lock screen
      if (useAppLockStore.getState().isLocked) {
        const now = Date.now();
        if (now - lastBackPressMs < 2000) {
          void App.exitApp();
          return;
        }
        lastBackPressMs = now;
        const lang = useSettingsStore.getState().language;
        useNativeUiStore.getState().showSystemToast(getDoubleBackToastMessage(lang), 2000);
        return;
      }

      // 1. Close topmost open bottom sheet / focus view / modal
      if (closeTopOverlay()) {
        return;
      }

      // 2. Navigate back if not on root screen
      const path = getCurrentHashPath();
      if (path !== '/') {
        if (onNavigateBack) {
          onNavigateBack();
        } else if (canGoBack) {
          window.history.back();
        } else {
          window.location.hash = '#/';
        }
        return;
      }

      // 3. On root screen: require pressing Back twice within 2 seconds
      const now = Date.now();
      if (now - lastBackPressMs < 2000) {
        void App.exitApp();
        return;
      }
      lastBackPressMs = now;
      const lang = useSettingsStore.getState().language;
      useNativeUiStore.getState().showSystemToast(getDoubleBackToastMessage(lang), 2000);
    }).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handles.push(h);
      }
    });

    void App.addListener('appStateChange', ({ isActive }) => {
      if (disposed) return;
      if (isActive) {
        handleAppResume();
      } else {
        useAppLockStore.getState().recordBackground();
      }
    }).then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handles.push(h);
      }
    });
  }

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') {
      handleAppResume();
    } else if (document.visibilityState === 'hidden') {
      useAppLockStore.getState().recordBackground();
    }
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  return () => {
    disposed = true;
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    for (const h of handles) {
      void h.remove();
    }
  };
}
