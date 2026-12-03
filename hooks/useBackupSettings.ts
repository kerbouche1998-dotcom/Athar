import { useCallback, useMemo, useRef, useState } from 'react';
import { useAthar } from './useAthar';
import { exportBackup, pickBackup } from '@/services/backup';
import { BackupPreview, ImportMode } from '@/services/backupIntegrity';
import { getMergeSummary } from '@/services/backupMerge';

export function useBackupSettings() {
  const { data, restore } = useAthar();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<BackupPreview | null>(null);
  const [mode, setMode] = useState<ImportMode>('merge');
  const operation = useRef(false);
  const mergeSummary = useMemo(() => preview ? getMergeSummary(data, preview.data) : null, [data, preview]);
  const run = useCallback(async (action: () => Promise<void>) => {
    if (operation.current) throw new Error('توجد عملية نسخ أو استعادة قيد التنفيذ. انتظر اكتمالها.');
    operation.current = true;
    setBusy(true);
    try { await action(); }
    finally { operation.current = false; setBusy(false); }
  }, []);
  const exportCurrent = useCallback(() => run(() => exportBackup(data)), [data, run]);
  const selectBackup = useCallback(() => run(async () => {
    setPreview(null);
    const next = await pickBackup();
    setMode('merge');
    setPreview(next);
  }), [run]);
  const applyBackup = useCallback(() => run(async () => {
    if (!preview) throw new Error('اختر نسخة أثر ومعاينتها أولاً.');
    await restore(preview, mode);
    setPreview(null);
  }), [mode, preview, restore, run]);
  const closePreview = useCallback(() => { if (!operation.current) setPreview(null); }, []);
  const selectMode = useCallback((next: string) => {
    if (!operation.current && (next === 'merge' || next === 'replace')) setMode(next);
  }, []);
  return { busy, preview, mode, mergeSummary, exportCurrent, selectBackup, applyBackup, closePreview, selectMode };
}
