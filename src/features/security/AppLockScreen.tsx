import { useCallback, useEffect, useState } from 'react';
import { Check, Delete, Lock, RotateCcw } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { hapticsService } from '../../services/hapticsService';
import { useAppLockStore } from '../../store/useAppLockStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import {
  APP_LOCK_MAX_ATTEMPTS,
  APP_LOCK_MAX_LENGTH,
  APP_LOCK_MIN_LENGTH,
  getRemainingLockoutSeconds,
} from '../../utils/appLock';

const KEYPAD_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

export function AppLockScreen() {
  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  const attemptUnlock = useAppLockStore((s) => s.attemptUnlock);
  const lockoutUntilMs = useAppLockStore((s) => s.lockoutUntilMs);
  const failedAttempts = useAppLockStore((s) => s.failedAttempts);
  const resetCooldown = useAppLockStore((s) => s.resetCooldown);

  const [pin, setPin] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const cooldownSeconds = getRemainingLockoutSeconds(lockoutUntilMs, nowMs);

  useEffect(() => {
    if (!lockoutUntilMs) return;
    if (Date.now() >= lockoutUntilMs) {
      resetCooldown();
      return;
    }
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockoutUntilMs) {
        window.clearInterval(timer);
        setErrorMsg(null);
        resetCooldown();
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [lockoutUntilMs, resetCooldown]);

  const appendDigit = useCallback(
    (digit: string) => {
      if (verifying || cooldownSeconds > 0) return;
      setErrorMsg(null);
      setPin((prev) => {
        if (prev.length >= APP_LOCK_MAX_LENGTH) return prev;
        hapticsService.selection();
        return prev + digit;
      });
    },
    [verifying, cooldownSeconds]
  );

  const handleBackspace = useCallback(() => {
    if (verifying) return;
    setErrorMsg(null);
    setPin((prev) => prev.slice(0, -1));
  }, [verifying]);

  const handleClear = useCallback(() => {
    if (verifying) return;
    setErrorMsg(null);
    setPin('');
  }, [verifying]);

  const handleSubmit = useCallback(async () => {
    if (verifying || cooldownSeconds > 0) return;
    if (pin.length < APP_LOCK_MIN_LENGTH || pin.length > APP_LOCK_MAX_LENGTH) {
      setErrorMsg(t.appLock.invalidPinFormat);
      return;
    }

    setVerifying(true);
    try {
      const res = await attemptUnlock(pin);
      if (res.ok) {
        hapticsService.success();
        setPin('');
        setErrorMsg(null);
        return;
      }
      hapticsService.error();
      setPin('');
      setShakeTick((n) => n + 1);
      setNowMs(Date.now());
      if (res.lockedOut || (res.lockoutUntilMs && res.lockoutUntilMs > Date.now())) {
        const secs = getRemainingLockoutSeconds(res.lockoutUntilMs, Date.now());
        setErrorMsg(t.appLock.cooldownMessage.replace('{s}', String(secs)));
      } else {
        const remaining = Math.max(1, APP_LOCK_MAX_ATTEMPTS - res.failedAttempts);
        setErrorMsg(t.appLock.wrongPinRemaining.replace('{n}', String(remaining)));
      }
    } finally {
      setVerifying(false);
    }
  }, [verifying, cooldownSeconds, pin, attemptUnlock, t.appLock]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        appendDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        void handleSubmit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendDigit, handleBackspace, handleSubmit, handleClear]);

  const activeError =
    cooldownSeconds > 0
      ? t.appLock.cooldownMessage.replace('{s}', String(cooldownSeconds))
      : errorMsg;

  return (
    <div
      className="fixed inset-0 z-[100] bg-canvas text-primary flex flex-col items-center justify-between px-5 pt-safe-pad pb-safe-pad overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={t.appLock.unlockTitle}
    >
      <div className="w-full max-w-xs flex-1 flex flex-col items-center justify-center gap-6 py-4">
        <div className="text-center space-y-2.5">
          <div className="w-14 h-14 mx-auto rounded-2xl accent-soft-bg flex items-center justify-center">
            <Lock className="w-7 h-7 accent-text" />
          </div>
          <h1 className="text-xl font-bold text-primary">{t.appLock.unlockTitle}</h1>
          <p className="text-sm text-secondary">{t.appLock.unlockSubtitle}</p>
        </div>

        {/* Fixed 6-slot indicator so PIN length (4/5/6) is never revealed */}
        <div
          key={shakeTick}
          className="flex items-center justify-center gap-3 py-1"
          aria-live="polite"
          aria-label={`${pin.length} / ${APP_LOCK_MAX_LENGTH}`}
        >
          {Array.from({ length: APP_LOCK_MAX_LENGTH }).map((_, idx) => {
            const filled = idx < pin.length;
            return (
              <span
                key={idx}
                className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                  filled
                    ? 'bg-[var(--accent)] border-[var(--accent)] scale-110'
                    : 'bg-transparent border-slate-300 dark:border-slate-600'
                }`}
              />
            );
          })}
        </div>

        <div className="min-h-[40px] flex items-center justify-center text-center px-2">
          {activeError ? (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 leading-relaxed tabular-nums">
              {activeError}
            </p>
          ) : failedAttempts > 0 ? (
            <p className="text-xs text-muted tabular-nums">
              {t.appLock.wrongPinRemaining.replace(
                '{n}',
                String(Math.max(1, APP_LOCK_MAX_ATTEMPTS - failedAttempts))
              )}
            </p>
          ) : null}
        </div>

        {/* Numeric Keypad (always LTR digit ordering) */}
        <div
          dir="ltr"
          className="grid grid-cols-3 gap-3 w-full max-w-[280px]"
          aria-label="PIN keypad"
        >
          {KEYPAD_DIGITS.map((digit) => (
            <button
              key={digit}
              type="button"
              disabled={verifying || cooldownSeconds > 0}
              onClick={() => appendDigit(digit)}
              className="h-16 rounded-2xl bg-surface border border-subtle text-2xl font-bold text-primary tabular-nums flex items-center justify-center active:scale-95 hover:bg-elevated transition-all disabled:opacity-40"
            >
              {digit}
            </button>
          ))}

          <button
            type="button"
            disabled={verifying || pin.length === 0}
            onClick={handleClear}
            aria-label={t.appLock.clearPin}
            className="h-16 rounded-2xl bg-elevated border border-subtle text-secondary flex items-center justify-center active:scale-95 hover:text-primary transition-all disabled:opacity-40"
          >
            <RotateCcw className="w-5 h-5" />
          </button>

          <button
            type="button"
            disabled={verifying || cooldownSeconds > 0}
            onClick={() => appendDigit('0')}
            className="h-16 rounded-2xl bg-surface border border-subtle text-2xl font-bold text-primary tabular-nums flex items-center justify-center active:scale-95 hover:bg-elevated transition-all disabled:opacity-40"
          >
            0
          </button>

          <button
            type="button"
            disabled={verifying || pin.length === 0}
            onClick={handleBackspace}
            aria-label="Backspace"
            className="h-16 rounded-2xl bg-elevated border border-subtle text-secondary flex items-center justify-center active:scale-95 hover:text-primary transition-all disabled:opacity-40"
          >
            <Delete className="w-5 h-5" />
          </button>
        </div>

        <button
          type="button"
          disabled={
            verifying ||
            cooldownSeconds > 0 ||
            pin.length < APP_LOCK_MIN_LENGTH ||
            pin.length > APP_LOCK_MAX_LENGTH
          }
          onClick={() => void handleSubmit()}
          className="w-full max-w-[280px] min-h-[48px] rounded-2xl accent-bg text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-45 transition-opacity"
        >
          <Check className="w-4 h-4" />
          <span>{t.appLock.unlockBtn}</span>
        </button>
      </div>

      <p className="text-[11px] text-muted text-center max-w-xs leading-relaxed pb-2">
        {t.appLock.forgotPinHint}
      </p>
    </div>
  );
}
