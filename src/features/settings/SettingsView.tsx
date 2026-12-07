import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Bell,
  Download,
  Eye,
  EyeOff,
  Palette,
  Settings as SettingsIcon,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  exportDatabasePayload,
  importDatabasePayload,
} from '../../db/database';
import { getT } from '../../i18n/translations';
import { notificationService } from '../../services/notificationService';
import { ACCENT_PRESETS, useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type {
  AtharExportPayload,
  FeatureFlags,
  FontSizeOption,
  ListDensity,
  ThemeMode,
} from '../../types';
import { getTodayISO } from '../../utils/dates';

export function SettingsView() {
  const settings = useSettingsStore();
  const tasks = useTaskStore((s) => s.tasks);
  const removeSampleData = useTaskStore((s) => s.removeSampleData);
  const loadSampleData = useTaskStore((s) => s.loadSampleData);
  const eraseAllData = useTaskStore((s) => s.eraseAllData);
  const hydrate = useTaskStore((s) => s.hydrate);

  const t = getT(settings.language);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [notifStatus, setNotifStatus] = useState(() =>
    notificationService.getPermissionStatus()
  );

  const hasSampleData = tasks.some((tk) => tk.isSample);

  const handleExport = async () => {
    const payload = await exportDatabasePayload({
      language: settings.language,
      theme: settings.theme,
      accentColor: settings.accentColor,
      fontSize: settings.fontSize,
      density: settings.density,
      weekStartDay: settings.weekStartDay,
      useHijri: settings.useHijri,
      onboardingCompleted: settings.onboardingCompleted,
      featureFlags: settings.featureFlags,
      bottomTabs: settings.bottomTabs,
      todaySections: settings.todaySections,
    });

    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `athar-backup-${getTodayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AtharExportPayload;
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
    setNotifStatus(notificationService.getPermissionStatus());
    if (!ok) {
      setStatusMessage(t.reminders.permissionDenied);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <header>
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <SettingsIcon className="w-6 h-6 accent-text" />
          <span>{t.nav.settings}</span>
        </h1>
      </header>

      {statusMessage && (
        <div className="p-3.5 rounded-2xl accent-soft-bg text-sm font-semibold flex items-center justify-between">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="min-w-[36px] min-h-[36px] text-xs font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* 1. Appearance & Language */}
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

      {/* 2. Calendar & Region */}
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

      {/* 3. Feature Flags */}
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

      {/* 4. Bottom Nav Tabs Order & Visibility */}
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

      {/* 5. Today Screen Sections Order & Visibility */}
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <h2 className="text-base font-bold text-primary">{t.settings.todayLayout}</h2>
        <div className="space-y-2">
          {settings.todaySections.map((sec, idx) => (
            <div
              key={sec.id}
              className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-elevated border border-subtle"
            >
              <span className="text-sm font-medium text-primary">
                {t.todaySections[sec.id]}
              </span>
              <div className="flex items-center gap-1">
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
          ))}
        </div>
      </section>

      {/* 6. Notifications */}
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <h2 className="text-base font-bold text-primary flex items-center gap-2">
          <Bell className="w-4 h-4 accent-text" />
          <span>{t.settings.notifications}</span>
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted">
            {notifStatus === 'granted'
              ? t.reminders.permissionGranted
              : notifStatus === 'denied'
                ? t.reminders.permissionDenied
                : notifStatus === 'unsupported'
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
      </section>

      {/* 7. Data & Backup */}
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-4">
        <h2 className="text-base font-bold text-primary">{t.settings.dataManagement}</h2>

        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2.5 text-amber-800 dark:text-amber-300">
          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed font-medium">{t.settings.localOnlyWarning}</p>
        </div>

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
            onClick={async () => {
              if (!confirmClear) {
                setConfirmClear(true);
                return;
              }
              await eraseAllData();
              setConfirmClear(false);
            }}
            className="min-h-[44px] px-4 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5"
          >
            <Trash2 className="w-4 h-4" />
            <span>{confirmClear ? t.settings.confirmClear : t.settings.clearAllData}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
