import { useEffect, useState } from 'react';
import { Check, Delete, KeyRound, Lock, ShieldAlert } from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getT } from '../../i18n/translations';
import { hapticsService } from '../../services/hapticsService';
import { useAppLockStore } from '../../store/useAppLockStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { AppLockDelayMinutes } from '../../types';
import {
  APP_LOCK_MAX_ATTEMPTS,
  APP_LOCK_MAX_LENGTH,
  APP_LOCK_MIN_LENGTH,
  APP_LOCK_PBKDF2_ITERATIONS,
  generatePinSalt,
  getRemainingLockoutSeconds,
  hashPinWithPbkdf2,
  isValidPinFormat,
} from '../../utils/appLock';

type PinModalMode = null | 'setup' | 'confirm' | 'verify-disable' | 'verify-change';

const DELAY_OPTIONS: AppLockDelayMinutes[] = [0, 1, 5, 15];

export function AppLockSettingsSection() {
  const language = useSettingsStore((s) => s.language);
  const appLock = useSettingsStore((s) => s.appLock);
  const setAppLockSettings = useSettingsStore((s) => s.setAppLockSettings);
  const t = getT(language);

  const lockNow = useAppLockStore((s) => s.lockNow);
  const attemptUnlock = useAppLockStore((s) => s.attemptUnlock);
  const lockoutUntilMs = useAppLockStore((s) => s.lockoutUntilMs);
  const resetCooldown = useAppLockStore((s) => s.resetCooldown);

  const [modalMode, setModalMode] = useState<PinModalMode>(null);
  const [pinInput, setPinInput] = useState('');
  const [firstPin, setFirstPin] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const isEnabled = Boolean(appLock.enabled && appLock.pinHash && appLock.pinSalt);
  const isVerifyStep = modalMode === 'verify-disable' || modalMode === 'verify-change';
  const cooldownSeconds = isVerifyStep
    ? getRemainingLockoutSeconds(lockoutUntilMs, nowMs)
    : 0;

  useEffect(() => {
    if (!modalMode || !isVerifyStep || !lockoutUntilMs) return;
    if (Date.now() >= lockoutUntilMs) {
      resetCooldown();
      return;
    }
    const timer = window.setInterval(() => {
      const current = Date.now();
      setNowMs(current);
      if (current >= lockoutUntilMs) {
        window.clearInterval(timer);
        setModalError(null);
        resetCooldown();
      }
    }, 500);
    return () => window.clearInterval(timer);
  }, [modalMode, isVerifyStep, lockoutUntilMs, resetCooldown]);

  const closeModal = () => {
    setModalMode(null);
    setPinInput('');
    setFirstPin('');
    setModalError(null);
    setBusy(false);
  };

  const openSetup = () => {
    setStatusMessage(null);
    setPinInput('');
    setFirstPin('');
    setModalError(null);
    setModalMode('setup');
  };

  const openDisable = () => {
    setStatusMessage(null);
    setPinInput('');
    setModalError(null);
    setNowMs(Date.now());
    setModalMode('verify-disable');
  };

  const openChange = () => {
    setStatusMessage(null);
    setPinInput('');
    setModalError(null);
    setNowMs(Date.now());
    setModalMode('verify-change');
  };

  const appendDigit = (digit: string) => {
    if (busy || cooldownSeconds > 0) return;
    setModalError(null);
    setPinInput((prev) => {
      if (prev.length >= APP_LOCK_MAX_LENGTH) return prev;
      hapticsService.selection();
      return prev + digit;
    });
  };

  const handleModalSubmit = async () => {
    if (busy || cooldownSeconds > 0) return;
    if (!isValidPinFormat(pinInput)) {
      setModalError(t.appLock.invalidPinFormat);
      return;
    }

    if (modalMode === 'setup') {
      setFirstPin(pinInput);
      setPinInput('');
      setModalError(null);
      setModalMode('confirm');
      return;
    }

    if (modalMode === 'confirm') {
      if (pinInput !== firstPin) {
        hapticsService.error();
        setModalError(t.appLock.pinMismatch);
        setPinInput('');
        setFirstPin('');
        setModalMode('setup');
        return;
      }
      setBusy(true);
      try {
        const salt = generatePinSalt();
        const hash = await hashPinWithPbkdf2(pinInput, salt, APP_LOCK_PBKDF2_ITERATIONS);
        setAppLockSettings({
          enabled: true,
          pinHash: hash,
          pinSalt: salt,
          iterations: APP_LOCK_PBKDF2_ITERATIONS,
        });
        resetCooldown();
        hapticsService.success();
        setStatusMessage(t.appLock.setSuccess);
        closeModal();
      } catch {
        setModalError(t.appLock.invalidPinFormat);
        setBusy(false);
      }
      return;
    }

    if (modalMode === 'verify-disable' || modalMode === 'verify-change') {
      setBusy(true);
      try {
        const res = await attemptUnlock(pinInput);
        if (!res.ok) {
          hapticsService.error();
          setPinInput('');
          setNowMs(Date.now());
          if (res.lockedOut || (res.lockoutUntilMs && res.lockoutUntilMs > Date.now())) {
            const secs = getRemainingLockoutSeconds(res.lockoutUntilMs, Date.now());
            setModalError(t.appLock.cooldownMessage.replace('{s}', String(secs)));
          } else {
            const remaining = Math.max(1, APP_LOCK_MAX_ATTEMPTS - res.failedAttempts);
            setModalError(t.appLock.wrongPinRemaining.replace('{n}', String(remaining)));
          }
          setBusy(false);
          return;
        }

        if (modalMode === 'verify-disable') {
          setAppLockSettings({
            enabled: false,
            pinHash: null,
            pinSalt: null,
            iterations: APP_LOCK_PBKDF2_ITERATIONS,
          });
          hapticsService.light();
          setStatusMessage(t.appLock.disabledSuccess);
          closeModal();
        } else {
          setPinInput('');
          setFirstPin('');
          setModalError(null);
          setBusy(false);
          setModalMode('setup');
        }
      } catch {
        setBusy(false);
      }
    }
  };

  const getDelayLabel = (mins: AppLockDelayMinutes) => {
    if (mins === 0) return t.appLock.delay0;
    if (mins === 1) return t.appLock.delay1;
    if (mins === 5) return t.appLock.delay5;
    return t.appLock.delay15;
  };

  const modalTitle =
    modalMode === 'setup'
      ? t.appLock.setPin
      : modalMode === 'confirm'
        ? t.appLock.confirmPin
        : modalMode === 'verify-disable'
          ? t.appLock.enterCurrentPin
          : t.appLock.verifyCurrentTitle;

  const activeModalError =
    cooldownSeconds > 0
      ? t.appLock.cooldownMessage.replace('{s}', String(cooldownSeconds))
      : modalError;

  return (
    <section
      id="app-lock-settings"
      className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Lock className="w-4 h-4 accent-text shrink-0" />
          <div className="min-w-0">
            <h2 className="text-base font-bold text-primary">{t.appLock.title}</h2>
            <p className="text-xs text-muted">{t.appLock.subtitle}</p>
          </div>
        </div>
        <span
          className={`text-xs font-bold px-2.5 py-1 rounded-full shrink-0 ${
            isEnabled
              ? 'accent-soft-bg'
              : 'bg-elevated border border-subtle text-muted'
          }`}
        >
          {isEnabled ? t.appLock.enabledBadge : t.appLock.disabledBadge}
        </span>
      </div>

      {/* Honest security disclosure */}
      <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
        <div className="space-y-1 text-xs leading-relaxed">
          <p className="font-bold">{t.appLock.privacyNoticeTitle}</p>
          <p>{t.appLock.privacyNoticeBody}</p>
          <p className="opacity-90">{t.appLock.forgotPinHint}</p>
        </div>
      </div>

      {statusMessage && (
        <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
          {statusMessage}
        </p>
      )}

      {!isEnabled ? (
        <button
          type="button"
          onClick={openSetup}
          className="w-full min-h-[46px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center justify-center gap-2"
        >
          <KeyRound className="w-4 h-4" />
          <span>{t.appLock.enable}</span>
        </button>
      ) : (
        <div className="space-y-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-muted block">
              {t.appLock.delayLabel}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DELAY_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setAppLockSettings({ lockDelayMinutes: mins })}
                  className={`min-h-[42px] px-3 rounded-xl text-xs font-semibold border transition-colors ${
                    appLock.lockDelayMinutes === mins
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  {getDelayLabel(mins)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={lockNow}
              className="flex-1 min-w-[120px] min-h-[44px] px-4 rounded-xl accent-bg text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{t.appLock.lockNowBtn}</span>
            </button>
            <button
              type="button"
              onClick={openChange}
              className="flex-1 min-w-[120px] min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-xs font-bold text-primary"
            >
              {t.appLock.changePin}
            </button>
            <button
              type="button"
              onClick={openDisable}
              className="flex-1 min-w-[120px] min-h-[44px] px-4 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-bold text-rose-600 dark:text-rose-400"
            >
              {t.appLock.disable}
            </button>
          </div>
        </div>
      )}

      <BottomSheet
        open={modalMode !== null}
        onClose={closeModal}
        title={modalTitle}
        maxWidthClass="md:max-w-sm"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-center gap-3 py-2">
            {Array.from({ length: APP_LOCK_MAX_LENGTH }).map((_, idx) => {
              const filled = idx < pinInput.length;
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

          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={APP_LOCK_MAX_LENGTH}
            value={pinInput}
            disabled={busy || cooldownSeconds > 0}
            onChange={(e) => {
              const clean = e.target.value.replace(/\D/g, '').slice(0, APP_LOCK_MAX_LENGTH);
              setModalError(null);
              setPinInput(clean);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleModalSubmit();
              }
            }}
            placeholder={t.appLock.enterPinPlaceholder}
            className="w-full min-h-[46px] px-4 rounded-xl bg-elevated border border-subtle text-center text-base font-bold tracking-widest text-primary tabular-nums"
          />

          {activeModalError && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400 text-center tabular-nums">
              {activeModalError}
            </p>
          )}

          <div dir="ltr" className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                disabled={busy || cooldownSeconds > 0}
                onClick={() => appendDigit(digit)}
                className="h-12 rounded-xl bg-elevated border border-subtle text-lg font-bold text-primary tabular-nums active:scale-95 transition-transform disabled:opacity-40"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              disabled={busy || pinInput.length === 0}
              onClick={() => {
                setModalError(null);
                setPinInput('');
              }}
              className="h-12 rounded-xl bg-elevated border border-subtle text-xs font-bold text-secondary disabled:opacity-40"
            >
              {t.appLock.clearPin}
            </button>
            <button
              type="button"
              disabled={busy || cooldownSeconds > 0}
              onClick={() => appendDigit('0')}
              className="h-12 rounded-xl bg-elevated border border-subtle text-lg font-bold text-primary tabular-nums active:scale-95 transition-transform disabled:opacity-40"
            >
              0
            </button>
            <button
              type="button"
              disabled={busy || pinInput.length === 0}
              onClick={() => {
                setModalError(null);
                setPinInput((p) => p.slice(0, -1));
              }}
              aria-label="Backspace"
              className="h-12 rounded-xl bg-elevated border border-subtle text-secondary flex items-center justify-center disabled:opacity-40"
            >
              <Delete className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            disabled={
              busy ||
              cooldownSeconds > 0 ||
              pinInput.length < APP_LOCK_MIN_LENGTH ||
              pinInput.length > APP_LOCK_MAX_LENGTH
            }
            onClick={() => void handleModalSubmit()}
            className="w-full min-h-[46px] rounded-xl accent-bg text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-45"
          >
            <Check className="w-4 h-4" />
            <span>{modalMode === 'setup' ? t.actions.next : t.actions.confirm}</span>
          </button>
        </div>
      </BottomSheet>
    </section>
  );
}
