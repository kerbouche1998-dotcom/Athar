import {
  CalculationMethod,
  CalculationParameters,
  Coordinates,
  Madhab,
  PrayerTimes,
} from 'adhan';
import type {
  Language,
  PrayerAnchor,
  PrayerCalculationMethodId,
  PrayerName,
  PrayerSettings,
  Routine,
  Task,
} from '../types';
import { addDaysISO, formatDateISO, pad2, parseDateISO } from './dates';

export const PRAYER_ORDER: PrayerName[] = [
  'fajr',
  'sunrise',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

export const OBLIGATORY_PRAYERS: PrayerName[] = [
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha',
];

export const PRAYER_METHOD_IDS: PrayerCalculationMethodId[] = [
  'algeria',
  'mwl',
  'egyptian',
  'makkah',
  'karachi',
  'turkey',
  'tehran',
  'dubai',
  'kuwait',
  'qatar',
  'singapore',
  'north_america',
  'moonsighting',
  'custom',
];

export interface DailyPrayerTimesResult {
  dateISO: string;
  times: Record<PrayerName, Date>;
  times24: Record<PrayerName, string>;
  minutes: Record<PrayerName, number>;
}

export interface NextPrayerInfo {
  prayer: PrayerName;
  dateISO: string;
  time: Date;
  time24: string;
  remainingMs: number;
  todayTimes: DailyPrayerTimesResult;
}

export interface ScheduledPrayerNotification {
  id: string;
  dateISO: string;
  prayer: PrayerName;
  prayerTime24: string;
  triggerAtMs: number;
  minutesBefore: number;
}

export function getPrayerLabel(prayer: PrayerName, lang: Language): string {
  if (lang === 'ar') {
    switch (prayer) {
      case 'fajr':
        return 'الفجر';
      case 'sunrise':
        return 'الشروق';
      case 'dhuhr':
        return 'الظهر';
      case 'asr':
        return 'العصر';
      case 'maghrib':
        return 'المغرب';
      case 'isha':
        return 'العشاء';
    }
  }
  switch (prayer) {
    case 'fajr':
      return 'Fajr';
    case 'sunrise':
      return 'Sunrise';
    case 'dhuhr':
      return 'Dhuhr';
    case 'asr':
      return 'Asr';
    case 'maghrib':
      return 'Maghrib';
    case 'isha':
      return 'Isha';
  }
}

export function getPrayerMethodLabel(method: PrayerCalculationMethodId, lang: Language): string {
  if (lang === 'ar') {
    switch (method) {
      case 'algeria':
        return 'الجزائر — وزارة الشؤون الدينية (فجر 18°، عشاء 17°)';
      case 'mwl':
        return 'رابطة العالم الإسلامي (فجر 18°، عشاء 17°)';
      case 'egyptian':
        return 'الهيئة المصرية العامة للمساحة';
      case 'makkah':
        return 'أم القرى (مكة المكرمة)';
      case 'karachi':
        return 'جامعة العلوم الإسلامية بكراتشي';
      case 'tehran':
        return 'معهد الجيوفيزياء — طهران';
      case 'turkey':
        return 'رئاسة الشؤون الدينية التركية';
      case 'dubai':
        return 'دبي';
      case 'kuwait':
        return 'الكويت';
      case 'qatar':
        return 'قطر';
      case 'singapore':
        return 'سنغافورة';
      case 'north_america':
        return 'أمريكا الشمالية (ISNA)';
      case 'moonsighting':
        return 'لجنة تحري الهلال';
      case 'custom':
        return 'مخصص (زوايا يدوية)';
    }
  }
  switch (method) {
    case 'algeria':
      return 'Algeria – Ministry of Religious Affairs (Fajr 18°, Isha 17°)';
    case 'mwl':
      return 'Muslim World League (Fajr 18°, Isha 17°)';
    case 'egyptian':
      return 'Egyptian General Authority of Survey';
    case 'makkah':
      return 'Umm al-Qura University, Makkah';
    case 'karachi':
      return 'University of Islamic Sciences, Karachi';
    case 'tehran':
      return 'Institute of Geophysics, University of Tehran';
    case 'turkey':
      return 'Diyanet İşleri Başkanlığı, Turkey';
    case 'dubai':
      return 'Dubai';
    case 'kuwait':
      return 'Kuwait';
    case 'qatar':
      return 'Qatar';
    case 'singapore':
      return 'Singapore (MUIS)';
    case 'north_america':
      return 'Islamic Society of North America (ISNA)';
    case 'moonsighting':
      return 'Moonsighting Committee';
    case 'custom':
      return 'Custom angles';
  }
}

export function buildCalculationParameters(settings: PrayerSettings): CalculationParameters {
  let params: CalculationParameters;
  switch (settings.method) {
    case 'algeria':
      // Algerian Ministry of Religious Affairs & Endowments: Fajr 18°, Isha 17°
      params = new CalculationParameters('Other', 18, 17);
      break;
    case 'mwl':
      params = CalculationMethod.MuslimWorldLeague();
      break;
    case 'egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'makkah':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'tehran':
      params = CalculationMethod.Tehran();
      break;
    case 'turkey':
      params = CalculationMethod.Turkey();
      break;
    case 'dubai':
      params = CalculationMethod.Dubai();
      break;
    case 'kuwait':
      params = CalculationMethod.Kuwait();
      break;
    case 'qatar':
      params = CalculationMethod.Qatar();
      break;
    case 'singapore':
      params = CalculationMethod.Singapore();
      break;
    case 'north_america':
      params = CalculationMethod.NorthAmerica();
      break;
    case 'moonsighting':
      params = CalculationMethod.MoonsightingCommittee();
      break;
    case 'custom': {
      const fajr = Number.isFinite(settings.customFajrAngle)
        ? Math.max(5, Math.min(25, settings.customFajrAngle))
        : 18;
      const isha = Number.isFinite(settings.customIshaAngle)
        ? Math.max(5, Math.min(25, settings.customIshaAngle))
        : 17;
      params = new CalculationParameters('Other', fajr, isha);
      break;
    }
  }

  params.madhab = settings.asrSchool === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.adjustments = {
    fajr: Math.round(settings.adjustments?.fajr ?? 0),
    sunrise: Math.round(settings.adjustments?.sunrise ?? 0),
    dhuhr: Math.round(settings.adjustments?.dhuhr ?? 0),
    asr: Math.round(settings.adjustments?.asr ?? 0),
    maghrib: Math.round(settings.adjustments?.maghrib ?? 0),
    isha: Math.round(settings.adjustments?.isha ?? 0),
  };

  return params;
}

function dateToLocalMinutes(dt: Date): number {
  return dt.getHours() * 60 + dt.getMinutes();
}

function dateToTime24(dt: Date): string {
  return `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
}

export function computeDailyPrayerTimes(
  dateISO: string,
  settings: PrayerSettings
): DailyPrayerTimesResult | null {
  if (!settings.location) return null;
  const { latitude, longitude } = settings.location;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const dateObj = parseDateISO(dateISO);
  const coords = new Coordinates(latitude, longitude);
  const params = buildCalculationParameters(settings);
  const pt = new PrayerTimes(coords, dateObj, params);

  const times: Record<PrayerName, Date> = {
    fajr: pt.fajr,
    sunrise: pt.sunrise,
    dhuhr: pt.dhuhr,
    asr: pt.asr,
    maghrib: pt.maghrib,
    isha: pt.isha,
  };

  const times24: Record<PrayerName, string> = {
    fajr: dateToTime24(pt.fajr),
    sunrise: dateToTime24(pt.sunrise),
    dhuhr: dateToTime24(pt.dhuhr),
    asr: dateToTime24(pt.asr),
    maghrib: dateToTime24(pt.maghrib),
    isha: dateToTime24(pt.isha),
  };

  const minutes: Record<PrayerName, number> = {
    fajr: dateToLocalMinutes(pt.fajr),
    sunrise: dateToLocalMinutes(pt.sunrise),
    dhuhr: dateToLocalMinutes(pt.dhuhr),
    asr: dateToLocalMinutes(pt.asr),
    maghrib: dateToLocalMinutes(pt.maghrib),
    isha: dateToLocalMinutes(pt.isha),
  };

  return {
    dateISO,
    times,
    times24,
    minutes,
  };
}

export function resolvePrayerAnchorMinutes(
  anchor: PrayerAnchor | null | undefined,
  dateISO: string,
  settings: PrayerSettings
): number | null {
  if (!anchor) return null;
  const daily = computeDailyPrayerTimes(dateISO, settings);
  if (!daily) return null;
  const baseMin = daily.minutes[anchor.prayer];
  const offset = Math.max(0, Math.round(anchor.offsetMinutes || 0));
  const raw = anchor.relation === 'before' ? baseMin - offset : baseMin + offset;
  return Math.max(0, Math.min(23 * 60 + 59, raw));
}

export function resolvePrayerAnchorTime24(
  anchor: PrayerAnchor | null | undefined,
  dateISO: string,
  settings: PrayerSettings
): string | null {
  const mins = resolvePrayerAnchorMinutes(anchor, dateISO, settings);
  if (mins === null) return null;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

export function resolveTaskEffectiveTime24(
  task: Pick<Task, 'dueTime' | 'prayerAnchor'>,
  dateISO: string,
  settings: PrayerSettings,
  prayerFeatureEnabled: boolean = true
): string | null {
  if (prayerFeatureEnabled && task.prayerAnchor) {
    const resolved = resolvePrayerAnchorTime24(task.prayerAnchor, dateISO, settings);
    if (resolved) return resolved;
  }
  return task.dueTime ?? null;
}

export function resolveRoutineEffectiveTime24(
  routine: Pick<Routine, 'timeOfDay' | 'prayerAnchor'>,
  dateISO: string,
  settings: PrayerSettings,
  prayerFeatureEnabled: boolean = true
): string | null {
  if (prayerFeatureEnabled && routine.prayerAnchor) {
    const resolved = resolvePrayerAnchorTime24(routine.prayerAnchor, dateISO, settings);
    if (resolved) return resolved;
  }
  return routine.timeOfDay ?? null;
}

export function formatPrayerAnchorLabel(anchor: PrayerAnchor, lang: Language): string {
  const prayerLabel = getPrayerLabel(anchor.prayer, lang);
  const rel =
    lang === 'ar'
      ? anchor.relation === 'before'
        ? 'قبل'
        : 'بعد'
      : anchor.relation === 'before'
        ? 'Before'
        : 'After';
  const offset = Math.max(0, Math.round(anchor.offsetMinutes || 0));
  if (offset === 0) {
    return `${rel} ${prayerLabel}`;
  }
  if (lang === 'ar') {
    const sign = anchor.relation === 'before' ? '−' : '+';
    return `${rel} ${prayerLabel} (${sign}${offset} د)`;
  }
  const sign = anchor.relation === 'before' ? '-' : '+';
  return `${rel} ${prayerLabel} (${sign}${offset}m)`;
}

export function getNextPrayerInfo(
  now: Date,
  settings: PrayerSettings
): NextPrayerInfo | null {
  if (!settings.location) return null;
  const todayISO = formatDateISO(now);
  const todayTimes = computeDailyPrayerTimes(todayISO, settings);
  if (!todayTimes) return null;

  const nowMs = now.getTime();
  for (const prayer of PRAYER_ORDER) {
    const dt = todayTimes.times[prayer];
    if (dt.getTime() > nowMs) {
      return {
        prayer,
        dateISO: todayISO,
        time: dt,
        time24: todayTimes.times24[prayer],
        remainingMs: dt.getTime() - nowMs,
        todayTimes,
      };
    }
  }

  // After Isha -> tomorrow's Fajr
  const tomorrowISO = addDaysISO(todayISO, 1);
  const tomorrowTimes = computeDailyPrayerTimes(tomorrowISO, settings);
  if (!tomorrowTimes) return null;
  const fajrDt = tomorrowTimes.times.fajr;
  return {
    prayer: 'fajr',
    dateISO: tomorrowISO,
    time: fajrDt,
    time24: tomorrowTimes.times24.fajr,
    remainingMs: Math.max(0, fajrDt.getTime() - nowMs),
    todayTimes,
  };
}

export function formatCountdownDuration(remainingMs: number, lang: Language): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return lang === 'ar'
      ? `${hours}س ${pad2(minutes)}د`
      : `${hours}h ${pad2(minutes)}m`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function buildRollingPrayerNotifications(
  now: Date,
  daysCount: number,
  settings: PrayerSettings
): ScheduledPrayerNotification[] {
  if (!settings.location || !settings.notificationsEnabled) return [];
  const startISO = formatDateISO(now);
  const nowMs = now.getTime();
  const leadMinutes = Math.max(0, Math.min(60, Math.round(settings.notificationMinutesBefore || 0)));
  const items: ScheduledPrayerNotification[] = [];

  for (let d = 0; d < daysCount; d += 1) {
    const dateISO = addDaysISO(startISO, d);
    const daily = computeDailyPrayerTimes(dateISO, settings);
    if (!daily) continue;
    for (const prayer of PRAYER_ORDER) {
      if (!settings.enabledPrayerNotifications?.[prayer]) continue;
      const prayerTime = daily.times[prayer];
      const triggerAtMs = prayerTime.getTime() - leadMinutes * 60 * 1000;
      if (triggerAtMs <= nowMs) continue;
      items.push({
        id: `prayer_${dateISO}_${prayer}`,
        dateISO,
        prayer,
        prayerTime24: daily.times24[prayer],
        triggerAtMs,
        minutesBefore: leadMinutes,
      });
    }
  }

  return items;
}
