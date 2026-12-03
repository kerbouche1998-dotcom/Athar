import { createContext, ReactNode, SetStateAction, useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AtharData, Task, Space, Settings, Pattern, Field, initialData, uid, makeTask, dayKey } from '@/services/model';
import { loadData, saveData } from '@/services/storage';
import { applyOverduePolicy } from '@/services/engine';
import { syncNotifications } from '@/services/device';
import { materializeBackup } from '@/services/backup';
import { BackupPreview, ImportMode, revalidatePreview, validateData } from '@/services/backupIntegrity';
import { mergeBackupData } from '@/services/backupMerge';
import { resetAppearanceSettings } from '@/services/appearance';
interface AtharContextValue {
  data: AtharData; ready: boolean; error: string; clearError: () => void; reload: () => Promise<void>;
  addTask: (title: string, spaceId?: string | null, listId?: string | null) => void;
  updateTask: (id: string, patch: Partial<Task>) => void; toggleTask: (id: string) => void; focusTask: (id: string) => void;
  bulkTasks: (ids: string[], patch: Partial<Task>) => void; deletePermanently: (ids: string[]) => void;
  addSpace: (title: string, color: string) => void; updateSpace: (id: string, patch: Partial<Space>) => void;
  addList: (spaceId: string, title: string) => void; addField: (spaceId: string, field: Omit<Field, 'id'>) => void;
  generateTasks: (spaceId: string | null, prefix: string, count: number, listId?: string | null) => void;
  updateSettings: (patch: Partial<Settings>) => void; resetAppearance: () => void; addPattern: (title: string, target: number) => void; removePattern: (id: string) => void; checkPattern: (id: string) => void; closeDay: () => void;
  addSound: (sound: AtharData['sounds'][number]) => void; restore: (preview: BackupPreview, mode?: ImportMode) => Promise<void>;
}
export const AtharContext = createContext<AtharContextValue | undefined>(undefined);
export function AtharProvider({ children }: { children: ReactNode }) {
  const [data, setStoredData] = useState<AtharData>(initialData);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [notificationRefresh, setNotificationRefresh] = useState(0);
  const saveQueue = useRef<Promise<void>>(Promise.resolve());
  const notificationQueue = useRef<Promise<void>>(Promise.resolve());
  const restoring = useRef(false);
  const revision = useRef(0);
  const dataRef = useRef(data);
  dataRef.current = data;
  const setData = useCallback((update: SetStateAction<AtharData>) => {
    if (restoring.current) {
      setError('انتظر اكتمال استعادة أثر قبل تعديل البيانات.');
      return;
    }
    setStoredData(update);
  }, []);
  const reload = useCallback(async () => {
    if (restoring.current) return;
    setReady(false);
    try {
      const loaded = await loadData();
      setData(applyOverduePolicy(loaded));
      setError('');
      setReady(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذّر فتح بيانات أثر المحلية. لم يتم استبدالها.');
    }
  }, [setData]);
  useEffect(() => { void reload(); }, [reload]);
  useEffect(() => {
    if (!ready || restoring.current) return;
    const currentRevision = revision.current;
    saveQueue.current = saveQueue.current.then(async () => {
      if (revision.current !== currentRevision || restoring.current) return;
      await saveData(data);
    }).catch(() => { setError('تعذّر حفظ التغييرات على الجهاز. تحقق من مساحة التخزين.'); });
  }, [data, ready]);
  useEffect(() => {
    if (!ready || restoring.current) return;
    const currentRevision = revision.current;
    notificationQueue.current = notificationQueue.current.then(async () => {
      if (revision.current !== currentRevision || restoring.current) return;
      await syncNotifications(data.tasks, data.settings.notifications);
    }).catch(() => { setError('لم يتمكن أثر من جدولة التنبيهات. تحقق من أذونات الجهاز.'); });
  }, [data.tasks, data.settings.notifications, ready, notificationRefresh]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', state => {
      if (state === 'active' && !restoring.current) {
        setData(d => applyOverduePolicy(d));
        // Re-check OS permissions even when the keep policy leaves the task array unchanged.
        setNotificationRefresh(value => value + 1);
      }
    });
    return () => listener.remove();
  }, [setData]);
  const addTask = useCallback((title: string, spaceId: string | null = null, listId: string | null = null) => { if (!title.trim()) return; setData(d => ({ ...d, tasks: [...d.tasks, { ...makeTask(title.slice(0, 500), spaceId), listId }] })); }, []);
  const updateTask = useCallback((id: string, patch: Partial<Task>) => setData(d => ({ ...d, tasks: d.tasks.map(t => t.id === id ? { ...t, ...patch, id: t.id } : t) })), []);
  const toggleTask = useCallback((id: string) => setData(d => ({ ...d, tasks: d.tasks.map(t => t.id === id ? { ...t, done: !t.done, completedAt: !t.done ? new Date().toISOString() : null, focused: false } : t) })), []);
  const focusTask = useCallback((id: string) => setData(d => ({ ...d, tasks: d.tasks.map(t => ({ ...t, focused: t.id === id && !t.focused && !t.done })) })), []);
  const bulkTasks = useCallback((ids: string[], patch: Partial<Task>) => setData(d => ({ ...d, tasks: d.tasks.map(t => ids.includes(t.id) ? { ...t, ...patch } : t) })), []);
  const deletePermanently = useCallback((ids: string[]) => setData(d => ({ ...d, tasks: d.tasks.filter(t => !ids.includes(t.id)) })), []);
  const addSpace = useCallback((title: string, color: string) => { if (!title.trim()) return; setData(d => ({ ...d, spaces: [...d.spaces, { id: uid(), title: title.trim(), color, deletedAt: null, lists: [], fields: [] }] })); }, []);
  const updateSpace = useCallback((id: string, patch: Partial<Space>) => setData(d => ({ ...d, spaces: d.spaces.map(s => s.id === id ? { ...s, ...patch } : s), tasks: patch.deletedAt ? d.tasks.map(t => t.spaceId === id ? { ...t, deletedAt: patch.deletedAt! } : t) : d.tasks })), []);
  const addList = useCallback((spaceId: string, title: string) => { if (!title.trim()) return; setData(d => ({ ...d, spaces: d.spaces.map(s => s.id === spaceId ? { ...s, lists: [...s.lists, { id: uid(), title: title.trim() }] } : s) })); }, []);
  const addField = useCallback((spaceId: string, field: Omit<Field, 'id'>) => setData(d => ({ ...d, spaces: d.spaces.map(s => s.id === spaceId ? { ...s, fields: [...s.fields, { ...field, id: uid() }] } : s) })), []);
  const generateTasks = useCallback((spaceId: string | null, prefix: string, count: number, listId: string | null = null) => { if (!Number.isInteger(count) || count < 1 || count > 200 || !prefix.trim()) return; const generated = Array.from({ length: count }, (_, i) => ({ ...makeTask(`${prefix.trim()} ${i + 1}`, spaceId), listId })); setData(d => ({ ...d, tasks: [...d.tasks, ...generated] })); }, []);
  const updateSettings = useCallback((patch: Partial<Settings>) => setData(d => applyOverduePolicy({ ...d, settings: { ...d.settings, ...patch } })), []);
  // Visual reset bypasses overdue policies: tasks, alarms, and schedules stay untouched.
  const resetAppearance = useCallback(() => setData(d => ({ ...d, settings: resetAppearanceSettings(d.settings) })), [setData]);
  const addPattern = useCallback((title: string, target: number) => { if (!title.trim()) return; const p: Pattern = { id: uid(), title: title.trim(), target, checkedDays: [] }; setData(d => ({ ...d, patterns: [...d.patterns, p] })); }, []);
  const removePattern = useCallback((id: string) => setData(d => ({ ...d, patterns: d.patterns.filter(p => p.id !== id) })), []);
  const checkPattern = useCallback((id: string) => setData(d => { const key = dayKey(new Date(), d.settings.dayStart); return { ...d, patterns: d.patterns.map(p => p.id === id ? { ...p, checkedDays: p.checkedDays.includes(key) ? p.checkedDays.filter(k => k !== key) : [...p.checkedDays, key] } : p) }; }), []);
  const closeDay = useCallback(() => setData(d => { const key = dayKey(new Date(), d.settings.dayStart); return { ...d, closedDays: [...new Set([...d.closedDays, key])] }; }), []);
  const addSound = useCallback((sound: AtharData['sounds'][number]) => setData(d => ({ ...d, sounds: [...d.sounds, sound], settings: { ...d.settings, soundId: sound.id } })), []);
  const restore = useCallback(async (preview: BackupPreview, mode: ImportMode = 'replace') => {
    if (!ready) throw new Error('انتظر اكتمال تحميل بيانات أثر قبل الاستعادة.');
    if (restoring.current) throw new Error('توجد استعادة قيد التنفيذ.');
    if (mode !== 'merge' && mode !== 'replace') throw new Error('طريقة الاستعادة غير مدعومة.');
    const checked = revalidatePreview(preview);
    restoring.current = true;
    revision.current += 1;
    try {
      // Drain existing writes and notification work before committing a new snapshot.
      await saveQueue.current;
      await notificationQueue.current;
      const current = validateData(dataRef.current);
      const incoming = await materializeBackup(checked, mode === 'merge' ? current.sounds : []);
      const next = mode === 'merge' ? mergeBackupData(current, incoming) : incoming;
      // Keep the established recovery key and primary v1 store unchanged.
      await AsyncStorage.setItem('athar.beforeRestore.v1', JSON.stringify(current));
      await saveData(next);
      dataRef.current = next;
      setStoredData(next);
      setError('');
    } finally {
      restoring.current = false;
      // Also re-arm normal saving/scheduling if a failed import skipped pending effects.
      setStoredData(current => ({ ...current, tasks: [...current.tasks] }));
    }
  }, [ready]);
  return <AtharContext.Provider value={{ data, ready, error, clearError: () => setError(''), reload, addTask, updateTask, toggleTask, focusTask, bulkTasks, deletePermanently, addSpace, updateSpace, addList, addField, generateTasks, updateSettings, resetAppearance, addPattern, removePattern, checkPattern, closeDay, addSound, restore }}>{children}</AtharContext.Provider>;
}
