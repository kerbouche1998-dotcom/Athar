import type { RecurrenceRule } from '../types';
import { addDaysISO, addMonthsISO, getTodayISO, parseDateISO } from './dates';

/**
 * Calculates the next due date (YYYY-MM-DD) for a recurring task when completed.
 */
export function computeNextOccurrence(
  currentDueDate: string | null,
  rule: RecurrenceRule,
  completionDateISO: string = getTodayISO()
): string {
  const interval = Math.max(1, rule.interval || 1);

  if (rule.type === 'after_completion') {
    const unit = rule.customUnit ?? 'days';
    if (unit === 'days') return addDaysISO(completionDateISO, interval);
    if (unit === 'weeks') return addDaysISO(completionDateISO, interval * 7);
    return addMonthsISO(completionDateISO, interval);
  }

  const base = currentDueDate ?? completionDateISO;

  if (rule.type === 'daily') {
    return addDaysISO(base, interval);
  }

  if (rule.type === 'weekly') {
    const weekdays = (rule.weekdays ?? []).slice().sort((a, b) => a - b);
    if (weekdays.length === 0) {
      return addDaysISO(base, interval * 7);
    }
    const baseDate = parseDateISO(base);
    const currentDay = baseDate.getDay();
    // Look for next matching weekday in the same week
    const nextInSameWeek = weekdays.find((d) => d > currentDay);
    if (nextInSameWeek !== undefined) {
      return addDaysISO(base, nextInSameWeek - currentDay);
    }
    // Otherwise jump `interval` weeks to the first matching weekday
    const firstTarget = weekdays[0];
    const daysUntilEndOfWeek = 7 - currentDay;
    const extraWeeks = (interval - 1) * 7;
    return addDaysISO(base, daysUntilEndOfWeek + extraWeeks + firstTarget);
  }

  if (rule.type === 'monthly') {
    return addMonthsISO(base, interval, rule.monthDay);
  }

  // custom
  const unit = rule.customUnit ?? 'days';
  if (unit === 'days') return addDaysISO(base, interval);
  if (unit === 'weeks') return addDaysISO(base, interval * 7);
  return addMonthsISO(base, interval, rule.monthDay);
}
