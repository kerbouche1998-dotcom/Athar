import { create } from 'zustand';
import {
  evaluateFailedPinAttempt,
  shouldLockAfterBackground,
  verifyPinAgainstRecord,
} from '../utils/appLock';
import { useSettingsStore } from './useSettingsStore';

const LOCK_META_KEY = 'athar_lock_state_v1';

interface PersistedLockMeta {
  failedAttempts: number;
  lockoutUntilMs: number | null;
}

function loadLockMeta(): PersistedLockMeta {
  if (typeof window === 'undefined') return { failedAttempts: 0, lockoutUntilMs: null };
  try {
    const raw = window.localStorage.getItem(LOCK_META_KEY);
    if (!raw) return { failedAttempts: 0, lockoutUntilMs: null };
    const parsed = JSON.parse(raw) as Partial<PersistedLockMeta>;
    return {
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockoutUntilMs: typeof parsed.lockoutUntilMs === 'number' ? parsed.lockoutUntilMs : null,
    };
  } catch {
    return { failedAttempts: 0, lockoutUntilMs: null };
  }
}

function saveLockMeta(meta: PersistedLockMeta): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCK_META_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage errors
  }
}

function shouldStartLocked(): boolean {
  const { appLock } = useSettingsStore.getState();
  return Boolean(appLock.enabled && appLock.pinHash && appLock.pinSalt);
}

interface AppLockStoreState {
  isLocked: boolean;
  backgroundedAtMs: number | null;
  failedAttempts: number;
  lockoutUntilMs: number | null;

  lockNow: () => void;
  unlock: () => void;
  recordBackground: () => void;
  checkResumeLock: () => void;
  attemptUnlock: (pin: string) => Promise<{
    ok: boolean;
    lockedOut: boolean;
    lockoutUntilMs: number | null;
    failedAttempts: number;
  }>;
  resetCooldown: () => void;
}

const initialMeta = loadLockMeta();

export const useAppLockStore = create<AppLockStoreState>((set, get) => ({
  isLocked: shouldStartLocked(),
  backgroundedAtMs: null,
  failedAttempts: initialMeta.failedAttempts,
  lockoutUntilMs: initialMeta.lockoutUntilMs,

  lockNow: () => {
    if (!shouldStartLocked()) return;
    set({ isLocked: true, backgroundedAtMs: null });
  },

  unlock: () => {
    saveLockMeta({ failedAttempts: 0, lockoutUntilMs: null });
    set({
      isLocked: false,
      backgroundedAtMs: null,
      failedAttempts: 0,
      lockoutUntilMs: null,
    });
  },

  recordBackground: () => {
    set({ backgroundedAtMs: Date.now() });
  },

  checkResumeLock: () => {
    const { appLock } = useSettingsStore.getState();
    const { backgroundedAtMs, isLocked } = get();
    if (isLocked) return;
    if (
      shouldLockAfterBackground(
        appLock.enabled,
        Boolean(appLock.pinHash && appLock.pinSalt),
        backgroundedAtMs,
        Date.now(),
        appLock.lockDelayMinutes
      )
    ) {
      set({ isLocked: true, backgroundedAtMs: null });
    } else {
      set({ backgroundedAtMs: null });
    }
  },

  attemptUnlock: async (pin) => {
    const now = Date.now();
    const { lockoutUntilMs, failedAttempts } = get();
    if (lockoutUntilMs && now < lockoutUntilMs) {
      return { ok: false, lockedOut: true, lockoutUntilMs, failedAttempts };
    }

    const { appLock } = useSettingsStore.getState();
    const ok = await verifyPinAgainstRecord(pin, appLock);
    if (ok) {
      saveLockMeta({ failedAttempts: 0, lockoutUntilMs: null });
      set({
        isLocked: false,
        backgroundedAtMs: null,
        failedAttempts: 0,
        lockoutUntilMs: null,
      });
      return { ok: true, lockedOut: false, lockoutUntilMs: null, failedAttempts: 0 };
    }

    const evaluated = evaluateFailedPinAttempt(failedAttempts, now);
    saveLockMeta({
      failedAttempts: evaluated.failedAttempts,
      lockoutUntilMs: evaluated.lockoutUntilMs,
    });
    set({
      failedAttempts: evaluated.failedAttempts,
      lockoutUntilMs: evaluated.lockoutUntilMs,
    });
    return {
      ok: false,
      lockedOut: evaluated.triggeredCooldown,
      lockoutUntilMs: evaluated.lockoutUntilMs,
      failedAttempts: evaluated.failedAttempts,
    };
  },

  resetCooldown: () => {
    saveLockMeta({ failedAttempts: 0, lockoutUntilMs: null });
    set({ failedAttempts: 0, lockoutUntilMs: null });
  },
}));
