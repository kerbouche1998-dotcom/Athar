import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Filter,
  Folder,
  LayoutTemplate,
  ListTodo,
  Repeat,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { FirstUseTip } from '../../components/ui/FirstUseTip';
import { getT } from '../../i18n/translations';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { TrashEntityType, TrashItem } from '../../types';
import { getEffectiveTodayISO, toLocalDateISO } from '../../utils/dates';
import {
  getDaysUntilPurge,
  groupTrashByType,
  TRASH_RETENTION_OPTIONS,
} from '../../utils/trash';

function TrashTypeIcon({ type, className }: { type: TrashEntityType; className?: string }) {
  switch (type) {
    case 'task':
      return <ListTodo className={className} />;
    case 'project':
      return <Folder className={className} />;
    case 'routine':
      return <Repeat className={className} />;
    case 'taskTemplate':
    case 'projectTemplate':
      return <LayoutTemplate className={className} />;
    case 'savedFilter':
      return <Filter className={className} />;
    case 'customField':
      return <SlidersHorizontal className={className} />;
  }
}

export function TrashView() {
  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const trashRetentionDays = useSettingsStore((s) => s.trashRetentionDays);
  const setTrashRetentionDays = useSettingsStore((s) => s.setTrashRetentionDays);
  const showSystemToast = useNativeUiStore((s) => s.showSystemToast);

  const trash = useTaskStore((s) => s.trash);
  const projects = useTaskStore((s) => s.projects);
  const restoreTrashItem = useTaskStore((s) => s.restoreTrashItem);
  const permanentlyDeleteTrashItem = useTaskStore((s) => s.permanentlyDeleteTrashItem);
  const emptyTrash = useTaskStore((s) => s.emptyTrash);

  const t = getT(language);
  const todayISO = useMemo(() => getEffectiveTodayISO(dayStartsAt), [dayStartsAt]);
  const projectIds = useMemo(() => new Set(projects.map((p) => p.id)), [projects]);

  const groups = useMemo(() => groupTrashByType(trash), [trash]);

  const [confirmEmptyOpen, setConfirmEmptyOpen] = useState(false);
  const [confirmDeleteItem, setConfirmDeleteItem] = useState<TrashItem | null>(null);

  const handleRestore = async (item: TrashItem) => {
    const res = await restoreTrashItem(item.id);
    if (res.restored) {
      showSystemToast(
        res.parentMissing ? t.trash.restoreParentMissing : t.trash.restoredToast
      );
    }
  };

  const handleConfirmDeleteOne = async () => {
    if (!confirmDeleteItem) return;
    await permanentlyDeleteTrashItem(confirmDeleteItem.id);
    setConfirmDeleteItem(null);
    showSystemToast(t.trash.deletedForeverToast);
  };

  const handleConfirmEmpty = async () => {
    await emptyTrash();
    setConfirmEmptyOpen(false);
    showSystemToast(t.trash.deletedForeverToast);
  };

  const formatDeletedDate = (iso: string): string => {
    const localDate = toLocalDateISO(iso, dayStartsAt);
    if (!localDate) return '';
    return new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
      dateStyle: 'medium',
    }).format(new Date(iso));
  };

  return (
    <div className="space-y-5 pb-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Trash2 className="w-6 h-6 accent-text" />
            <span>{t.trash.title}</span>
            {trash.length > 0 && (
              <span className="text-sm font-bold px-2.5 py-0.5 rounded-full bg-elevated border border-subtle text-secondary tabular-nums">
                {trash.length}
              </span>
            )}
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.trash.subtitle}</p>
        </div>

        {trash.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmEmptyOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-rose-500/12 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.trash.emptyTrash}</span>
          </button>
        )}
      </header>

      <FirstUseTip tipId="trash_intro" message={t.guide.tips.trashNotice} />

      {/* Retention period selector */}
      <section className="p-4 rounded-2xl bg-surface border border-subtle flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs font-bold text-primary">{t.trash.retentionLabel}</span>
        <div className="flex flex-wrap gap-1.5">
          {TRASH_RETENTION_OPTIONS.map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => setTrashRetentionDays(days)}
              className={`min-h-[36px] px-3 rounded-xl text-xs font-semibold border tabular-nums ${
                trashRetentionDays === days
                  ? 'accent-soft-bg border-[var(--accent)]'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              {days} {t.trash.daysUnit}
            </button>
          ))}
        </div>
      </section>

      {trash.length === 0 ? (
        <div className="p-10 rounded-3xl bg-surface border border-subtle text-center space-y-2">
          <Trash2 className="w-10 h-10 text-muted mx-auto opacity-50" />
          <p className="text-sm font-semibold text-muted">{t.trash.empty}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {groups.map(({ type, items }) => (
            <section key={type} className="space-y-2.5">
              <h2 className="text-sm font-bold text-primary flex items-center gap-2">
                <TrashTypeIcon type={type} className="w-4 h-4 accent-text" />
                <span>{t.trash.types[type]}</span>
                <span className="text-xs font-normal text-muted tabular-nums">
                  ({items.length})
                </span>
              </h2>

              <div className="space-y-2">
                {items.map((item) => {
                  const daysLeft = getDaysUntilPurge(item, todayISO);
                  const parentMissing =
                    Boolean(item.originalParentId) &&
                    (item.entityType === 'task' || item.entityType === 'routine') &&
                    !projectIds.has(item.originalParentId!);
                  const relTasks = item.related?.tasks?.length ?? 0;
                  const relSections = item.related?.sections?.length ?? 0;
                  const relCompletions = item.related?.routineCompletions?.length ?? 0;

                  return (
                    <div
                      key={item.id}
                      className="p-3.5 rounded-2xl bg-surface border border-subtle space-y-2.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-1">
                          <p className="text-sm font-bold text-primary break-words">
                            {item.label}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-muted tabular-nums">
                            <span>
                              {t.trash.deletedAtLabel}: {formatDeletedDate(item.deletedAt)}
                            </span>
                            <span>·</span>
                            <span className={daysLeft <= 3 ? 'text-rose-500 font-semibold' : ''}>
                              {daysLeft === 0
                                ? t.trash.expiresToday
                                : t.trash.daysLeft.replace('{n}', String(daysLeft))}
                            </span>
                          </div>

                          {(relTasks > 0 || relSections > 0 || relCompletions > 0) && (
                            <div className="flex flex-wrap gap-1.5 pt-0.5">
                              {relTasks > 0 && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-elevated border border-subtle text-secondary tabular-nums">
                                  {t.trash.relatedTasksCount.replace('{n}', String(relTasks))}
                                </span>
                              )}
                              {relSections > 0 && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-elevated border border-subtle text-secondary tabular-nums">
                                  {t.trash.relatedSectionsCount.replace('{n}', String(relSections))}
                                </span>
                              )}
                              {relCompletions > 0 && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-elevated border border-subtle text-secondary tabular-nums">
                                  {t.trash.relatedCompletionsCount.replace(
                                    '{n}',
                                    String(relCompletions)
                                  )}
                                </span>
                              )}
                            </div>
                          )}

                          {parentMissing && (
                            <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1 pt-0.5">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                              <span>{t.trash.restoreParentMissing}</span>
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleRestore(item)}
                            className="min-h-[40px] px-3 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t.trash.restore}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteItem(item)}
                            aria-label={`${t.trash.deleteForever}: ${item.label}`}
                            className="min-w-[40px] min-h-[40px] rounded-xl bg-elevated border border-subtle text-muted hover:text-rose-600 flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Confirm delete single item */}
      <BottomSheet
        open={Boolean(confirmDeleteItem)}
        onClose={() => setConfirmDeleteItem(null)}
        title={t.trash.confirmDeleteOneTitle}
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary leading-relaxed">{t.trash.confirmDeleteOneBody}</p>
          {confirmDeleteItem && (
            <p className="text-sm font-bold text-primary p-3 rounded-xl bg-elevated border border-subtle break-words">
              {confirmDeleteItem.label}
            </p>
          )}
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmDeleteItem(null)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmDeleteOne}
              className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-sm font-bold"
            >
              {t.trash.deleteForever}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Confirm empty trash */}
      <BottomSheet
        open={confirmEmptyOpen}
        onClose={() => setConfirmEmptyOpen(false)}
        title={t.trash.confirmEmptyTitle}
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary leading-relaxed">
            {t.trash.confirmEmptyBody.replace('{n}', String(trash.length))}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmEmptyOpen(false)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              onClick={handleConfirmEmpty}
              className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-sm font-bold"
            >
              {t.trash.emptyTrash}
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
