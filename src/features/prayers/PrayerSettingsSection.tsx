import { useEffect, useMemo, useState } from 'react';
import { Bell, Compass, Crosshair, MapPin, SlidersHorizontal } from 'lucide-react';
import { getT } from '../../i18n/translations';
import {
  classifyGeolocationError,
  getCurrentCoarseLocation,
  isGeolocationAvailable,
  type DetectedCoordinates,
} from '../../services/geolocationService';
import { notificationService } from '../../services/notificationService';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { PrayerCalculationMethodId, PrayerName } from '../../types';
import { ALGERIA_WILAYA_CITIES } from '../../utils/algeriaCities';
import { getEffectiveTodayISO } from '../../utils/dates';
import {
  computeDailyPrayerTimes,
  getPrayerLabel,
  getPrayerMethodLabel,
  PRAYER_METHOD_IDS,
  PRAYER_ORDER,
} from '../../utils/prayerTimes';

export function PrayerSettingsSection() {
  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const prayer = useSettingsStore((s) => s.prayer);
  const setPrayerSettings = useSettingsStore((s) => s.setPrayerSettings);
  const resyncAllNotifications = useTaskStore((s) => s.resyncAllNotifications);

  const t = getT(language);
  const todayISO = getEffectiveTodayISO(dayStartsAt);

  const [latDraft, setLatDraft] = useState(
    prayer.location ? String(prayer.location.latitude) : ''
  );
  const [lngDraft, setLngDraft] = useState(
    prayer.location ? String(prayer.location.longitude) : ''
  );
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [pendingGpsLocation, setPendingGpsLocation] = useState<DetectedCoordinates | null>(null);

  useEffect(() => {
    if (prayer.location) {
      setLatDraft(String(prayer.location.latitude));
      setLngDraft(String(prayer.location.longitude));
    }
  }, [prayer.location]);

  const supportsGeolocation = isGeolocationAvailable();

  const dailyPreview = useMemo(
    () => computeDailyPrayerTimes(todayISO, prayer),
    [todayISO, prayer]
  );

  const updatePrayer = (patch: Parameters<typeof setPrayerSettings>[0]) => {
    setPrayerSettings(patch);
    // Defer resync slightly so store state is updated before reading it
    queueMicrotask(() => resyncAllNotifications());
  };

  const handleSelectWilaya = (code: string) => {
    setGpsError(null);
    if (!code) {
      updatePrayer({ location: null });
      return;
    }
    const city = ALGERIA_WILAYA_CITIES.find((c) => c.code === code);
    if (!city) return;
    updatePrayer({
      location: {
        name: language === 'ar' ? `${city.code} — ${city.nameAr}` : `${city.code} — ${city.nameEn}`,
        latitude: city.latitude,
        longitude: city.longitude,
        source: 'city',
        cityCode: city.code,
      },
    });
  };

  const handleUseGps = async () => {
    if (!supportsGeolocation) {
      setGpsError(t.prayers.gpsUnsupported);
      return;
    }
    setGpsError(null);
    setPendingGpsLocation(null);
    setGpsLoading(true);
    try {
      const coords = await getCurrentCoarseLocation(15_000);
      setPendingGpsLocation(coords);
    } catch (err) {
      const code = classifyGeolocationError(err);
      if (code === 'denied') setGpsError(t.prayers.gpsPermissionDenied);
      else if (code === 'timeout') setGpsError(t.prayers.gpsTimeout);
      else setGpsError(t.prayers.gpsUnsupported);
    } finally {
      setGpsLoading(false);
    }
  };

  const handleConfirmGpsLocation = () => {
    if (!pendingGpsLocation) return;
    const { latitude: lat, longitude: lng } = pendingGpsLocation;
    updatePrayer({
      location: {
        name:
          language === 'ar'
            ? `موقعي (${lat}, ${lng})`
            : `My location (${lat}, ${lng})`,
        latitude: lat,
        longitude: lng,
        source: 'gps',
      },
    });
    setPendingGpsLocation(null);
  };

  const handleApplyManual = (e: React.FormEvent) => {
    e.preventDefault();
    setGpsError(null);
    const lat = Number(latDraft);
    const lng = Number(lngDraft);
    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return;
    }
    const roundedLat = Number(lat.toFixed(4));
    const roundedLng = Number(lng.toFixed(4));
    updatePrayer({
      location: {
        name: `${roundedLat}, ${roundedLng}`,
        latitude: roundedLat,
        longitude: roundedLng,
        source: 'manual',
      },
    });
  };

  const selectedCityCode =
    prayer.location?.source === 'city' ? prayer.location.cityCode ?? '' : '';

  return (
    <section
      id="prayer-settings"
      className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold text-primary flex items-center gap-2">
          <Compass className="w-4 h-4 accent-text" />
          <span>{t.prayers.settingsTitle}</span>
        </h2>
        {prayer.location && (
          <span className="text-xs font-semibold text-secondary flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5 accent-text" />
            <span>{prayer.location.name}</span>
          </span>
        )}
      </div>

      {!prayer.location && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs font-medium text-amber-800 dark:text-amber-200 leading-relaxed">
          {t.prayers.chooseLocationPrompt}
        </div>
      )}

      {/* Location Picker: 58 Algerian Cities + GPS + Manual */}
      <div className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted">{t.prayers.cityPickerLabel}</span>
            <select
              value={selectedCityCode}
              onChange={(e) => handleSelectWilaya(e.target.value)}
              aria-label={t.prayers.cityPickerLabel}
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            >
              <option value="">{t.prayers.selectCityPlaceholder}</option>
              {ALGERIA_WILAYA_CITIES.map((city) => (
                <option key={city.code} value={city.code}>
                  {city.code} — {language === 'ar' ? city.nameAr : city.nameEn}
                </option>
              ))}
            </select>
          </label>

          {supportsGeolocation && (
            <button
              type="button"
              onClick={handleUseGps}
              disabled={gpsLoading}
              className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle hover:border-[var(--accent)] text-sm font-semibold text-primary flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Crosshair className="w-4 h-4 accent-text shrink-0" />
              <span>{gpsLoading ? t.prayers.gpsLocating : t.prayers.useMyLocation}</span>
            </button>
          )}
        </div>

        {gpsError && (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{gpsError}</p>
        )}

        {pendingGpsLocation && (
          <div className="p-3.5 rounded-2xl accent-soft-bg border border-[var(--accent)]/40 space-y-2.5">
            <div className="space-y-0.5">
              <p className="text-xs font-bold text-primary">{t.prayers.gpsConfirmTitle}</p>
              <p className="text-xs font-semibold text-primary tabular-nums">
                {pendingGpsLocation.latitude}, {pendingGpsLocation.longitude}
              </p>
              <p className="text-[11px] text-secondary leading-relaxed">
                {t.prayers.gpsConfirmBody}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmGpsLocation}
                className="min-h-[40px] px-4 rounded-xl accent-bg text-xs font-bold"
              >
                {t.prayers.gpsConfirmSave}
              </button>
              <button
                type="button"
                onClick={() => setPendingGpsLocation(null)}
                className="min-h-[40px] px-4 rounded-xl bg-surface border border-subtle text-xs font-semibold text-secondary"
              >
                {t.prayers.gpsCancel}
              </button>
            </div>
          </div>
        )}

        <form
          onSubmit={handleApplyManual}
          className="p-3 rounded-2xl bg-elevated border border-subtle space-y-2.5"
        >
          <span className="text-xs font-semibold text-muted block">{t.prayers.manualCoords}</span>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <label className="block space-y-1">
              <span className="text-[11px] text-muted">{t.prayers.latitude}</span>
              <input
                type="number"
                step="any"
                min={-90}
                max={90}
                value={latDraft}
                onChange={(e) => setLatDraft(e.target.value)}
                placeholder="36.7538"
                className="w-full min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-muted">{t.prayers.longitude}</span>
              <input
                type="number"
                step="any"
                min={-180}
                max={180}
                value={lngDraft}
                onChange={(e) => setLngDraft(e.target.value)}
                placeholder="3.0588"
                className="w-full min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full min-h-[42px] px-4 rounded-xl accent-soft-bg text-xs font-bold"
              >
                {t.prayers.applyCoords}
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Method & Asr School */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-subtle">
        <label className="block space-y-1.5">
          <span className="text-xs font-semibold text-muted">{t.prayers.methodLabel}</span>
          <select
            value={prayer.method}
            onChange={(e) =>
              updatePrayer({ method: e.target.value as PrayerCalculationMethodId })
            }
            className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
          >
            {PRAYER_METHOD_IDS.map((methodId) => (
              <option key={methodId} value={methodId}>
                {getPrayerMethodLabel(methodId, language)}
              </option>
            ))}
          </select>
        </label>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-muted block">{t.prayers.asrSchoolLabel}</span>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => updatePrayer({ asrSchool: 'standard' })}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold border ${
                prayer.asrSchool === 'standard'
                  ? 'accent-soft-bg border-[var(--accent)]'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              {t.prayers.asrStandard}
            </button>
            <button
              type="button"
              onClick={() => updatePrayer({ asrSchool: 'hanafi' })}
              className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold border ${
                prayer.asrSchool === 'hanafi'
                  ? 'accent-soft-bg border-[var(--accent)]'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              {t.prayers.asrHanafi}
            </button>
          </div>
        </div>
      </div>

      {prayer.method === 'custom' && (
        <div className="grid grid-cols-2 gap-3 p-3 rounded-2xl bg-elevated border border-subtle">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">{t.prayers.customFajrAngle}</span>
            <input
              type="number"
              step="0.5"
              min={5}
              max={25}
              value={prayer.customFajrAngle}
              onChange={(e) =>
                updatePrayer({ customFajrAngle: Number(e.target.value) || 18 })
              }
              className="w-full min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">{t.prayers.customIshaAngle}</span>
            <input
              type="number"
              step="0.5"
              min={5}
              max={25}
              value={prayer.customIshaAngle}
              onChange={(e) =>
                updatePrayer({ customIshaAngle: Number(e.target.value) || 17 })
              }
              className="w-full min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary tabular-nums"
            />
          </label>
        </div>
      )}

      {/* Manual Minute Adjustments */}
      <div className="space-y-2 pt-2 border-t border-subtle">
        <span className="text-xs font-semibold text-muted flex items-center gap-1.5">
          <SlidersHorizontal className="w-3.5 h-3.5 accent-text" />
          <span>{t.prayers.adjustmentsLabel}</span>
        </span>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
          {PRAYER_ORDER.map((pName: PrayerName) => (
            <label
              key={pName}
              className="block p-2.5 rounded-xl bg-elevated border border-subtle space-y-1"
            >
              <span className="text-[11px] font-semibold text-secondary block">
                {getPrayerLabel(pName, language)}
              </span>
              <input
                type="number"
                min={-60}
                max={60}
                value={prayer.adjustments[pName] ?? 0}
                onChange={(e) => {
                  const val = Math.max(-60, Math.min(60, Math.round(Number(e.target.value) || 0)));
                  updatePrayer({
                    adjustments: {
                      ...prayer.adjustments,
                      [pName]: val,
                    },
                  });
                }}
                className="w-full min-h-[38px] px-2 rounded-lg bg-surface border border-subtle text-xs font-semibold text-primary tabular-nums"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Live Preview of Computed Prayer Times */}
      {dailyPreview && (
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2 border-t border-subtle">
          {PRAYER_ORDER.map((pName) => (
            <div
              key={pName}
              className="p-2.5 rounded-xl bg-elevated border border-subtle text-center"
            >
              <p className="text-[11px] font-semibold text-muted">
                {getPrayerLabel(pName, language)}
              </p>
              <p className="text-sm font-bold text-primary tabular-nums mt-0.5">
                {dailyPreview.times24[pName]}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Pre-Prayer Silent Text Notifications (14-day rolling window) */}
      <div className="pt-3 border-t border-subtle space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="w-4 h-4 accent-text shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-bold text-primary truncate">
                {t.prayers.notificationsTitle}
              </p>
              <p className="text-xs text-muted truncate">{t.prayers.enableNotifications}</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prayer.notificationsEnabled}
            aria-label={t.prayers.enableNotifications}
            onClick={async () => {
              const nextEnabled = !prayer.notificationsEnabled;
              if (nextEnabled) {
                await notificationService.requestPermission();
              }
              updatePrayer({ notificationsEnabled: nextEnabled });
            }}
            className={`min-w-[52px] min-h-[32px] p-1 rounded-full transition-colors flex items-center shrink-0 ${
              prayer.notificationsEnabled
                ? 'accent-bg justify-end'
                : 'bg-slate-300 dark:bg-slate-700 justify-start'
            }`}
          >
            <span className="w-6 h-6 rounded-full bg-white shadow" />
          </button>
        </div>

        {prayer.notificationsEnabled && (
          <div className="space-y-3 p-3 rounded-2xl bg-elevated border border-subtle">
            <label className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-secondary">
                {t.prayers.minutesBefore}
              </span>
              <select
                value={prayer.notificationMinutesBefore}
                onChange={(e) =>
                  updatePrayer({ notificationMinutesBefore: Number(e.target.value) })
                }
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary"
              >
                <option value={0}>{t.prayers.atPrayerTime}</option>
                <option value={5}>5 {t.prayers.minutesShort}</option>
                <option value={10}>10 {t.prayers.minutesShort}</option>
                <option value={15}>15 {t.prayers.minutesShort}</option>
                <option value={20}>20 {t.prayers.minutesShort}</option>
                <option value={30}>30 {t.prayers.minutesShort}</option>
              </select>
            </label>

            <div className="flex flex-wrap gap-2">
              {PRAYER_ORDER.map((pName) => {
                const enabled = Boolean(prayer.enabledPrayerNotifications[pName]);
                return (
                  <button
                    key={pName}
                    type="button"
                    aria-pressed={enabled}
                    onClick={() =>
                      updatePrayer({
                        enabledPrayerNotifications: {
                          ...prayer.enabledPrayerNotifications,
                          [pName]: !enabled,
                        },
                      })
                    }
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold ${
                      enabled
                        ? 'accent-soft-bg border-[var(--accent)]'
                        : 'bg-surface border-subtle text-muted'
                    }`}
                  >
                    {getPrayerLabel(pName, language)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
