import type { RecurrenceRule } from '../types';
import { addDaysISO, addMonthsISO, getTodayISO, isValidDateISO, parseDateISO } from './dates';

/**
 * Calculates the next due date (YYYY-MM-DD) for a recurring task when completed.
 */
export function computeNextOccurrence(
  currentDueDate: string | null,
  rule: RecurrenceRule,
  completionDateISO: string = getTodayISO()
): string {
  const interval = Math.max(1, Math.floor(rule.interval || 1));
  const safeCompletion = isValidDateISO(completionDateISO) ? completionDateISO : getTodayISO();

  if (rule.type === 'after_completion') {
    const unit = rule.customUnit ?? 'days';
    if (unit === 'days') return addDaysISO(safeCompletion, interval);
    if (unit === 'weeks') return addDaysISO(safeCompletion, interval * 7);
    return addMonthsISO(safeCompletion, interval);
  }

  const base = currentDueDate && isValidDateISO(currentDueDate) ? currentDueDate : safeCompletion;

  if (rule.type === 'daily') {
    return addDaysISO(base, interval);
  }

  if (rule.type === 'weekly') {
    const weekdays = (rule.weekdays ?? [])
      .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
      .slice()
      .sort((a, b) => a - b);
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
    const desiredDay =
      rule.monthDay !== undefined ? rule.monthDay : parseDateISO(base).getDate();
    return addMonthsISO(base, interval, desiredDay);
  }

  // custom
  const unit = rule.customUnit ?? 'days';
  if (unit === 'days') return addDaysISO(base, interval);
  if (unit === 'weeks') return addDaysISO(base, interval * 7);
  const desiredDay =
    rule.monthDay !== undefined ? rule.monthDay : parseDateISO(base).getDate();
  return addMonthsISO(base, interval, desiredDay);
}

export function isRecurrencePastEndDate(
  nextDueDateISO: string,
  rule: RecurrenceRule | null | undefined
): boolean {
  if (!rule?.endDate || !isValidDateISO(rule.endDate)) return false;
  return nextDueDateISO > rule.endDate;
}
