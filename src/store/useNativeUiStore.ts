import { create } from 'zustand';
import type { Language } from '../types';
import { getTodayISO } from '../utils/dates';

export type ExactAlarmStatus = 'granted' | 'denied' | 'prompt';
export type NotificationPermStatus = 'granted' | 'denied' | 'default' | 'unsupported';

interface NativeUiState {
  permissionStatus: NotificationPermStatus;
  exactAlarmStatus: ExactAlarmStatus;
  rationaleOpen: boolean;
  rationalePendingResolve: ((allowed: boolean) => void) | null;
  voiceRationaleOpen: boolean;
  voiceRationalePendingResolve: ((allowed: boolean) => void) | null;
  systemToast: { id: number; message: string } | null;
  dayRolloverTick: number;
  lastCalendarDayISO: string;

  setPermissionStatus: (status: NotificationPermStatus) => void;
  setExactAlarmStatus: (status: ExactAlarmStatus) => void;
  openRationale: (onDecision: (allowed: boolean) => void) => void;
  resolveRationale: (allowed: boolean) => void;
  openVoiceRationale: (onDecision: (allowed: boolean) => void) => void;
  resolveVoiceRationale: (allowed: boolean) => void;
  showSystemToast: (message: string, durationMs?: number) => void;
  clearSystemToast: () => void;
  bumpDayRollover: () => void;
}

const RATIONALE_SEEN_KEY = 'athar_notif_rationale_seen_v1';
const VOICE_RATIONALE_SEEN_KEY = 'athar_voice_rationale_seen_v1';

export function hasSeenNotificationRationale(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(RATIONALE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markNotificationRationaleSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RATIONALE_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

export function hasSeenVoiceRationale(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(VOICE_RATIONALE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markVoiceRationaleSeen(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VOICE_RATIONALE_SEEN_KEY, '1');
  } catch {
    // Ignore storage errors
  }
}

let systemToastTimer: number | null = null;

export const useNativeUiStore = create<NativeUiState>((set, get) => ({
  permissionStatus: 'default',
  exactAlarmStatus: 'granted',
  rationaleOpen: false,
  rationalePendingResolve: null,
  voiceRationaleOpen: false,
  voiceRationalePendingResolve: null,
  systemToast: null,
  dayRolloverTick: 0,
  lastCalendarDayISO: getTodayISO(),

  setPermissionStatus: (permissionStatus) => set({ permissionStatus }),
  setExactAlarmStatus: (exactAlarmStatus) => set({ exactAlarmStatus }),

  openRationale: (onDecision) => {
    const prev = get().rationalePendingResolve;
    if (prev) prev(false);
    set({ rationaleOpen: true, rationalePendingResolve: onDecision });
  },

  resolveRationale: (allowed) => {
    const cb = get().rationalePendingResolve;
    markNotificationRationaleSeen();
    set({ rationaleOpen: false, rationalePendingResolve: null });
    if (cb) cb(allowed);
  },

  openVoiceRationale: (onDecision) => {
    const prev = get().voiceRationalePendingResolve;
    if (prev) prev(false);
    set({ voiceRationaleOpen: true, voiceRationalePendingResolve: onDecision });
  },

  resolveVoiceRationale: (allowed) => {
    const cb = get().voiceRationalePendingResolve;
    markVoiceRationaleSeen();
    set({ voiceRationaleOpen: false, voiceRationalePendingResolve: null });
    if (cb) cb(allowed);
  },

  showSystemToast: (message, durationMs = 2400) => {
    const id = Date.now() + Math.random();
    if (typeof window !== 'undefined' && systemToastTimer !== null) {
      window.clearTimeout(systemToastTimer);
    }
    set({ systemToast: { id, message } });
    if (typeof window !== 'undefined') {
      systemToastTimer = window.setTimeout(() => {
        if (get().systemToast?.id === id) {
          set({ systemToast: null });
        }
      }, durationMs);
    }
  },

  clearSystemToast: () => set({ systemToast: null }),

  bumpDayRollover: () =>
    set((s) => ({
      dayRolloverTick: s.dayRolloverTick + 1,
      lastCalendarDayISO: getTodayISO(),
    })),
}));

export function getDoubleBackToastMessage(lang: Language): string {
  return lang === 'ar' ? 'اضغط مرة أخرى للخروج' : 'Press back again to exit';
}
