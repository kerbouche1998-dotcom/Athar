import type { Language } from '../types';

const DATE_ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function isValidDateISO(iso: unknown): iso is string {
  if (typeof iso !== 'string') return false;
  const match = DATE_ISO_RE.exec(iso);
  if (!match) return false;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1900 || y > 2200 || m < 1 || m > 12 || d < 1 || d > 31) return false;
  const probe = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return (
    probe.getUTCFullYear() === y &&
    probe.getUTCMonth() === m - 1 &&
    probe.getUTCDate() === d
  );
}

export function formatDateISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateISO(iso: string): Date {
  if (typeof iso !== 'string') return new Date();
  const parts = iso.split('-').map(Number);
  const y = parts[0];
  const m = parts[1];
  const d = parts[2];
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0, 0);
  }
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function getTodayISO(now: Date = new Date()): string {
  return formatDateISO(now);
}

export function getEffectiveTodayISO(
  dayStartsAt: string = '00:00',
  now: Date = new Date()
): string {
  const rawHour = typeof dayStartsAt === 'string' ? Number(dayStartsAt.split(':')[0]) : 0;
  const startHour = Number.isFinite(rawHour) ? Math.max(0, Math.min(23, Math.floor(rawHour))) : 0;
  const baseISO = formatDateISO(now);
  if (startHour > 0 && now.getHours() < startHour) {
    return addDaysISO(baseISO, -1);
  }
  return baseISO;
}

/**
 * Converts an ISO timestamp (e.g. completedAt) into the user's LOCAL YYYY-MM-DD calendar date,
 * optionally accounting for the "day starts at" setting. Never uses UTC string slicing.
 */
export function toLocalDateISO(
  isoTimestamp: string | null | undefined,
  dayStartsAt: string = '00:00'
): string | null {
  if (!isoTimestamp || typeof isoTimestamp !== 'string') return null;
  if (isValidDateISO(isoTimestamp)) return isoTimestamp;
  const dt = new Date(isoTimestamp);
  if (Number.isNaN(dt.getTime())) return null;
  return getEffectiveTodayISO(dayStartsAt, dt);
}

export function addDaysISO(iso: string, days: number): string {
  const safeDays = Number.isFinite(days) ? Math.round(days) : 0;
  const dt = parseDateISO(iso);
  dt.setDate(dt.getDate() + safeDays);
  return formatDateISO(dt);
}

export function diffDaysISO(fromISO: string, toISO: string): number {
  const a = parseDateISO(fromISO);
  const b = parseDateISO(toISO);
  const utcA = Date.UTC(a.getFullYear(), a.getMonth(), a.getDate());
  const utcB = Date.UTC(b.getFullYear(), b.getMonth(), b.getDate());
  const msPerDay = 24 * 60 * 60 * 1000;
  return Math.round((utcB - utcA) / msPerDay);
}

export function addMonthsISO(iso: string, months: number, targetDay?: number): string {
  const dt = parseDateISO(iso);
  const desiredDay =
    typeof targetDay === 'number' && Number.isFinite(targetDay)
      ? Math.max(1, Math.min(31, Math.floor(targetDay)))
      : dt.getDate();
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + (Number.isFinite(months) ? Math.round(months) : 0));
  const maxDay = new Date(dt.getFullYear(), dt.getMonth() + 1, 0).getDate();
  dt.setDate(Math.min(desiredDay, maxDay));
  return formatDateISO(dt);
}

export function getStartOfWeekISO(iso: string, weekStartDay: 0 | 1 | 5 | 6): string {
  const dt = parseDateISO(iso);
  const current = dt.getDay();
  const diff = (current - weekStartDay + 7) % 7;
  dt.setDate(dt.getDate() - diff);
  return formatDateISO(dt);
}

export function getWeekDatesISO(iso: string, weekStartDay: 0 | 1 | 5 | 6): string[] {
  const start = getStartOfWeekISO(iso, weekStartDay);
  return Array.from({ length: 7 }, (_, i) => addDaysISO(start, i));
}

export function getMonthGridISO(year: number, month0: number, weekStartDay: 0 | 1 | 5 | 6): string[] {
  const firstDay = new Date(year, month0, 1, 12, 0, 0);
  const firstISO = formatDateISO(firstDay);
  const gridStart = getStartOfWeekISO(firstISO, weekStartDay);
  return Array.from({ length: 42 }, (_, i) => addDaysISO(gridStart, i));
}

export function formatHijriDate(iso: string, lang: Language): string {
  if (!isValidDateISO(iso)) return '';
  try {
    const dt = parseDateISO(iso);
    const locale = lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-US-u-ca-islamic-umalqura';
    return new Intl.DateTimeFormat(locale, {
      day: 'numeric',
      month: 'short',
    }).format(dt);
  } catch {
    return '';
  }
}

export function formatGregorianDate(iso: string, lang: Language): string {
  if (!isValidDateISO(iso)) return iso || '';
  const dt = parseDateISO(iso);
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'short',
  }).format(dt);
}

export function formatDisplayDate(
  iso: string | null,
  lang: Language,
  useHijri: boolean,
  todayISO: string = getTodayISO()
): string {
  if (!iso) return '';
  if (!isValidDateISO(iso)) return iso;
  if (iso === todayISO) return lang === 'ar' ? 'اليوم' : 'Today';
  if (iso === addDaysISO(todayISO, 1)) return lang === 'ar' ? 'غداً' : 'Tomorrow';
  if (iso === addDaysISO(todayISO, -1)) return lang === 'ar' ? 'أمس' : 'Yesterday';

  const greg = formatGregorianDate(iso, lang);
  if (useHijri) {
    const hijri = formatHijriDate(iso, lang);
    return hijri ? `${hijri} · ${greg}` : greg;
  }
  return greg;
}

export function formatTimeDisplay(time24: string | null, lang: Language): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return time24;
  const period =
    lang === 'ar' ? (h >= 12 ? 'م' : 'ص') : h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${period}`;
}

export function formatWeekdayHeader(iso: string, lang: Language): string {
  if (!isValidDateISO(iso)) return '';
  const dt = parseDateISO(iso);
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(dt);
}

export function formatMonthTitle(year: number, month0: number, lang: Language, useHijri: boolean): string {
  const dt = new Date(year, month0, 15, 12, 0, 0);
  const locale = lang === 'ar' ? 'ar-EG' : 'en-US';
  const greg = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(dt);
  if (!useHijri) return greg;
  try {
    const hLocale = lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura' : 'en-US-u-ca-islamic-umalqura';
    const hijri = new Intl.DateTimeFormat(hLocale, { month: 'long', year: 'numeric' }).format(dt);
    return `${hijri} / ${greg}`;
  } catch {
    return greg;
  }
}
