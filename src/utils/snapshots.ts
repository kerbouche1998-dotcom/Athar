import type { Language, LocalSnapshotMeta, SnapshotKind } from '../types';

export const MAX_DAILY_SNAPSHOTS = 7;
export const MAX_WEEKLY_SNAPSHOTS = 4;
export const MAX_SAFETY_SNAPSHOTS_PER_KIND = 5;

/**
 * Pure retention selector returning IDs of snapshots that should be deleted
 * while keeping the latest 7 daily, 4 weekly, and up to 5 per safety/manual kind.
 */
export function selectSnapshotIdsToPrune(metas: LocalSnapshotMeta[]): string[] {
  const byKind = new Map<SnapshotKind, LocalSnapshotMeta[]>();
  for (const meta of metas) {
    const list = byKind.get(meta.kind) ?? [];
    list.push(meta);
    byKind.set(meta.kind, list);
  }

  const pruneIds: string[] = [];

  const pruneBucket = (kind: SnapshotKind, keepCount: number) => {
    const list = (byKind.get(kind) ?? [])
      .slice()
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    if (list.length <= keepCount) return;
    for (let i = keepCount; i < list.length; i++) {
      pruneIds.push(list[i].id);
    }
  };

  pruneBucket('daily', MAX_DAILY_SNAPSHOTS);
  pruneBucket('weekly', MAX_WEEKLY_SNAPSHOTS);
  pruneBucket('pre_migration', MAX_SAFETY_SNAPSHOTS_PER_KIND);
  pruneBucket('pre_import', MAX_SAFETY_SNAPSHOTS_PER_KIND);
  pruneBucket('pre_restore', MAX_SAFETY_SNAPSHOTS_PER_KIND);
  pruneBucket('manual', MAX_SAFETY_SNAPSHOTS_PER_KIND);

  return pruneIds;
}

export function estimateJsonByteSize(value: unknown): number {
  try {
    const str = JSON.stringify(value);
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).byteLength;
    }
    return str.length * 2;
  } catch {
    return 0;
  }
}

export function formatSnapshotSize(bytes: number, lang: Language): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return lang === 'ar' ? '0 ك.ب' : '0 KB';
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return lang === 'ar'
      ? `${Math.max(1, Math.round(kb))} ك.ب`
      : `${Math.max(1, Math.round(kb))} KB`;
  }
  const mb = kb / 1024;
  return lang === 'ar'
    ? `${mb.toFixed(1)} م.ب`
    : `${mb.toFixed(1)} MB`;
}

export function shouldTakeWeeklySnapshot(
  metas: LocalSnapshotMeta[],
  todayISO: string
): boolean {
  const weeklies = metas
    .filter((m) => m.kind === 'weekly')
    .sort((a, b) => b.dateISO.localeCompare(a.dateISO));
  if (weeklies.length === 0) return true;
  const last = weeklies[0].dateISO;
  const [y1, m1, d1] = last.split('-').map(Number);
  const [y2, m2, d2] = todayISO.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return true;
  const diffDays = Math.round(
    (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / (24 * 60 * 60 * 1000)
  );
  return diffDays >= 7;
}
