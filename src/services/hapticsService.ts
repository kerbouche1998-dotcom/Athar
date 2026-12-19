import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { useSettingsStore } from '../store/useSettingsStore';
import { isNative } from '../utils/platform';

function canRunWebVibrate(): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return false;
  }
  const navWithActivation = navigator as Navigator & {
    userActivation?: { hasBeenActive?: boolean };
  };
  return navWithActivation.userActivation?.hasBeenActive ?? false;
}

function isHapticsEnabled(): boolean {
  return useSettingsStore.getState().hapticsEnabled !== false;
}

class HapticsService {
  light(): void {
    if (!isHapticsEnabled()) return;
    if (isNative) {
      void Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
      return;
    }
    if (canRunWebVibrate()) {
      try {
        navigator.vibrate(10);
      } catch {
        // Ignore web vibration failures
      }
    }
  }

  success(): void {
    if (!isHapticsEnabled()) return;
    if (isNative) {
      void Haptics.notification({ type: NotificationType.Success }).catch(() => {});
      return;
    }
    if (canRunWebVibrate()) {
      try {
        navigator.vibrate([15, 40, 20]);
      } catch {
        // Ignore web vibration failures
      }
    }
  }

  error(): void {
    if (!isHapticsEnabled()) return;
    if (isNative) {
      void Haptics.notification({ type: NotificationType.Error }).catch(() => {});
      return;
    }
    if (canRunWebVibrate()) {
      try {
        navigator.vibrate([30, 35, 30]);
      } catch {
        // Ignore web vibration failures
      }
    }
  }

  selection(): void {
    if (!isHapticsEnabled()) return;
    if (isNative) {
      void Haptics.selectionChanged().catch(() => {});
      return;
    }
    if (canRunWebVibrate()) {
      try {
        navigator.vibrate(6);
      } catch {
        // Ignore web vibration failures
      }
    }
  }
}

export const hapticsService = new HapticsService();
