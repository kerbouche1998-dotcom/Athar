import { createContext, ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useAthar } from '@/hooks/useAthar';
import { Task } from '@/services/model';
import { createFocusTimer, FocusTimerState, pauseFocusTimer, reconcileFocusTimer, resetFocusTimer, resumeFocusTimer, timerElapsed } from '@/services/focusTimer';
import { loadFocusTimer, saveFocusTimer } from '@/services/storage';
import { playSound } from '@/services/device';

interface FocusTimerValue {
  remaining: number;
  running: boolean;
  phase: FocusTimerState['phase'];
  status: FocusTimerState['status'];
  cycles: number;
  ready: boolean;
  error: string;
  taskId: string | null;
  linkedTask: Task | null;
  toggle: (taskId: string | null) => void;
  reset: () => void;
  changePhase: () => void;
}
export const FocusTimerContext = createContext<FocusTimerValue | undefined>(undefined);
export function FocusTimerProvider({ children }: { children: ReactNode }) {
  const { data, ready: dataReady } = useAthar();
  const settingsRef = useRef(data);
  settingsRef.current = data;
  const [state, setState] = useState(() => createFocusTimer(data.settings.pomodoro * 60000, Date.now(), data.settings.dayStart));
  const stateRef = useRef(state);
  const [clock, setClock] = useState(Date.now);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [foreground, setForeground] = useState(AppState.currentState === 'active' || AppState.currentState === null);
  const loaded = useRef(false);
  const alive = useRef(true);
  const writeQueue = useRef<Promise<void>>(Promise.resolve());
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const persist = useCallback((next: FocusTimerState): Promise<void> => {
    const writing = writeQueue.current.then(() => saveFocusTimer(next));
    writeQueue.current = writing.catch(() => {
      if (alive.current) setError('تعذّر حفظ مؤقت أثر محلياً. تحقق من مساحة التخزين قبل إغلاق التطبيق.');
    });
    return writing;
  }, []);
  const publish = useCallback((next: FocusTimerState, notify = false) => {
    const previous = stateRef.current;
    stateRef.current = next;
    setState(next);
    setClock(Date.now());
    if (previous === next) return;
    const saved = persist(next);
    void saved.then(() => {
      if (!notify || previous.status !== 'running' || next.status !== 'completed' || !alive.current) return;
      const current = settingsRef.current;
      const sound = current.sounds.find(entry => entry.id === current.settings.soundId);
      // Announce only a successfully saved completion; relaunch never replays stale alarms.
      void playSound(sound?.uri).catch(() => undefined);
    }).catch(() => undefined);
  }, [persist]);
  const tick = useCallback(() => {
    const now = Date.now();
    const next = reconcileFocusTimer(stateRef.current, now, settingsRef.current.settings.dayStart);
    if (next !== stateRef.current) publish(next, true);
    else setClock(now);
  }, [publish]);
  useEffect(() => {
    if (!dataReady || loaded.current) return;
    let cancelled = false;
    const initialize = async (): Promise<void> => {
      let saved: FocusTimerState | null = null;
      try { saved = await loadFocusTimer(); }
      catch { if (!cancelled) setError('تعذّرت قراءة جلسة التركيز المحفوظة. لم تتغير مهامك أو إعداداتك.'); }
      if (cancelled) return;
      const current = settingsRef.current;
      const now = Date.now();
      let next = saved ?? createFocusTimer(current.settings.pomodoro * 60000, now, current.settings.dayStart);
      if (next.taskId && !current.tasks.some(task => task.id === next.taskId && !task.done && !task.deletedAt)) {
        next = resetFocusTimer(next, current.settings.pomodoro * 60000, now, current.settings.dayStart, 'focus');
      }
      next = reconcileFocusTimer(next, now, current.settings.dayStart);
      stateRef.current = next;
      setState(next);
      setClock(now);
      loaded.current = true;
      setReady(true);
      // Save a reconciled completion without replaying a stale alarm on relaunch.
      if (saved && next !== saved) void persist(next).catch(() => undefined);
    };
    void initialize();
    return () => { cancelled = true; };
  }, [dataReady, persist]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', appState => {
      const active = appState === 'active';
      setForeground(active);
      if (!loaded.current) return;
      if (active) tick();
      else void persist(stateRef.current).catch(() => undefined); // Preserve absolute start/resume timestamps; no background JS needed.
    });
    return () => listener.remove();
  }, [persist, tick]);
  useEffect(() => {
    if (!ready || !foreground || state.status !== 'running') return;
    tick();
    const interval = setInterval(tick, 500);
    return () => clearInterval(interval);
  }, [foreground, ready, state.status, tick]);
  useEffect(() => {
    if (!ready) return;
    const current = stateRef.current;
    const linked = data.tasks.find(task => task.id === current.taskId);
    const selected = data.tasks.find(task => task.focused && !task.done && !task.deletedAt);
    const invalid = current.taskId !== null && (!linked || linked.done || linked.deletedAt !== null);
    const switched = current.taskId !== null && selected && selected.id !== current.taskId;
    const duration = (current.phase === 'focus' ? data.settings.pomodoro : data.settings.shortBreak) * 60000;
    if (invalid || switched) {
      publish(resetFocusTimer(current, data.settings.pomodoro * 60000, Date.now(), data.settings.dayStart, 'focus'));
    } else if (current.status === 'idle' && current.durationMs !== duration) {
      publish(resetFocusTimer(current, duration, Date.now(), data.settings.dayStart));
    }
  }, [data.tasks, data.settings.pomodoro, data.settings.shortBreak, data.settings.dayStart, publish, ready]);
  const toggle = useCallback((taskId: string | null) => {
    if (!loaded.current || !taskId) return;
    if (!settingsRef.current.tasks.some(task => task.id === taskId && !task.done && !task.deletedAt)) return;
    const current = stateRef.current;
    const now = Date.now();
    const dayStart = settingsRef.current.settings.dayStart;
    setError('');
    publish(current.status === 'running' ? pauseFocusTimer(current, now, dayStart) : resumeFocusTimer(current, taskId, now, dayStart), true);
  }, [publish]);
  const reset = useCallback(() => {
    if (!loaded.current) return;
    const current = stateRef.current;
    const settings = settingsRef.current.settings;
    setError('');
    publish(resetFocusTimer(current, (current.phase === 'focus' ? settings.pomodoro : settings.shortBreak) * 60000, Date.now(), settings.dayStart));
  }, [publish]);
  const changePhase = useCallback(() => {
    if (!loaded.current) return;
    const current = stateRef.current;
    const phase = current.phase === 'focus' ? 'break' : 'focus';
    const settings = settingsRef.current.settings;
    publish(resetFocusTimer(current, (phase === 'focus' ? settings.pomodoro : settings.shortBreak) * 60000, Date.now(), settings.dayStart, phase));
  }, [publish]);
  const linkedTask = useMemo(() => data.tasks.find(task => task.id === state.taskId && !task.done && !task.deletedAt) ?? null, [data.tasks, state.taskId]);
  const value = useMemo<FocusTimerValue>(() => ({
    remaining: Math.max(0, Math.ceil((state.durationMs - timerElapsed(state, clock)) / 1000)),
    running: state.status === 'running', phase: state.phase, status: state.status, cycles: state.cycles,
    ready, error, taskId: state.taskId, linkedTask, toggle, reset, changePhase,
  }), [state, clock, ready, error, linkedTask, toggle, reset, changePhase]);
  return <FocusTimerContext.Provider value={value}>{children}</FocusTimerContext.Provider>;
}
