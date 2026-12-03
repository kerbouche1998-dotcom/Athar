import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAthar } from './useAthar';
import { computeWeeklySummary } from '@/services/weeklySummary';
import { loadWeeklySummaryVisibility, saveWeeklySummaryVisibility } from '@/services/storage';

export function useWeeklySummary() {
  const { data, ready: dataReady } = useAthar();
  const [visible, setVisible] = useState(true);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const operation = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    void loadWeeklySummaryVisibility().then(value => { if (!cancelled) setVisible(value); }).catch(() => {
      if (!cancelled) setError('تعذّرت قراءة تفضيل الملخص الأسبوعي.');
    }).finally(() => { if (!cancelled) setReady(true); });
    return () => { cancelled = true; alive.current = false; };
  }, []);
  useEffect(() => {
    if (!visible) return;
    const listener = AppState.addEventListener('change', state => { if (state === 'active') setNow(Date.now()); });
    const interval = setInterval(() => { if (AppState.currentState === 'active' || AppState.currentState === null) setNow(Date.now()); }, 60000);
    return () => { listener.remove(); clearInterval(interval); };
  }, [visible]);
  const setVisibility = useCallback(async (next: boolean) => {
    if (!ready || operation.current) return;
    operation.current = true;
    setBusy(true);
    try {
      await saveWeeklySummaryVisibility(next);
      if (alive.current) { setVisible(next); setNow(Date.now()); setError(''); }
    } catch { if (alive.current) setError('تعذّر حفظ تفضيل الملخص الأسبوعي. حاول مرة أخرى.'); }
    finally { operation.current = false; if (alive.current) setBusy(false); }
  }, [ready]);
  const summary = useMemo(() => ready && dataReady && visible ? computeWeeklySummary(data.tasks, data.spaces, new Date(now), data.settings.dayStart) : null, [data.tasks, data.spaces, data.settings.dayStart, now, visible, ready, dataReady]);
  return { summary, visible, ready: ready && dataReady, busy, error, setVisibility };
}
