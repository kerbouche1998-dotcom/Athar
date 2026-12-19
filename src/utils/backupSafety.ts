import type { BackupSafetySettings } from '../types';
import { diffDaysISO, formatDateISO, getTodayISO } from './dates';

export interface BackupSafetyStatus {
  daysSinceBackup: number | null;
  isNeverBackedUp: boolean;
  isOverdueWarning: boolean;
  isWeeklyReminderDay: boolean;
  shouldShowBanner: boolean;
}

export function computeBackupSafetyStatus(
  settings: BackupSafetySettings,
  now: Date = new Date(),
  todayISO: string = getTodayISO(now)
): BackupSafetyStatus {
  let daysSinceBackup: number | null = null;
  if (settings.lastBackupAt) {
    const dt = new Date(settings.lastBackupAt);
    if (!Number.isNaN(dt.getTime())) {
      const backupDateISO = formatDateISO(dt);
      daysSinceBackup = Math.max(0, diffDaysISO(backupDateISO, todayISO));
    }
  }

  const isNeverBackedUp = daysSinceBackup === null;
  const warnAfter = Math.max(1, settings.warnAfterDays || 7);
  const isOverdueWarning = daysSinceBackup === null || daysSinceBackup >= warnAfter;
  const isWeeklyReminderDay =
    settings.reminderEnabled && now.getDay() === settings.reminderWeekday;

  const alreadyBackedUpToday = daysSinceBackup === 0;
  const dismissedToday = settings.dismissedBannerDateISO === todayISO;

  const shouldShowBanner =
    !alreadyBackedUpToday &&
    !dismissedToday &&
    ((isWeeklyReminderDay && settings.reminderEnabled) ||
      (!isNeverBackedUp && daysSinceBackup !== null && daysSinceBackup >= warnAfter));

  return {
    daysSinceBackup,
    isNeverBackedUp,
    isOverdueWarning,
    isWeeklyReminderDay,
    shouldShowBanner,
  };
}
