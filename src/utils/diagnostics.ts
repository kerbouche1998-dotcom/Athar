import type { ErrorLogEntry } from '../types';

export const MAX_ERROR_LOG_ENTRIES = 50;

export function sanitizeErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message || err.name || 'Unknown error';
  if (typeof err === 'string') return err.slice(0, 500);
  try {
    return JSON.stringify(err).slice(0, 500);
  } catch {
    return 'Unknown error';
  }
}

export function appendErrorLogEntry(
  current: ErrorLogEntry[],
  entry: ErrorLogEntry,
  maxEntries: number = MAX_ERROR_LOG_ENTRIES
): ErrorLogEntry[] {
  const cleaned: ErrorLogEntry = {
    id: entry.id,
    timestamp: entry.timestamp,
    message: (entry.message || 'Unknown error').slice(0, 500),
    screen: (entry.screen || '/').slice(0, 120),
    stack: entry.stack ? entry.stack.slice(0, 1500) : undefined,
  };
  return [cleaned, ...current].slice(0, maxEntries);
}

export function formatDiagnosticsReport(
  errors: ErrorLogEntry[],
  meta: {
    appVersion: string;
    schemaVersion: number;
    language: string;
    taskCount: number;
    projectCount: number;
    routineCount: number;
    trashCount: number;
    snapshotCount: number;
  }
): string {
  const lines: string[] = [
    '=== Athar Diagnostics Report (Offline) ===',
    `Generated: ${new Date().toISOString()}`,
    `App Version: ${meta.appVersion} | DB Schema: v${meta.schemaVersion} | Lang: ${meta.language}`,
    `Counts: tasks=${meta.taskCount}, projects=${meta.projectCount}, routines=${meta.routineCount}, trash=${meta.trashCount}, snapshots=${meta.snapshotCount}`,
    `Recorded Errors: ${errors.length}`,
    '',
  ];

  if (errors.length === 0) {
    lines.push('No errors recorded.');
  } else {
    errors.forEach((e, idx) => {
      lines.push(
        `[${idx + 1}] ${e.timestamp} | screen=${e.screen} | ${e.message}`
      );
      if (e.stack) {
        const firstLines = e.stack.split('\n').slice(0, 3).join('\n    ');
        lines.push(`    ${firstLines}`);
      }
    });
  }

  return lines.join('\n');
}
