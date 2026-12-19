import { create } from 'zustand';
import type { ErrorLogEntry } from '../types';
import {
  appendErrorLogEntry,
  MAX_ERROR_LOG_ENTRIES,
  sanitizeErrorMessage,
} from '../utils/diagnostics';

const STORAGE_KEY = 'athar_error_log_v1';

function loadErrorLog(): ErrorLogEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.slice(0, MAX_ERROR_LOG_ENTRIES) as ErrorLogEntry[];
  } catch {
    return [];
  }
}

function saveErrorLog(entries: ErrorLogEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors inside error logger
  }
}

function getCurrentScreen(): string {
  if (typeof window === 'undefined') return '/';
  const raw = (window.location.hash || '#/').replace(/^#/, '');
  return raw.split('?')[0] || '/';
}

interface ErrorLogState {
  entries: ErrorLogEntry[];
  logError: (error: unknown, screen?: string, stackOverride?: string) => void;
  clearErrors: () => void;
}

export const useErrorLogStore = create<ErrorLogState>((set, get) => ({
  entries: loadErrorLog(),

  logError: (error, screen, stackOverride) => {
    const entry: ErrorLogEntry = {
      id: `err_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      message: sanitizeErrorMessage(error),
      screen: screen ?? getCurrentScreen(),
      stack: stackOverride ?? (error instanceof Error ? error.stack : undefined),
    };
    const next = appendErrorLogEntry(get().entries, entry);
    saveErrorLog(next);
    set({ entries: next });
  },

  clearErrors: () => {
    saveErrorLog([]);
    set({ entries: [] });
  },
}));

let globalHandlersInstalled = false;

export function installGlobalErrorHandlers(): void {
  if (globalHandlersInstalled || typeof window === 'undefined') return;
  globalHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    useErrorLogStore
      .getState()
      .logError(event.error ?? event.message ?? 'Script error', undefined, event.error?.stack);
  });

  window.addEventListener('unhandledrejection', (event) => {
    useErrorLogStore.getState().logError(event.reason ?? 'Unhandled promise rejection');
  });
}
