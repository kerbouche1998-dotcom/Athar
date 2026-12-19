import React from 'react';
import { Clock, Compass, X } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { PrayerAnchor, PrayerAnchorRelation, PrayerName } from '../../types';
import { formatTimeDisplay, getEffectiveTodayISO } from '../../utils/dates';
import {
  formatPrayerAnchorLabel,
  getPrayerLabel,
  PRAYER_ORDER,
  resolvePrayerAnchorTime24,
} from '../../utils/prayerTimes';

interface PrayerAnchorPickerProps {
  timeValue: string | null;
  anchorValue: PrayerAnchor | null;
  dateISO?: string | null;
  onChangeTime: (time24: string | null) => void;
  onChangeAnchor: (anchor: PrayerAnchor | null) => void;
  compact?: boolean;
}

const OFFSET_PRESETS = [0, 10, 15, 20, 30];

export function PrayerAnchorPicker({
  timeValue,
  anchorValue,
  dateISO,
  onChangeTime,
  onChangeAnchor,
  compact = false,
}: PrayerAnchorPickerProps) {
  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const prayer = useSettingsStore((s) => s.prayer);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const effectiveDate = dateISO || getEffectiveTodayISO(dayStartsAt);
  const isAnchorMode = Boolean(anchorValue);

  const resolvedTime24 = anchorValue
    ? resolvePrayerAnchorTime24(anchorValue, effectiveDate, prayer)
    : null;

  const setAnchor = (patch: Partial<PrayerAnchor>) => {
    const base: PrayerAnchor = anchorValue ?? {
      prayer: 'fajr',
      relation: 'after',
      offsetMinutes: 15,
    };
    onChangeAnchor({ ...base, ...patch });
  };

  if (!flags.prayerTimes) {
    return (
      <div className="flex items-center gap-2">
        <input
          type="time"
          value={timeValue || ''}
          onChange={(e) => onChangeTime(e.target.value || null)}
          className="flex-1 min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
        />
        {timeValue && (
          <button
            type="button"
            onClick={() => onChangeTime(null)}
            aria-label={t.actions.cancel}
            className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-elevated border border-subtle text-muted"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-2.5 ${compact ? '' : 'p-3 rounded-2xl bg-elevated/60 border border-subtle'}`}>
      {/* Mode Switcher */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface border border-subtle">
        <button
          type="button"
          onClick={() => onChangeAnchor(null)}
          className={`flex-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            !isAnchorMode ? 'accent-bg' : 'text-secondary'
          }`}
        >
          <Clock className="w-3.5 h-3.5" />
          <span>{t.prayers.anchorModeFixed}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!anchorValue) {
              onChangeAnchor({ prayer: 'fajr', relation: 'after', offsetMinutes: 15 });
            }
          }}
          className={`flex-1 min-h-[36px] px-2.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            isAnchorMode ? 'accent-bg' : 'text-secondary'
          }`}
        >
          <Compass className="w-3.5 h-3.5" />
          <span>{t.prayers.anchorModePrayer}</span>
        </button>
      </div>

      {!isAnchorMode ? (
        <div className="flex items-center gap-2">
          <input
            type="time"
            value={timeValue || ''}
            onChange={(e) => onChangeTime(e.target.value || null)}
            className="flex-1 min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-sm text-primary"
          />
          {timeValue && (
            <button
              type="button"
              onClick={() => onChangeTime(null)}
              aria-label={t.actions.cancel}
              className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-xl bg-surface border border-subtle text-muted"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Relation + Prayer Selectors */}
          <div className="grid grid-cols-2 gap-2">
            <div className="flex rounded-xl bg-surface border border-subtle p-1">
              {(['after', 'before'] as PrayerAnchorRelation[]).map((rel) => (
                <button
                  key={rel}
                  type="button"
                  onClick={() => setAnchor({ relation: rel })}
                  className={`flex-1 min-h-[36px] rounded-lg text-xs font-bold transition-colors ${
                    anchorValue?.relation === rel
                      ? 'accent-soft-bg'
                      : 'text-muted hover:text-primary'
                  }`}
                >
                  {rel === 'after' ? t.prayers.anchorRelationAfter : t.prayers.anchorRelationBefore}
                </button>
              ))}
            </div>

            <select
              value={anchorValue?.prayer ?? 'fajr'}
              onChange={(e) => setAnchor({ prayer: e.target.value as PrayerName })}
              className="min-h-[44px] px-2.5 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary"
            >
              {PRAYER_ORDER.map((p) => (
                <option key={p} value={p}>
                  {getPrayerLabel(p, language)}
                </option>
              ))}
            </select>
          </div>

          {/* Offset Quick Chips + Numeric */}
          <div className="flex flex-wrap items-center gap-1.5">
            {OFFSET_PRESETS.map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => setAnchor({ offsetMinutes: mins })}
                className={`min-h-[34px] px-2.5 rounded-lg text-xs font-semibold border tabular-nums ${
                  anchorValue?.offsetMinutes === mins
                    ? 'accent-soft-bg border-[var(--accent)]'
                    : 'bg-surface border-subtle text-secondary'
                }`}
              >
                {mins === 0 ? '0' : `${mins}${language === 'ar' ? 'د' : 'm'}`}
              </button>
            ))}
            <input
              type="number"
              min={0}
              max={180}
              value={anchorValue?.offsetMinutes ?? 0}
              onChange={(e) =>
                setAnchor({ offsetMinutes: Math.max(0, Math.min(180, Number(e.target.value) || 0)) })
              }
              aria-label={t.prayers.anchorOffsetLabel}
              className="w-16 min-h-[34px] px-2 rounded-lg bg-surface border border-subtle text-xs text-center tabular-nums text-primary"
            />
          </div>

          {/* Preview or Location Missing Hint */}
          {anchorValue && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-surface border border-subtle text-xs">
              <span className="font-medium text-primary">
                {formatPrayerAnchorLabel(anchorValue, language)}
              </span>
              {resolvedTime24 ? (
                <span className="font-bold accent-text tabular-nums">
                  {formatTimeDisplay(resolvedTime24, language)}
                </span>
              ) : (
                <span className="text-[11px] text-amber-600 dark:text-amber-400">
                  {t.prayers.anchorLocationMissingHint}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
