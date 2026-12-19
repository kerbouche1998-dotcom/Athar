import { useCallback, useEffect, useState } from 'react';
import { Camera, Download, History, RotateCcw, Trash2 } from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import {
  createLocalSnapshot,
  deleteSnapshotById,
  exportSnapshotToFile,
  listSnapshotsMeta,
  restoreSnapshotById,
  subscribeSnapshotsChange,
} from '../../db/snapshotsDb';
import { getT } from '../../i18n/translations';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { LocalSnapshotMeta } from '../../types';
import { formatSnapshotSize } from '../../utils/snapshots';

export function SnapshotsSection() {
  const language = useSettingsStore((s) => s.language);
  const hydrate = useTaskStore((s) => s.hydrate);
  const showSystemToast = useNativeUiStore((s) => s.showSystemToast);
  const t = getT(language);

  const [items, setItems] = useState<LocalSnapshotMeta[]>([]);
  const [busy, setBusy] = useState(false);
  const [confirmRestore, setConfirmRestore] = useState<LocalSnapshotMeta | null>(null);

  const refresh = useCallback(async () => {
    try {
      const list = await listSnapshotsMeta();
      setItems(list);
    } catch {
      // Ignore read errors
    }
  }, []);

  useEffect(() => {
    void refresh();
    return subscribeSnapshotsChange(() => {
      void refresh();
    });
  }, [refresh]);

  const handleTakeManual = async () => {
    setBusy(true);
    try {
      await createLocalSnapshot('manual');
      await refresh();
      showSystemToast(t.snapshots.savedToast);
    } catch {
      showSystemToast(t.snapshots.errorToast);
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreConfirmed = async () => {
    if (!confirmRestore) return;
    setBusy(true);
    try {
      const ok = await restoreSnapshotById(confirmRestore.id);
      if (ok) {
        await hydrate();
        await refresh();
        showSystemToast(t.snapshots.restoredToast);
      } else {
        showSystemToast(t.snapshots.errorToast);
      }
    } catch {
      showSystemToast(t.snapshots.errorToast);
    } finally {
      setConfirmRestore(null);
      setBusy(false);
    }
  };

  const handleExportFile = async (snap: LocalSnapshotMeta) => {
    try {
      await exportSnapshotToFile(snap.id);
      showSystemToast(t.snapshots.exportedToast);
    } catch {
      // User may have cancelled share sheet
    }
  };

  const handleDelete = async (snap: LocalSnapshotMeta) => {
    try {
      await deleteSnapshotById(snap.id);
      await refresh();
    } catch {
      showSystemToast(t.snapshots.errorToast);
    }
  };

  const formatTimestamp = (iso: string) =>
    new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));

  return (
    <section
      id="snapshots-settings"
      className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5 min-w-0 flex-1">
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <History className="w-4 h-4 accent-text" />
            <span>{t.snapshots.title}</span>
          </h2>
          <p className="text-xs text-muted leading-relaxed">{t.snapshots.subtitle}</p>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={handleTakeManual}
          className="min-h-[42px] px-3.5 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1.5 shrink-0 disabled:opacity-50"
        >
          <Camera className="w-4 h-4" />
          <span>{t.snapshots.takeNow}</span>
        </button>
      </div>

      {items.length > 0 && (
        <p className="text-xs font-semibold text-secondary tabular-nums">
          {t.snapshots.countLabel.replace('{n}', String(items.length))}
        </p>
      )}

      {items.length === 0 ? (
        <p className="text-xs text-muted py-3 text-center">{t.snapshots.empty}</p>
      ) : (
        <div className="space-y-2 max-h-80 overflow-y-auto pe-1">
          {items.map((snap) => (
            <div
              key={snap.id}
              className="p-3 rounded-2xl bg-elevated border border-subtle flex flex-wrap items-center justify-between gap-2.5"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-surface border border-subtle text-primary">
                    {t.snapshots.kinds[snap.kind]}
                  </span>
                  <span className="text-xs font-semibold text-muted tabular-nums">
                    {formatSnapshotSize(snap.sizeBytes, language)}
                  </span>
                  {snap.label && (
                    <span className="text-[11px] text-muted truncate">{snap.label}</span>
                  )}
                </div>
                <p className="text-[11px] text-muted tabular-nums">
                  {formatTimestamp(snap.createdAt)} · v{snap.schemaVersion}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirmRestore(snap)}
                  className="min-h-[38px] px-2.5 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary hover:border-[var(--accent)] flex items-center gap-1"
                >
                  <RotateCcw className="w-3.5 h-3.5 accent-text" />
                  <span>{t.snapshots.restore}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleExportFile(snap)}
                  aria-label={`${t.snapshots.exportFile} ${snap.dateISO}`}
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-surface border border-subtle text-secondary hover:text-primary flex items-center justify-center"
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void handleDelete(snap)}
                  aria-label={`${t.snapshots.delete} ${snap.dateISO}`}
                  className="min-w-[38px] min-h-[38px] rounded-xl bg-surface border border-subtle text-muted hover:text-rose-600 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <BottomSheet
        open={Boolean(confirmRestore)}
        onClose={() => setConfirmRestore(null)}
        title={t.snapshots.confirmRestoreTitle}
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary leading-relaxed">
            {confirmRestore
              ? t.snapshots.confirmRestoreBody.replace(
                  '{date}',
                  formatTimestamp(confirmRestore.createdAt)
                )
              : ''}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmRestore(null)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={handleRestoreConfirmed}
              className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold disabled:opacity-50"
            >
              {t.snapshots.restore}
            </button>
          </div>
        </div>
      </BottomSheet>
    </section>
  );
}
