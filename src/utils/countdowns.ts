import type { CountdownItem, Language } from '../types';
import { diffDaysISO, getTodayISO } from './dates';

export interface CountdownComputation {
  diffDays: number; // targetDate - todayISO
  absDays: number;
  state: 'upcoming' | 'today' | 'passed' | 'since';
  numberText: string;
  caption: string;
}

export function computeCountdownDelta(
  item: Pick<CountdownItem, 'targetDate' | 'direction'>,
  todayISO: string = getTodayISO(),
  lang: Language = 'ar'
): CountdownComputation {
  const diffDays = diffDaysISO(todayISO, item.targetDate);
  const absDays = Math.abs(diffDays);

  if (diffDays === 0) {
    return {
      diffDays: 0,
      absDays: 0,
      state: 'today',
      numberText: '0',
      caption: lang === 'ar' ? 'اليوم!' : 'Today!',
    };
  }

  if (item.direction === 'countup') {
    if (diffDays < 0) {
      return {
        diffDays,
        absDays,
        state: 'since',
        numberText: String(absDays),
        caption:
          lang === 'ar'
            ? absDays === 1
              ? 'مضى يوم واحد'
              : absDays === 2
                ? 'مضى يومان'
                : absDays <= 10
                  ? `منذ ${absDays} أيام`
                  : `منذ ${absDays} يوماً`
            : absDays === 1
              ? '1 day since'
              : `${absDays} days since`,
      };
    }
    // Countup item whose target date is still in the future
    return {
      diffDays,
      absDays,
      state: 'upcoming',
      numberText: String(absDays),
      caption:
        lang === 'ar'
          ? absDays === 1
            ? 'بقي يوم واحد'
            : absDays === 2
              ? 'بقي يومان'
              : absDays <= 10
                ? `بقي ${absDays} أيام`
                : `بقي ${absDays} يوماً`
          : absDays === 1
            ? '1 day left'
            : `${absDays} days left`,
    };
  }

  // direction === 'countdown'
  if (diffDays > 0) {
    return {
      diffDays,
      absDays,
      state: 'upcoming',
      numberText: String(absDays),
      caption:
        lang === 'ar'
          ? absDays === 1
            ? 'بقي يوم واحد'
            : absDays === 2
              ? 'بقي يومان'
              : absDays <= 10
                ? `بقي ${absDays} أيام`
                : `بقي ${absDays} يوماً`
          : absDays === 1
            ? '1 day left'
            : `${absDays} days left`,
    };
  }

  // targetDate passed on a countdown -> automatically shows elapsed days since
  return {
    diffDays,
    absDays,
    state: 'passed',
    numberText: String(absDays),
    caption:
      lang === 'ar'
        ? absDays === 1
          ? 'مضى يوم واحد'
          : absDays === 2
            ? 'مضى يومان'
            : absDays <= 10
              ? `مضى ${absDays} أيام`
              : `مضى ${absDays} يوماً`
        : absDays === 1
          ? '1 day ago'
          : `${absDays} days ago`,
  };
}

export function sortCountdownsForDisplay(
  items: CountdownItem[],
  todayISO: string = getTodayISO()
): CountdownItem[] {
  return [...items].sort((a, b) => {
    const da = diffDaysISO(todayISO, a.targetDate);
    const db = diffDaysISO(todayISO, b.targetDate);
    const aUpcoming = da >= 0 ? 0 : 1;
    const bUpcoming = db >= 0 ? 0 : 1;
    if (aUpcoming !== bUpcoming) return aUpcoming - bUpcoming;
    if (aUpcoming === 0) return da - db;
    return Math.abs(da) - Math.abs(db);
  });
}
