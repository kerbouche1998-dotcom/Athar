import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Minimize2,
  Pause,
  Play,
  Square,
  Timer,
  X,
} from 'lucide-react';
import { getT } from '../../i18n/translations';
import { keepAwakeService } from '../../services/keepAwakeService';
import { useFocusStore } from '../../store/useFocusStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { FocusPhase } from '../../types';
import { computeRemainingSeconds, formatTimerMMSS } from '../../utils/focus';
import { pushOverlayClose } from '../../utils/overlayStack';

export function FocusModeView() {
  const focus = useFocusStore();
  const tasks = useTaskStore((s) => s.tasks);
  const language = useSettingsStore((s) => s.language);
  const pomodoro = useSettingsStore((s) => s.pomodoro);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!focus.isOpen) return;
    return pushOverlayClose('focus-mode-overlay', () => {
      useFocusStore.getState().closeOverlay();
    });
  }, [focus.isOpen]);

  // Sync timer display from Date.now() without accumulating interval drift
  useEffect(() => {
    if (focus.status !== 'running') return;
    setNowMs(Date.now());
    focus.syncWithClock();

    const interval = window.setInterval(() => {
      setNowMs(Date.now());
      focus.syncWithClock();
    }, 250);

    const onVis = () => {
      setNowMs(Date.now());
      focus.syncWithClock();
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [focus.status, focus.endAtMs, focus.syncWithClock]);

  // Keep screen awake via Capacitor KeepAwake (native) or Wake Lock API (web)
  useEffect(() => {
    let active = true;

    const releaseLock = async () => {
      await keepAwakeService.release();
      if (active) focus.setWakeLockActive(false);
    };

    const acquireLock = async () => {
      if (focus.status !== 'running') {
        await releaseLock();
        return;
      }
      const ok = await keepAwakeService.acquire();
      if (!active) {
        if (ok) await keepAwakeService.release();
        return;
      }
      focus.setWakeLockActive(ok);
    };

    void acquireLock();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && focus.status === 'running') {
        void acquireLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', handleVisibility);
      void releaseLock();
    };
  }, [focus.status]);

  const activeTasks = useMemo(
    () => tasks.filter((tk) => tk.status === 'active').slice(0, 60),
    [tasks]
  );

  if (!flags.focusMode) return null;

  const remainingSeconds = computeRemainingSeconds(focus, nowMs);
  const totalSeconds = Math.max(1, focus.plannedSeconds);
  const progress = Math.min(1, Math.max(0, 1 - remainingSeconds / totalSeconds));
  const formattedTime = formatTimerMMSS(remainingSeconds);

  const ringSize = 248;
  const strokeWidth = 10;
  const radius = (ringSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  const phaseAccent =
    focus.phase === 'focus'
      ? 'var(--accent)'
      : focus.phase === 'short_break'
        ? '#059669'
        : '#2563eb';

  const cycleTotal = Math.max(1, pomodoro.sessionsBeforeLongBreak || 4);
  const currentCycleNumber = Math.min(cycleTotal, focus.completedFocusInCycle + 1);

  // Floating mini timer bar when running/paused and minimized
  if (!focus.isOpen) {
    if (focus.status === 'idle') return null;
    return (
      <div className="fixed bottom-safe-mini md:bottom-[calc(1.25rem+var(--safe-bottom))] inset-x-4 md:inset-x-auto md:end-6 z-40 flex justify-center md:justify-end pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl bg-surface/95 backdrop-blur-md border border-subtle shadow-lg">
          <button
            type="button"
            onClick={() => focus.openFocus()}
            className="flex items-center gap-2.5 min-h-[40px] text-start"
          >
            <Timer className="w-4 h-4 shrink-0" style={{ color: phaseAccent }} />
            <span className="font-mono text-sm font-bold tabular-nums text-primary">
              {formattedTime}
            </span>
            <span className="text-xs text-muted truncate max-w-[140px]">
              {focus.taskTitle || t.focus.standaloneTask}
            </span>
          </button>
          <button
            type="button"
            onClick={() => (focus.status === 'running' ? focus.pause() : focus.resume())}
            aria-label={focus.status === 'running' ? t.focus.pause : t.focus.resume}
            className="min-w-[40px] min-h-[40px] rounded-xl accent-soft-bg flex items-center justify-center"
          >
            {focus.status === 'running' ? (
              <Pause className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.focus.title}
      className="fixed inset-0 z-50 bg-canvas text-primary flex flex-col justify-between px-4 sm:px-8 pt-safe-pad pb-safe-pad overflow-y-auto"
    >
      {/* Top Bar */}
      <div className="max-w-xl w-full mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Timer className="w-5 h-5 accent-text" />
          <h2 className="text-base font-bold text-primary">{t.focus.title}</h2>
        </div>
        <button
          type="button"
          onClick={focus.closeOverlay}
          aria-label={focus.status === 'idle' ? t.actions.cancel : t.focus.minimize}
          className="min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-subtle flex items-center justify-center text-secondary hover:text-primary"
        >
          {focus.status === 'idle' ? (
            <X className="w-5 h-5" />
          ) : (
            <Minimize2 className="w-5 h-5" />
          )}
        </button>
      </div>

      {/* Main Centered Timer Workspace */}
      <div className="max-w-xl w-full mx-auto flex-1 flex flex-col items-center justify-center gap-6 py-6">
        {/* Phase Selector */}
        <div className="flex items-center gap-1 p-1 rounded-2xl bg-surface border border-subtle">
          {(
            [
              { id: 'focus', label: t.focus.phaseFocus },
              { id: 'short_break', label: t.focus.phaseShortBreak },
              { id: 'long_break', label: t.focus.phaseLongBreak },
            ] as Array<{ id: FocusPhase; label: string }>
          ).map((item) => {
            const active = focus.phase === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => focus.switchPhase(item.id)}
                className={`min-h-[40px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                  active ? 'accent-bg' : 'text-secondary hover:text-primary'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Completion Feedback Banner */}
        {focus.lastCompletedNotice && (
          <div className="w-full max-w-sm px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2 text-emerald-700 dark:text-emerald-300">
            <div className="flex items-center gap-2 text-xs font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                {focus.lastCompletedNotice === 'focus'
                  ? t.focus.focusDoneTitle
                  : t.focus.breakDoneTitle}
              </span>
            </div>
            <button
              type="button"
              onClick={focus.clearCompletedNotice}
              aria-label={t.actions.cancel}
              className="min-w-[32px] min-h-[32px] flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Circular Timer Ring */}
        <div
          className="relative flex items-center justify-center"
          style={{ width: ringSize, height: ringSize }}
          data-testid="focus-timer-ring"
        >
          <svg width={ringSize} height={ringSize} className="-rotate-90">
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="transparent"
              stroke="var(--border-subtle)"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              fill="transparent"
              stroke={phaseAccent}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              style={{ transition: 'stroke-dashoffset 0.25s linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <span
              data-testid="focus-timer-display"
              className="font-mono text-5xl font-bold tracking-tight tabular-nums text-primary"
            >
              {formattedTime}
            </span>
            <span className="text-xs font-medium text-muted mt-2 tabular-nums">
              {t.focus.sessionProgress
                .replace('{current}', String(currentCycleNumber))
                .replace('{total}', String(cycleTotal))}
            </span>
          </div>
        </div>

        {/* Linked Task Display & Selector */}
        <div className="w-full max-w-sm space-y-2 text-center">
          <p className="text-base font-bold text-primary truncate">
            {focus.taskTitle || t.focus.standaloneTask}
          </p>

          {focus.status === 'idle' && activeTasks.length > 0 && (
            <select
              value={focus.taskId || ''}
              aria-label={t.focus.linkTask}
              onChange={(e) => {
                const chosen = activeTasks.find((tk) => tk.id === e.target.value) ?? null;
                focus.linkTask(chosen);
              }}
              className="w-full min-h-[44px] px-3 rounded-xl bg-surface border border-subtle text-xs text-primary"
            >
              <option value="">{t.focus.standaloneTask}</option>
              {activeTasks.map((tk) => (
                <option key={tk.id} value={tk.id}>
                  {tk.title}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 w-full max-w-sm">
          {focus.status === 'idle' ? (
            <button
              type="button"
              onClick={() => focus.start()}
              className="flex-1 min-h-[52px] px-6 rounded-2xl accent-bg text-base font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform"
            >
              <Play className="w-5 h-5" />
              <span>{t.focus.start}</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => (focus.status === 'running' ? focus.pause() : focus.resume())}
                className="flex-1 min-h-[52px] px-5 rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                {focus.status === 'running' ? (
                  <>
                    <Pause className="w-5 h-5" />
                    <span>{t.focus.pause}</span>
                  </>
                ) : (
                  <>
                    <Play className="w-5 h-5" />
                    <span>{t.focus.resume}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => focus.stop()}
                className="min-h-[52px] px-5 rounded-2xl bg-surface border border-subtle text-rose-600 dark:text-rose-400 text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>{t.focus.stop}</span>
              </button>
            </>
          )}
        </div>

        {/* Cycle Dots */}
        <div className="flex items-center gap-2" aria-hidden="true">
          {Array.from({ length: cycleTotal }).map((_, idx) => (
            <span
              key={idx}
              className={`w-2.5 h-2.5 rounded-full transition-colors ${
                idx < focus.completedFocusInCycle
                  ? 'bg-emerald-500'
                  : idx === focus.completedFocusInCycle && focus.phase === 'focus'
                    ? 'bg-[var(--accent)]'
                    : 'bg-elevated border border-subtle'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Footer Info (only shown when wake lock is genuinely active) */}
      <div className="max-w-xl w-full mx-auto text-center min-h-[24px]">
        {focus.wakeLockActive && (
          <p className="text-xs text-muted">{t.focus.wakeLockActive}</p>
        )}
      </div>
    </div>
  );
}
