import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import Dexie, { type Table } from 'dexie';
import { useSettingsStore } from '../store/useSettingsStore';
import type {
  AtharExportPayload,
  LocalSnapshotMeta,
  LocalSnapshotRecord,
  SnapshotKind,
} from '../types';
import { getTodayISO } from '../utils/dates';
import { isNative } from '../utils/platform';
import {
  estimateJsonByteSize,
  selectSnapshotIdsToPrune,
  shouldTakeWeeklySnapshot,
} from '../utils/snapshots';
import {
  ATHAR_DB_NAME,
  ATHAR_SCHEMA_VERSION,
  createId,
  exportDatabasePayload,
  importDatabasePayload,
} from './database';

class AtharSnapshotsDatabase extends Dexie {
  snapshots!: Table<LocalSnapshotRecord, string>;

  constructor() {
    super('athar_snapshots_v1');
    this.version(1).stores({
      snapshots: 'id, kind, dateISO, createdAt',
    });
  }
}

export const snapshotsDb = new AtharSnapshotsDatabase();

const snapshotListeners = new Set<() => void>();

export function subscribeSnapshotsChange(listener: () => void): () => void {
  snapshotListeners.add(listener);
  return () => {
    snapshotListeners.delete(listener);
  };
}

function notifySnapshotsChanged(): void {
  for (const listener of snapshotListeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getExportableSettingsSnapshot(): AtharExportPayload['settings'] {
  const s = useSettingsStore.getState();
  return {
    language: s.language,
    theme: s.theme,
    accentColor: s.accentColor,
    fontSize: s.fontSize,
    density: s.density,
    weekStartDay: s.weekStartDay,
    dayStartsAt: s.dayStartsAt,
    useHijri: s.useHijri,
    onboardingCompleted: s.onboardingCompleted,
    hapticsEnabled: s.hapticsEnabled,
    // Omit appLock PIN hash/salt for safe restoration
    pomodoro: s.pomodoro,
    dailyGoal: s.dailyGoal,
    planning: s.planning,
    featureFlags: s.featureFlags,
    bottomTabs: s.bottomTabs,
    todaySections: s.todaySections,
    personalMottoText: s.personalMottoText,
    swipeActions: s.swipeActions,
    newTaskDefaults: s.newTaskDefaults,
    priorityStyles: s.priorityStyles,
    prayer: s.prayer,
    backupSafety: s.backupSafety,
    trashRetentionDays: s.trashRetentionDays,
    accessibility: s.accessibility,
    dismissedTips: s.dismissedTips,
  };
}

/**
 * Checks the existing main IndexedDB version BEFORE Dexie opens/migrates it.
 * If an older version exists (< ATHAR_SCHEMA_VERSION), dumps all object stores into
 * the separate snapshots DB as a `pre_migration` snapshot before closing cleanly.
 */
export async function takePreMigrationSnapshotIfNeeded(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  try {
    if (typeof indexedDB.databases === 'function') {
      const list = await indexedDB.databases();
      const existing = list.find((d) => d.name === ATHAR_DB_NAME);
      if (!existing || !existing.version) return false;
      if (existing.version >= ATHAR_SCHEMA_VERSION) return false;
    } else {
      // Fallback: avoid accidentally creating a blank v1 DB on fresh installs
      return false;
    }

    const dumped = await new Promise<{
      version: number;
      tables: Record<string, unknown[]>;
    } | null>((resolve) => {
      const req = indexedDB.open(ATHAR_DB_NAME);
      req.onerror = () => resolve(null);
      req.onupgradeneeded = () => {
        // Should not happen since we checked indexedDB.databases(), abort safely
        req.transaction?.abort();
        resolve(null);
      };
      req.onsuccess = () => {
        const rawDb = req.result;
        if (rawDb.version >= ATHAR_SCHEMA_VERSION || rawDb.objectStoreNames.length === 0) {
          rawDb.close();
          resolve(null);
          return;
        }
        const names = Array.from(rawDb.objectStoreNames);
        try {
          const tx = rawDb.transaction(names, 'readonly');
          const tables: Record<string, unknown[]> = {};
          let remaining = names.length;
          for (const name of names) {
            const getAllReq = tx.objectStore(name).getAll();
            getAllReq.onsuccess = () => {
              tables[name] = getAllReq.result ?? [];
              remaining -= 1;
              if (remaining === 0) {
                const ver = rawDb.version;
                rawDb.close();
                resolve({ version: ver, tables });
              }
            };
            getAllReq.onerror = () => {
              tables[name] = [];
              remaining -= 1;
              if (remaining === 0) {
                const ver = rawDb.version;
                rawDb.close();
                resolve({ version: ver, tables });
              }
            };
          }
        } catch {
          rawDb.close();
          resolve(null);
        }
      };
    });

    if (!dumped) return false;

    const payload: AtharExportPayload = {
      version: dumped.version,
      exportedAt: new Date().toISOString(),
      app: 'athar',
      tasks: (dumped.tables.tasks as AtharExportPayload['tasks']) ?? [],
      projects: (dumped.tables.projects as AtharExportPayload['projects']) ?? [],
      sections: (dumped.tables.sections as AtharExportPayload['sections']) ?? [],
      labels: (dumped.tables.labels as AtharExportPayload['labels']) ?? [],
      history: (dumped.tables.history as AtharExportPayload['history']) ?? [],
      routines: (dumped.tables.routines as AtharExportPayload['routines']) ?? [],
      routineCompletions:
        (dumped.tables.routineCompletions as AtharExportPayload['routineCompletions']) ?? [],
      focusSessions: (dumped.tables.focusSessions as AtharExportPayload['focusSessions']) ?? [],
      dailyLogs: (dumped.tables.dailyLogs as AtharExportPayload['dailyLogs']) ?? [],
      customFields: (dumped.tables.customFields as AtharExportPayload['customFields']) ?? [],
      taskTemplates: (dumped.tables.taskTemplates as AtharExportPayload['taskTemplates']) ?? [],
      projectTemplates:
        (dumped.tables.projectTemplates as AtharExportPayload['projectTemplates']) ?? [],
      savedFilters: (dumped.tables.savedFilters as AtharExportPayload['savedFilters']) ?? [],
      countdowns: (dumped.tables.countdowns as AtharExportPayload['countdowns']) ?? [],
      trash: (dumped.tables.trash as AtharExportPayload['trash']) ?? [],
      settings: getExportableSettingsSnapshot(),
    };

    const record: LocalSnapshotRecord = {
      id: createId('snap'),
      kind: 'pre_migration',
      dateISO: getTodayISO(),
      createdAt: new Date().toISOString(),
      sizeBytes: estimateJsonByteSize(payload),
      schemaVersion: dumped.version,
      label: `v${dumped.version} → v${ATHAR_SCHEMA_VERSION}`,
      payload,
    };

    await snapshotsDb.snapshots.put(record);
    await pruneSnapshotsInDb();
    notifySnapshotsChanged();
    return true;
  } catch {
    return false;
  }
}

async function pruneSnapshotsInDb(): Promise<void> {
  const metas = await listSnapshotsMeta();
  const toDelete = selectSnapshotIdsToPrune(metas);
  if (toDelete.length > 0) {
    await snapshotsDb.snapshots.bulkDelete(toDelete);
  }
}

export async function listSnapshotsMeta(): Promise<LocalSnapshotMeta[]> {
  const all = await snapshotsDb.snapshots.orderBy('createdAt').reverse().toArray();
  return all.map(({ payload: _omit, ...meta }) => meta);
}

export async function getSnapshotById(id: string): Promise<LocalSnapshotRecord | undefined> {
  return snapshotsDb.snapshots.get(id);
}

export async function getLatestSnapshot(): Promise<LocalSnapshotRecord | undefined> {
  const all = await snapshotsDb.snapshots.orderBy('createdAt').reverse().limit(1).toArray();
  return all[0];
}

export async function createLocalSnapshot(
  kind: SnapshotKind,
  label?: string
): Promise<LocalSnapshotMeta> {
  const payload = await exportDatabasePayload(getExportableSettingsSnapshot());
  const nowISO = new Date().toISOString();
  const record: LocalSnapshotRecord = {
    id: createId('snap'),
    kind,
    dateISO: getTodayISO(),
    createdAt: nowISO,
    sizeBytes: estimateJsonByteSize(payload),
    schemaVersion: ATHAR_SCHEMA_VERSION,
    label,
    payload,
  };
  await snapshotsDb.snapshots.put(record);
  await pruneSnapshotsInDb();
  notifySnapshotsChanged();
  const { payload: _omit, ...meta } = record;
  return meta;
}

export async function ensureDailyAndWeeklySnapshots(): Promise<void> {
  try {
    const todayISO = getTodayISO();
    const metas = await listSnapshotsMeta();
    const hasTodayDaily = metas.some((m) => m.kind === 'daily' && m.dateISO === todayISO);
    if (!hasTodayDaily) {
      await createLocalSnapshot('daily');
    }
    if (shouldTakeWeeklySnapshot(metas, todayISO)) {
      await createLocalSnapshot('weekly');
    }
  } catch {
    // Non-fatal background snapshot error
  }
}

export async function restoreSnapshotById(id: string): Promise<boolean> {
  const target = await snapshotsDb.snapshots.get(id);
  if (!target) return false;
  // Always take a pre-restore safety snapshot before overwriting main data
  try {
    await createLocalSnapshot('pre_restore', target.dateISO);
  } catch {
    // Continue restoring even if safety snapshot fails (e.g. quota)
  }
  await importDatabasePayload(target.payload);
  if (target.payload.settings) {
    useSettingsStore.getState().replaceSettings(target.payload.settings);
  }
  return true;
}

export async function deleteSnapshotById(id: string): Promise<void> {
  await snapshotsDb.snapshots.delete(id);
  notifySnapshotsChanged();
}

export async function exportSnapshotToFile(id: string): Promise<string | null> {
  const snap = await snapshotsDb.snapshots.get(id);
  if (!snap) return null;
  const filename = `athar-snapshot-${snap.kind}-${snap.dateISO}.json`;
  const jsonContent = JSON.stringify(snap.payload, null, 2);

  if (isNative) {
    const writeRes = await Filesystem.writeFile({
      path: filename,
      data: jsonContent,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    let fileUri = writeRes.uri;
    if (!fileUri) {
      const uriRes = await Filesystem.getUri({
        path: filename,
        directory: Directory.Cache,
      });
      fileUri = uriRes.uri;
    }
    await Share.share({
      title: filename,
      text: filename,
      url: fileUri,
      files: [fileUri],
      dialogTitle: filename,
    });
    return filename;
  }

  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}
