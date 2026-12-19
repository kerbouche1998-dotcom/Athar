import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Award,
  Bell,
  BellRing,
  BookOpen,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Palette,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  ShieldCheck,
  Timer,
  Trash2,
  Type,
  Upload,
  Vibrate,
  X,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { importDatabasePayload } from '../../db/database';
import { createLocalSnapshot } from '../../db/snapshotsDb';
import { getT } from '../../i18n/translations';
import { exportAtharBackupFile } from '../../services/backupExportService';
import { notificationService } from '../../services/notificationService';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { ACCENT_PRESETS, useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type {
  AtharExportPayload,
  DayStartTime,
  FeatureFlags,
  FontSizeOption,
  ListDensity,
  ThemeMode,
  TodayWidgetSize,
} from '../../types';
import { computeBackupSafetyStatus } from '../../utils/backupSafety';
import { TRASH_RETENTION_OPTIONS } from '../../utils/trash';
import { CustomFieldsManager } from '../customization/CustomFieldsManager';
import { GesturesDefaultsSection } from '../customization/GesturesDefaultsSection';
import { LabelsManager } from '../customization/LabelsManager';
import { PrayerSettingsSection } from '../prayers/PrayerSettingsSection';
import { AppLockSettingsSection } from '../security/AppLockSettingsSection';
import { DiagnosticsSection } from './DiagnosticsSection';
import { SnapshotsSection } from './SnapshotsSection';

export function SettingsView() {
  const settings = useSettingsStore();
  const tasks = useTaskStore((s) => s.tasks);
  const routines = useTaskStore((s) => s.routines);
  const savedFilters = useTaskStore((s) => s.savedFilters);
  const trashCount = useTaskStore((s) => s.trash.length);
  const removeSampleData = useTaskStore((s) => s.removeSampleData);
  const loadSampleData = useTaskStore((s) => s.loadSampleData);
  const eraseAllData = useTaskStore((s) => s.eraseAllData);
  const hydrate = useTaskStore((s) => s.hydrate);

  const t = getT(settings.language);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    if (searchParams.get('focus') === 'prayer') {
      const el = document.getElementById('prayer-settings');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [deleteStep, setDeleteStep] = useState<0 | 1 | 2>(0);
  const permissionStatus = useNativeUiStore((s) => s.permissionStatus);
  const exactAlarmStatus = useNativeUiStore((s) => s.exactAlarmStatus);

  useEffect(() => {
    void notificationService.refreshPermissionStatuses();
  }, []);

  const normQuery = searchQuery.trim().toLowerCase();
  const matches = (...terms: string[]) => {
    if (!normQuery) return true;
    return terms.some((term) => term.toLowerCase().includes(normQuery));
  };

  const hasSampleData =
    tasks.some((tk) => tk.isSample) || routines.some((r) => r.isSample);

  const handleExport = async () => {
    try {
      await exportAtharBackupFile();
    } catch {
      // Ignore user share cancellation
    }
  };

  const backupStatus = settings.featureFlags.backupSafety
    ? computeBackupSafetyStatus(settings.backupSafety)
    : null;

  const formattedLastBackupDate = settings.backupSafety.lastBackupAt
    ? new Intl.DateTimeFormat(settings.language === 'ar' ? 'ar-EG' : 'en-US', {
        dateStyle: 'medium',
      }).format(new Date(settings.backupSafety.lastBackupAt))
    : null;

  const backupAgeLabel =
    backupStatus === null
      ? ''
      : backupStatus.daysSinceBackup === null
        ? t.backup.lastBackupNever
        : `${
            backupStatus.daysSinceBackup === 0
              ? t.backup.lastBackupToday
              : backupStatus.daysSinceBackup === 1
                ? t.backup.lastBackupYesterday
                : t.backup.lastBackupDays.replace('{n}', String(backupStatus.daysSinceBackup))
          }${formattedLastBackupDate ? ` (${t.backup.lastBackupDatePrefix} ${formattedLastBackupDate})` : ''}`;

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AtharExportPayload;
      try {
        await createLocalSnapshot('pre_import', file.name);
      } catch {
        // Proceed even if pre-import snapshot cannot be written
      }
      await importDatabasePayload(parsed);
      if (parsed.settings) {
        settings.replaceSettings(parsed.settings);
      }
      await hydrate();
      setStatusMessage(t.settings.importSuccess);
    } catch {
      setStatusMessage(t.settings.importError);
    }
    e.target.value = '';
  };

  const handleTestNotification = async () => {
    const ok = await notificationService.sendTestNotification(settings.language);
    await notificationService.refreshPermissionStatuses();
    if (!ok) {
      setStatusMessage(t.reminders.permissionDenied);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 accent-text" />
          <span>{t.nav.settings}</span>
        </h1>

        <div className="relative">
          <Search className="w-4 h-4 text-muted absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            role="searchbox"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.settings.searchPlaceholder}
            aria-label={t.settings.searchPlaceholder}
            className="w-full min-h-[46px] ps-10 pe-10 rounded-2xl bg-surface border border-subtle text-sm text-primary focus:outline-none focus:border-[var(--accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t.actions.clearSelection}
              className="absolute end-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-muted hover:text-primary"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Quick Help & Trash Links */}
      {matches('trash', 'سلة', 'محذوفات', 'guide', 'دليل', 'مساعدة', 'help', t.settings.trashLink, t.settings.guideLink) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Link
            to="/trash"
            className="p-4 rounded-2xl bg-surface border border-subtle hover:border-[var(--accent)] flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4 accent-text" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-primary flex items-center gap-2">
                  <span>{t.settings.trashLink}</span>
                  {trashCount > 0 && (
                    <span className="text-[11px] font-bold px-1.5 py-0.5 rounded-full bg-elevated text-secondary tabular-nums">
                      {trashCount}
                    </span>
                  )}
                </p>
                <p className="text-xs text-muted truncate">{t.settings.trashLinkHint}</p>
              </div>
            </div>
            {settings.language === 'ar' ? (
              <ChevronLeft className="w-4 h-4 text-muted shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-muted shrink-0" />
            )}
          </Link>

          <Link
            to="/guide"
            className="p-4 rounded-2xl bg-surface border border-subtle hover:border-[var(--accent)] flex items-center justify-between gap-3 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4 accent-text" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold text-primary">{t.settings.guideLink}</p>
                <p className="text-xs text-muted truncate">{t.settings.guideLinkHint}</p>
              </div>
            </div>
            {settings.language === 'ar' ? (
              <ChevronLeft className="w-4 h-4 text-muted shrink-0" />
            ) : (
              <ChevronRight className="w-4 h-4 text-muted shrink-0" />
            )}
          </Link>
        </div>
      )}

      {statusMessage && (
        <div className="p-3.5 rounded-2xl accent-soft-bg text-sm font-semibold flex items-center justify-between">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            aria-label={t.actions.cancel}
            className="min-w-[36px] min-h-[36px] text-xs font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* 1. Appearance & Language */}
      {matches('appearance', 'theme', 'dark', 'amoled', 'light', 'color', 'font', 'density', 'language', 'arabic', 'english', 'مظهر', 'سمة', 'داكن', 'فاتح', 'لون', 'خط', 'لغة', 'عربية', t.settings.appearance) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-5">
        <h2 className="text-base font-bold text-primary flex items-center gap-2">
          <Palette className="w-4 h-4 accent-text" />
          <span>{t.settings.appearance}</span>
        </h2>

        {/* Language */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-muted block">{t.settings.language}</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => settings.setLanguage('ar')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold border ${
                settings.language === 'ar'
                  ? 'accent-bg border-transparent'
                  : 'bg-elevated border-subtle text-primary'
              }`}
            >
              العربية (RTL)
            </button>
            <button
              type="button"
              onClick={() => settings.setLanguage('en')}
              className={`min-h-[44px] rounded-xl text-sm font-semibold border ${
                settings.language === 'en'
                  ? 'accent-bg border-transparent'
                  : 'bg-elevated border-subtle text-primary'
              }`}
            >
              English (LTR)
            </button>
          </div>
        </div>

        {/* Theme */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-muted block">{t.settings.theme}</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(
              [
                { id: 'light', label: t.settings.themeLight },
                { id: 'dark', label: t.settings.themeDark },
                { id: 'amoled', label: t.settings.themeAmoled },
                { id: 'auto', label: t.settings.themeAuto },
              ] as Array<{ id: ThemeMode; label: string }>
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => settings.setTheme(item.id)}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-semibold border ${
                  settings.theme === item.id
                    ? 'accent-soft-bg border-[var(--accent)]'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Accent Color */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-muted block">
            {t.settings.accentColor}
          </span>
          <div className="flex flex-wrap items-center gap-2.5">
            {ACCENT_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => settings.setAccentColor(preset.value)}
                aria-label={preset.name}
                className={`w-10 h-10 rounded-full border-2 transition-transform ${
                  settings.accentColor === preset.value
                    ? 'scale-110 border-primary'
                    : 'border-transparent'
                }`}
                style={{ backgroundColor: preset.value }}
              />
            ))}
            <label className="min-h-[40px] px-2.5 rounded-xl bg-elevated border border-subtle flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="color"
                value={settings.accentColor}
                onChange={(e) => settings.setAccentColor(e.target.value)}
                aria-label="Custom accent color"
                className="w-6 h-6 rounded border-0 bg-transparent cursor-pointer"
              />
              <span className="font-mono text-[11px]">{settings.accentColor}</span>
            </label>
          </div>
        </div>

        {/* Font Size & Density */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <span className="text-xs font-semibold text-muted block">
              {t.settings.fontSize}
            </span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'sm', label: t.settings.fontSm },
                  { id: 'md', label: t.settings.fontMd },
                  { id: 'lg', label: t.settings.fontLg },
                ] as Array<{ id: FontSizeOption; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => settings.setFontSize(opt.id)}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                    settings.fontSize === opt.id
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-muted block">{t.settings.density}</span>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'compact', label: t.settings.densityCompact },
                  { id: 'comfortable', label: t.settings.densityComfortable },
                  { id: 'spacious', label: t.settings.densitySpacious },
                ] as Array<{ id: ListDensity; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => settings.setDensity(opt.id)}
                  className={`min-h-[42px] rounded-xl text-xs font-semibold border ${
                    settings.density === opt.id
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 1B. Accessibility & Comfort */}
      {matches('accessibility', 'font', 'scale', 'contrast', 'motion', 'touch', 'وصول', 'تباين', 'حركة', 'لمس', 'خط', t.accessibility.title) && (
        <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4">
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <Type className="w-4 h-4 accent-text" />
            <span>{t.accessibility.title}</span>
          </h2>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-primary">{t.accessibility.fontScale}</p>
                <p className="text-xs text-muted">{t.accessibility.fontScaleHint}</p>
              </div>
              <span className="text-sm font-bold accent-text tabular-nums">
                {settings.accessibility.fontScale}%
              </span>
            </div>
            <input
              type="range"
              min={80}
              max={150}
              step={5}
              value={settings.accessibility.fontScale}
              aria-label={t.accessibility.fontScale}
              onChange={(e) =>
                settings.setAccessibilitySettings({ fontScale: Number(e.target.value) })
              }
              className="w-full accent-[var(--accent)]"
            />
            <div className="flex justify-between text-[11px] text-muted tabular-nums">
              <span>80%</span>
              <span>100%</span>
              <span>125%</span>
              <span>150%</span>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)] pt-1">
            {(
              [
                {
                  key: 'highContrast',
                  label: t.accessibility.highContrast,
                  hint: t.accessibility.highContrastHint,
                },
                {
                  key: 'reduceMotion',
                  label: t.accessibility.reduceMotion,
                  hint: t.accessibility.reduceMotionHint,
                },
                {
                  key: 'largerTouchTargets',
                  label: t.accessibility.largerTouchTargets,
                  hint: t.accessibility.largerTouchTargetsHint,
                },
              ] as const
            ).map((item) => {
              const checked = settings.accessibility[item.key];
              return (
                <div key={item.key} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-primary">{item.label}</p>
                    <p className="text-xs text-muted leading-relaxed">{item.hint}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={item.label}
                    onClick={() =>
                      settings.setAccessibilitySettings({ [item.key]: !checked })
                    }
                    className={`min-w-[52px] min-h-[32px] p-1 rounded-full transition-colors flex items-center shrink-0 ${
                      checked
                        ? 'accent-bg justify-end'
                        : 'bg-slate-300 dark:bg-slate-700 justify-start'
                    }`}
                  >
                    <span className="w-6 h-6 rounded-full bg-white shadow" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Calendar & Region */}
      {matches('calendar', 'week', 'hijri', 'gregorian', 'day', 'date', 'تقويم', 'أسبوع', 'هجري', 'ميلادي', 'يوم', t.settings.calendarRegion) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4">
        <h2 className="text-base font-bold text-primary">{t.settings.calendarRegion}</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted">{t.settings.weekStartDay}</span>
            <select
              value={settings.weekStartDay}
              onChange={(e) =>
                settings.setWeekStartDay(Number(e.target.value) as 0 | 1 | 5 | 6)
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            >
              <option value={6}>{t.weekdays[6]}</option>
              <option value={0}>{t.weekdays[0]}</option>
              <option value={1}>{t.weekdays[1]}</option>
              <option value={5}>{t.weekdays[5]}</option>
            </select>
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted">{t.settings.dayStartsAt}</span>
            <select
              value={settings.dayStartsAt}
              onChange={(e) => settings.setDayStartsAt(e.target.value as DayStartTime)}
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
            >
              {(['00:00', '01:00', '02:00', '03:00', '04:00', '05:00', '06:00'] as DayStartTime[]).map(
                (time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                )
              )}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-muted block">
              {t.settings.dateSystem}
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => settings.setUseHijri(false)}
                className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                  !settings.useHijri
                    ? 'accent-soft-bg border-[var(--accent)]'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                {t.settings.gregorian}
              </button>
              <button
                type="button"
                onClick={() => settings.setUseHijri(true)}
                className={`min-h-[44px] rounded-xl text-xs font-semibold border ${
                  settings.useHijri
                    ? 'accent-soft-bg border-[var(--accent)]'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                {t.settings.hijri}
              </button>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 2A. Offline Prayer Times */}
      {settings.featureFlags.prayerTimes &&
        matches('prayer', 'adhan', 'fajr', 'algeria', 'wilaya', 'location', 'صلاة', 'أذان', 'فجر', 'ولاية', 'موقع', t.prayers.settingsTitle) && (
          <PrayerSettingsSection />
        )}

      {/* 2B. Focus Timer (Pomodoro) & Motivation Settings */}
      {matches('focus', 'pomodoro', 'timer', 'xp', 'goal', 'motivation', 'تركيز', 'بومودورو', 'مؤقت', 'تحفيز', 'هدف', t.focus.settingsTitle, t.motivation.settingsTitle) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-5">
        <div className="space-y-4">
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <Timer className="w-4 h-4 accent-text" />
            <span>{t.focus.settingsTitle}</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">{t.focus.focusDuration}</span>
              <input
                type="number"
                min={1}
                max={180}
                value={settings.pomodoro.focusMinutes}
                onChange={(e) =>
                  settings.setPomodoroSettings({
                    focusMinutes: Math.max(1, Math.min(180, Number(e.target.value) || 25)),
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                {t.focus.shortBreakDuration}
              </span>
              <input
                type="number"
                min={1}
                max={60}
                value={settings.pomodoro.shortBreakMinutes}
                onChange={(e) =>
                  settings.setPomodoroSettings({
                    shortBreakMinutes: Math.max(1, Math.min(60, Number(e.target.value) || 5)),
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                {t.focus.longBreakDuration}
              </span>
              <input
                type="number"
                min={1}
                max={90}
                value={settings.pomodoro.longBreakMinutes}
                onChange={(e) =>
                  settings.setPomodoroSettings({
                    longBreakMinutes: Math.max(1, Math.min(90, Number(e.target.value) || 15)),
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                {t.focus.sessionsBeforeLong}
              </span>
              <input
                type="number"
                min={1}
                max={12}
                value={settings.pomodoro.sessionsBeforeLongBreak}
                onChange={(e) =>
                  settings.setPomodoroSettings({
                    sessionsBeforeLongBreak: Math.max(
                      1,
                      Math.min(12, Number(e.target.value) || 4)
                    ),
                  })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-subtle space-y-3">
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <Award className="w-4 h-4 accent-text" />
            <span>{t.motivation.settingsTitle}</span>
          </h2>
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-primary">{t.motivation.enableMotivation}</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.featureFlags.motivation}
              aria-label={t.motivation.enableMotivation}
              onClick={() => settings.toggleFeatureFlag('motivation')}
              className={`min-w-[52px] min-h-[32px] p-1 rounded-full transition-colors flex items-center ${
                settings.featureFlags.motivation
                  ? 'accent-bg justify-end'
                  : 'bg-slate-300 dark:bg-slate-700 justify-start'
              }`}
            >
              <span className="w-6 h-6 rounded-full bg-white shadow" />
            </button>
          </div>

          {settings.featureFlags.motivation && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-sm text-secondary">{t.motivation.dailyGoalLabel}</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => settings.setDailyGoal(settings.dailyGoal - 1)}
                  aria-label="Decrease daily goal"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-elevated border border-subtle font-bold text-primary"
                >
                  -
                </button>
                <span className="min-w-[72px] text-center text-sm font-bold tabular-nums text-primary">
                  {settings.dailyGoal} {t.motivation.dailyGoalUnit}
                </span>
                <button
                  type="button"
                  onClick={() => settings.setDailyGoal(settings.dailyGoal + 1)}
                  aria-label="Increase daily goal"
                  className="min-w-[40px] min-h-[40px] rounded-xl bg-elevated border border-subtle font-bold text-primary"
                >
                  +
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
      )}

      {/* 2C. Planning & Scheduling Settings */}
      {matches('planning', 'morning', 'evening', 'hours', 'تخطيط', 'صباح', 'مساء', 'ساعات', t.planning.settingsTitle) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4">
        <h2 className="text-base font-bold text-primary flex items-center gap-2">
          <CalendarRange className="w-4 h-4 accent-text" />
          <span>{t.planning.settingsTitle}</span>
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.planning.availableHoursSetting}
            </span>
            <input
              type="number"
              min={1}
              max={16}
              value={settings.planning.availableHoursPerDay}
              onChange={(e) =>
                settings.setPlanningSettings({
                  availableHoursPerDay: Math.max(1, Math.min(16, Number(e.target.value) || 8)),
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.planning.dayStartHourSetting}
            </span>
            <select
              value={settings.planning.dayStartHour}
              onChange={(e) =>
                settings.setPlanningSettings({ dayStartHour: Number(e.target.value) })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
            >
              {Array.from({ length: 13 }, (_, h) => (
                <option key={h} value={h}>
                  {`${String(h).padStart(2, '0')}:00`}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.planning.dayEndHourSetting}
            </span>
            <select
              value={settings.planning.dayEndHour}
              onChange={(e) =>
                settings.setPlanningSettings({ dayEndHour: Number(e.target.value) })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
            >
              {Array.from({ length: 12 }, (_, i) => i + 13).map((h) => (
                <option key={h} value={h}>
                  {`${String(h).padStart(2, '0')}:00`}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-subtle">
          <div className="p-3 rounded-2xl bg-elevated border border-subtle space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-primary">
                {t.planning.morningReminderSetting}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.planning.morningReminderEnabled}
                aria-label={t.planning.morningReminderSetting}
                onClick={async () => {
                  const next = !settings.planning.morningReminderEnabled;
                  if (next) await notificationService.requestPermission();
                  settings.setPlanningSettings({ morningReminderEnabled: next });
                }}
                className={`min-w-[48px] min-h-[28px] p-1 rounded-full transition-colors flex items-center ${
                  settings.planning.morningReminderEnabled
                    ? 'accent-bg justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>
            <input
              type="time"
              aria-label={t.planning.morningReminderSetting}
              value={settings.planning.morningReminderTime}
              onChange={(e) =>
                settings.setPlanningSettings({
                  morningReminderTime: e.target.value || '08:00',
                })
              }
              disabled={!settings.planning.morningReminderEnabled}
              className="w-full min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary tabular-nums disabled:opacity-50"
            />
          </div>

          <div className="p-3 rounded-2xl bg-elevated border border-subtle space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-primary">
                {t.planning.eveningReminderSetting}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.planning.eveningReminderEnabled}
                aria-label={t.planning.eveningReminderSetting}
                onClick={async () => {
                  const next = !settings.planning.eveningReminderEnabled;
                  if (next) await notificationService.requestPermission();
                  settings.setPlanningSettings({ eveningReminderEnabled: next });
                }}
                className={`min-w-[48px] min-h-[28px] p-1 rounded-full transition-colors flex items-center ${
                  settings.planning.eveningReminderEnabled
                    ? 'accent-bg justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>
            <input
              type="time"
              aria-label={t.planning.eveningReminderSetting}
              value={settings.planning.eveningReminderTime}
              onChange={(e) =>
                settings.setPlanningSettings({
                  eveningReminderTime: e.target.value || '20:00',
                })
              }
              disabled={!settings.planning.eveningReminderEnabled}
              className="w-full min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary tabular-nums disabled:opacity-50"
            />
          </div>
        </div>
      </section>
      )}

      {/* 3. Feature Flags */}
      {matches('feature', 'flag', 'toggle', 'ميزات', 'تفعيل', t.settings.featureFlags) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <h2 className="text-base font-bold text-primary">{t.settings.featureFlags}</h2>
        <div className="divide-y divide-[var(--border-subtle)]">
          {(Object.keys(settings.featureFlags) as Array<keyof FeatureFlags>).map((flagKey) => {
            const enabled = settings.featureFlags[flagKey];
            return (
              <div
                key={flagKey}
                className="flex items-center justify-between gap-3 py-2.5"
              >
                <span className="text-sm text-primary">{t.features[flagKey]}</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={t.features[flagKey]}
                  onClick={() => settings.toggleFeatureFlag(flagKey)}
                  className={`min-w-[52px] min-h-[32px] p-1 rounded-full transition-colors flex items-center ${
                    enabled ? 'accent-bg justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-6 h-6 rounded-full bg-white shadow" />
                </button>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* 4. Bottom Nav Tabs Order & Visibility */}
      {matches('navigation', 'tabs', 'bottom', 'تبويب', 'شريط', 'قائمة', t.settings.navigationLayout) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <h2 className="text-base font-bold text-primary">{t.settings.navigationLayout}</h2>
        <div className="space-y-2">
          {settings.bottomTabs.map((tab, idx) => (
            <div
              key={tab.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-elevated border border-subtle"
            >
              <span className="text-sm font-medium text-primary">{t.nav[tab.id]}</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => settings.moveTab(tab.id, -1)}
                  disabled={idx === 0}
                  aria-label={`Move ${tab.id} up`}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => settings.moveTab(tab.id, 1)}
                  disabled={idx === settings.bottomTabs.length - 1}
                  aria-label={`Move ${tab.id} down`}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => settings.setTabVisibility(tab.id, !tab.visible)}
                  aria-label={`Toggle ${tab.id}`}
                  className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg ${
                    tab.visible ? 'accent-text' : 'text-muted'
                  }`}
                >
                  {tab.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      )}

      {/* 5. Today Screen Sections Order & Visibility */}
      {matches('today', 'layout', 'widgets', 'اليوم', 'تخطيط', 'أقسام', t.settings.todayLayout) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-primary">{t.settings.todayLayout}</h2>
          {settings.featureFlags.customTodayLayout && (
            <button
              type="button"
              onClick={settings.resetTodayLayout}
              className="min-h-[36px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-secondary flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.todayLayout.resetDefault}</span>
            </button>
          )}
        </div>
        <div className="space-y-2">
          {settings.todaySections.map((sec, idx) => {
            const label = sec.id.startsWith('filter:')
              ? savedFilters.find((f) => f.id === sec.id.slice(7))?.name ?? sec.id
              : t.todaySections[sec.id as keyof typeof t.todaySections] ?? sec.id;
            const isCompact = sec.size === 'compact';
            return (
              <div
                key={sec.id}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-elevated border border-subtle"
              >
                <span className="text-sm font-medium text-primary truncate">{label}</span>
                <div className="flex items-center gap-1 shrink-0">
                  {settings.featureFlags.customTodayLayout && (
                    <button
                      type="button"
                      onClick={() =>
                        settings.setTodaySectionSize(
                          sec.id,
                          (isCompact ? 'normal' : 'compact') as TodayWidgetSize
                        )
                      }
                      className="min-h-[34px] px-2 rounded-lg bg-surface border border-subtle text-[11px] font-semibold text-secondary"
                    >
                      {isCompact ? t.todayLayout.sizeCompact : t.todayLayout.sizeNormal}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => settings.moveTodaySection(sec.id, -1)}
                    disabled={idx === 0}
                    aria-label={`Move ${sec.id} up`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => settings.moveTodaySection(sec.id, 1)}
                    disabled={idx === settings.todaySections.length - 1}
                    aria-label={`Move ${sec.id} down`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => settings.setTodaySectionVisibility(sec.id, !sec.visible)}
                    aria-label={`Toggle ${sec.id}`}
                    className={`min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg ${
                      sec.visible ? 'accent-text' : 'text-muted'
                    }`}
                  >
                    {sec.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
      )}

      {/* 5B. Custom Fields Manager */}
      {settings.featureFlags.customFields &&
        matches('custom', 'fields', 'حقول', 'مخصصة', t.customFields.settingsTitle) && (
          <CustomFieldsManager />
        )}

      {/* 5C. Gestures, Defaults & Priority Styles */}
      {settings.featureFlags.customGesturesAndDefaults &&
        matches('gesture', 'swipe', 'default', 'priority', 'إيماءات', 'سحب', 'أولوية', t.customization.gesturesAndDefaults) && (
          <GesturesDefaultsSection />
        )}

      {/* 5D. Label Manager */}
      {settings.featureFlags.customGesturesAndDefaults &&
        matches('label', 'tag', 'merge', 'وسم', 'وسوم', 'دمج', t.customization.labelsManagerTitle) && (
          <LabelsManager />
        )}

      {/* 6. Notifications & Reliability */}
      {matches('notification', 'reminder', 'alarm', 'battery', 'haptic', 'إشعار', 'تذكير', 'تنبيه', 'بطارية', 'اهتزاز', t.settings.notifications) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3.5">
        <h2 className="text-base font-bold text-primary flex items-center gap-2">
          <Bell className="w-4 h-4 accent-text" />
          <span>{t.settings.notifications}</span>
        </h2>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs font-medium text-muted">
            {permissionStatus === 'granted'
              ? t.reminders.permissionGranted
              : permissionStatus === 'denied'
                ? t.reminders.permissionDenied
                : permissionStatus === 'unsupported'
                  ? t.reminders.unsupported
                  : t.reminders.permissionDefault}
          </span>
          <button
            type="button"
            onClick={handleTestNotification}
            className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-xs font-bold"
          >
            {t.reminders.testNotification}
          </button>
        </div>

        {permissionStatus === 'denied' && (
          <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-rose-800 dark:text-rose-200">
            <ShieldAlert className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="text-xs font-bold">{t.reminders.deniedBannerTitle}</p>
              <p className="text-xs leading-relaxed opacity-90">{t.reminders.deniedBannerBody}</p>
            </div>
          </div>
        )}

        {exactAlarmStatus !== 'granted' && (
          <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3 text-amber-900 dark:text-amber-200">
            <div className="flex items-start gap-2.5 min-w-0 flex-1">
              <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-bold">{t.reminders.exactAlarmBannerTitle}</p>
                <p className="text-xs leading-relaxed opacity-90">
                  {t.reminders.exactAlarmBannerBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void notificationService.openExactAlarmSettings()}
              className="min-h-[40px] px-3.5 rounded-xl accent-bg text-xs font-bold shrink-0"
            >
              {t.reminders.exactAlarmAction}
            </button>
          </div>
        )}

        <Link
          to="/reliability"
          className="p-3.5 rounded-2xl bg-elevated border border-subtle hover:border-[var(--accent)] flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
              <BellRing className="w-4 h-4 accent-text" />
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-primary">
                {t.reminders.reliabilityLinkTitle}
              </p>
              <p className="text-xs text-muted leading-relaxed">{t.reminders.reliabilityLinkSubtitle}</p>
            </div>
          </div>
          {settings.language === 'ar' ? (
            <ChevronLeft className="w-4 h-4 text-muted shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-muted shrink-0" />
          )}
        </Link>

        {/* Haptic feedback toggle */}
        <div className="pt-3 border-t border-subtle flex items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Vibrate className="w-4 h-4 accent-text shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-primary">{t.settings.hapticsLabel}</p>
              <p className="text-xs text-muted leading-relaxed">{t.settings.hapticsHint}</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.hapticsEnabled !== false}
            aria-label={t.settings.hapticsLabel}
            onClick={() => settings.setHapticsEnabled(!(settings.hapticsEnabled !== false))}
            className={`min-w-[52px] min-h-[32px] p-1 rounded-full transition-colors flex items-center shrink-0 ${
              settings.hapticsEnabled !== false
                ? 'accent-bg justify-end'
                : 'bg-slate-300 dark:bg-slate-700 justify-start'
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white shadow" />
          </button>
        </div>
      </section>
      )}

      {/* 6B. App Lock (PIN) */}
      {matches('lock', 'pin', 'security', 'privacy', 'قفل', 'رمز', 'أمان', 'خصوصية', t.appLock.title) && (
        <AppLockSettingsSection />
      )}

      {/* 6C. Automatic Local Snapshots */}
      {matches('snapshot', 'restore', 'backup', 'history', 'لقطة', 'لقطات', 'استعادة', 'نسخ', t.snapshots.title) && (
        <SnapshotsSection />
      )}

      {/* 6D. Diagnostics & Data Integrity */}
      {matches('diagnostics', 'integrity', 'repair', 'error', 'log', 'test', '5000', 'تشخيص', 'سلامة', 'إصلاح', 'خطأ', 'سجل', 'اختبار', t.diagnostics.title) && (
        <DiagnosticsSection />
      )}

      {/* 7. Data, Trash Retention, Backup & Reset */}
      {matches('data', 'backup', 'export', 'import', 'json', 'trash', 'reset', 'delete', 'erase', 'بيانات', 'نسخة', 'تصدير', 'استيراد', 'سلة', 'إعادة', 'مسح', 'حذف', t.settings.dataManagement) && (
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-primary flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 accent-text" />
            <span>{t.settings.dataManagement}</span>
          </h2>
          {backupStatus && (
            <span className="text-xs font-semibold text-secondary">{backupAgeLabel}</span>
          )}
        </div>

        {backupStatus?.isOverdueWarning ? (
          <div className="p-3.5 rounded-2xl bg-amber-500/12 border border-amber-500/30 flex items-start gap-2.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed font-medium">
              {backupStatus.isNeverBackedUp
                ? t.backup.warningNever
                : t.backup.warningOld.replace('{n}', String(settings.backupSafety.warnAfterDays))}
            </p>
          </div>
        ) : (
          <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-amber-800 dark:text-amber-300">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed font-medium">{t.settings.localOnlyWarning}</p>
          </div>
        )}

        {settings.featureFlags.backupSafety && (
          <div className="p-3.5 rounded-2xl bg-elevated border border-subtle space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-primary">{t.backup.reminderEnable}</span>
              <button
                type="button"
                role="switch"
                aria-checked={settings.backupSafety.reminderEnabled}
                aria-label={t.backup.reminderEnable}
                onClick={() =>
                  settings.setBackupSafety({
                    reminderEnabled: !settings.backupSafety.reminderEnabled,
                  })
                }
                className={`min-w-[48px] min-h-[28px] p-1 rounded-full transition-colors flex items-center ${
                  settings.backupSafety.reminderEnabled
                    ? 'accent-bg justify-end'
                    : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-muted">
                  {t.backup.reminderDayLabel}
                </span>
                <select
                  value={settings.backupSafety.reminderWeekday}
                  disabled={!settings.backupSafety.reminderEnabled}
                  onChange={(e) =>
                    settings.setBackupSafety({
                      reminderWeekday: Number(e.target.value) as 0 | 1 | 2 | 3 | 4 | 5 | 6,
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs text-primary disabled:opacity-50"
                >
                  {t.weekdays.map((dayName, idx) => (
                    <option key={idx} value={idx}>
                      {dayName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-muted">
                  {t.backup.warnAfterLabel}
                </span>
                <input
                  type="number"
                  min={1}
                  max={90}
                  value={settings.backupSafety.warnAfterDays}
                  onChange={(e) =>
                    settings.setBackupSafety({
                      warnAfterDays: Math.max(1, Math.min(90, Number(e.target.value) || 7)),
                    })
                  }
                  className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs text-primary tabular-nums"
                />
              </label>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleExport}
            className="min-h-[46px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{t.settings.exportJson}</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[46px] px-4 rounded-xl bg-elevated border border-subtle text-sm font-bold text-primary flex items-center justify-center gap-2"
          >
            <Upload className="w-4 h-4" />
            <span>{t.settings.importJson}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImport}
            className="hidden"
          />
        </div>

        {/* Trash retention quick control */}
        <div className="p-3.5 rounded-2xl bg-elevated border border-subtle flex flex-wrap items-center justify-between gap-2.5">
          <span className="text-xs font-bold text-primary">{t.trash.retentionLabel}</span>
          <div className="flex flex-wrap gap-1.5">
            {TRASH_RETENTION_OPTIONS.map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => settings.setTrashRetentionDays(days)}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border tabular-nums ${
                  settings.trashRetentionDays === days
                    ? 'accent-soft-bg border-[var(--accent)]'
                    : 'bg-surface border-subtle text-secondary'
                }`}
              >
                {days} {t.trash.daysUnit}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-subtle">
          {hasSampleData ? (
            <button
              type="button"
              onClick={async () => {
                await removeSampleData();
                setStatusMessage(t.toasts.samplesRemoved);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-secondary"
            >
              {t.settings.removeSampleData}
            </button>
          ) : (
            <button
              type="button"
              onClick={loadSampleData}
              className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-secondary"
            >
              {t.settings.restoreSampleData}
            </button>
          )}

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t.settings.resetSettingsOnly}</span>
          </button>

          <button
            type="button"
            onClick={() => setDeleteStep(1)}
            className="min-h-[44px] px-4 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.settings.clearAllData}</span>
          </button>
        </div>
      </section>
      )}

      {/* Search empty state */}
      {normQuery &&
        !matches(
          'trash', 'سلة', 'guide', 'دليل', 'appearance', 'مظهر', 'accessibility', 'وصول',
          'calendar', 'تقويم', 'prayer', 'صلاة', 'focus', 'تركيز', 'planning', 'تخطيط',
          'feature', 'ميزات', 'navigation', 'تبويب', 'today', 'اليوم', 'custom', 'حقول',
          'gesture', 'إيماءات', 'label', 'وسم', 'notification', 'إشعار', 'lock', 'قفل',
          'snapshot', 'لقطة', 'diagnostics', 'تشخيص', 'data', 'بيانات', 'backup', 'نسخة',
          'reset', 'إعادة', 'delete', 'مسح', 'font', 'خط', 'theme', 'سمة', 'color', 'لون'
        ) && (
          <div className="p-8 rounded-3xl bg-surface border border-subtle text-center text-sm text-muted">
            {t.settings.noResults}
          </div>
        )}

      {/* Reset settings only confirmation */}
      <BottomSheet
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        title={t.settings.confirmResetTitle}
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary leading-relaxed">{t.settings.confirmResetBody}</p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetConfirmOpen(false)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              onClick={() => {
                settings.resetSettings();
                setResetConfirmOpen(false);
                setStatusMessage(t.settings.resetDone);
              }}
              className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold"
            >
              {t.settings.resetSettingsOnly}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Delete all data — Step 1 of 2 (offers export backup first) */}
      <BottomSheet
        open={deleteStep === 1}
        onClose={() => setDeleteStep(0)}
        title={t.settings.deleteAllStep1Title}
      >
        <div className="space-y-4">
          <p className="text-sm text-secondary leading-relaxed">{t.settings.deleteAllStep1Body}</p>
          <button
            type="button"
            onClick={handleExport}
            className="w-full min-h-[46px] px-4 rounded-xl accent-soft-bg text-sm font-bold flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{t.settings.deleteAllExportFirst}</span>
          </button>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteStep(0)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              onClick={() => setDeleteStep(2)}
              className="min-h-[44px] px-4 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 text-sm font-bold"
            >
              {t.settings.deleteAllContinue}
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* Delete all data — Step 2 of 2 (final confirmation) */}
      <BottomSheet
        open={deleteStep === 2}
        onClose={() => setDeleteStep(0)}
        title={t.settings.deleteAllStep2Title}
      >
        <div className="space-y-4">
          <p className="text-sm text-rose-600 dark:text-rose-400 font-semibold leading-relaxed">
            {t.settings.deleteAllStep2Body}
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteStep(0)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="button"
              onClick={async () => {
                await eraseAllData();
                setDeleteStep(0);
              }}
              className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-sm font-bold"
            >
              {t.settings.deleteAllFinalConfirm}
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
