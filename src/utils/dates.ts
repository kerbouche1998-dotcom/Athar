import type { Language } from '../types';

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function parseDateISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function getTodayISO(now: Date = new Date()): string {
  return formatDateISO(now);
}

export function addDaysISO(iso: string, days: number): string {
  const dt = parseDateISO(iso);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function addMonthsISO(iso: string, months: number, targetDay?: number): string {
  const dt = parseDateISO(iso);
  const desiredDay = targetDay ?? dt.getDate();
  dt.setDate(1);
  dt.setMonth(dt.getMonth() + months);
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
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const period =
    lang === 'ar' ? (h >= 12 ? 'م' : 'ص') : h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${pad2(m)} ${period}`;
}

export function formatWeekdayHeader(iso: string, lang: Language): string {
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
