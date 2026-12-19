import type { TrashEntityType, TrashItem, TrashRelatedData } from '../types';
import { addDaysISO, diffDaysISO, getTodayISO, toLocalDateISO } from './dates';

export const DEFAULT_TRASH_RETENTION_DAYS = 30;
export const TRASH_RETENTION_OPTIONS = [7, 14, 30, 60, 90] as const;

export function sanitizeRetentionDays(days: unknown): number {
  const n = typeof days === 'number' && Number.isFinite(days) ? Math.round(days) : DEFAULT_TRASH_RETENTION_DAYS;
  return Math.max(1, Math.min(365, n));
}

export function createTrashItem(params: {
  id: string;
  entityType: TrashEntityType;
  entityId: string;
  label: string;
  payload: TrashItem['payload'];
  originalParentId?: string | null;
  related?: TrashRelatedData;
  batchId?: string | null;
  retentionDays?: number;
  deletedAtISO?: string;
  todayISO?: string;
}): TrashItem {
  const deletedAt = params.deletedAtISO ?? new Date().toISOString();
  const baseDateISO =
    params.todayISO ?? toLocalDateISO(deletedAt) ?? getTodayISO();
  const retention = sanitizeRetentionDays(params.retentionDays);

  return {
    id: params.id,
    entityType: params.entityType,
    entityId: params.entityId,
    label: (params.label || '').trim() || params.entityId,
    originalParentId: params.originalParentId ?? null,
    deletedAt,
    purgeAfter: addDaysISO(baseDateISO, retention),
    batchId: params.batchId ?? null,
    payload: params.payload,
    related: params.related,
  };
}

export function getDaysUntilPurge(item: TrashItem, todayISO: string = getTodayISO()): number {
  if (!item.purgeAfter) return 0;
  return Math.max(0, diffDaysISO(todayISO, item.purgeAfter));
}

export function isTrashItemExpired(item: TrashItem, todayISO: string = getTodayISO()): boolean {
  if (!item.purgeAfter) return false;
  return item.purgeAfter <= todayISO;
}

export function partitionExpiredTrash(
  items: TrashItem[],
  todayISO: string = getTodayISO()
): { active: TrashItem[]; expired: TrashItem[] } {
  const active: TrashItem[] = [];
  const expired: TrashItem[] = [];
  for (const item of items) {
    if (isTrashItemExpired(item, todayISO)) {
      expired.push(item);
    } else {
      active.push(item);
    }
  }
  return { active, expired };
}

export const TRASH_ENTITY_ORDER: TrashEntityType[] = [
  'task',
  'project',
  'routine',
  'taskTemplate',
  'projectTemplate',
  'savedFilter',
  'customField',
];

export function groupTrashByType(
  items: TrashItem[]
): Array<{ type: TrashEntityType; items: TrashItem[] }> {
  const map = new Map<TrashEntityType, TrashItem[]>();
  for (const item of items) {
    const list = map.get(item.entityType) ?? [];
    list.push(item);
    map.set(item.entityType, list);
  }
  return TRASH_ENTITY_ORDER.filter((type) => (map.get(type)?.length ?? 0) > 0).map(
    (type) => ({
      type,
      items: (map.get(type) ?? []).sort((a, b) =>
        b.deletedAt.localeCompare(a.deletedAt)
      ),
    })
  );
}
