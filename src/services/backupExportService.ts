import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { exportDatabasePayload } from '../db/database';
import { useSettingsStore } from '../store/useSettingsStore';
import { getTodayISO } from '../utils/dates';
import { isNative } from '../utils/platform';

export async function exportAtharBackupFile(): Promise<{
  filename: string;
  method: 'native-share' | 'web-download';
}> {
  const settings = useSettingsStore.getState();
  const payload = await exportDatabasePayload({
    language: settings.language,
    theme: settings.theme,
    accentColor: settings.accentColor,
    fontSize: settings.fontSize,
    density: settings.density,
    weekStartDay: settings.weekStartDay,
    dayStartsAt: settings.dayStartsAt,
    useHijri: settings.useHijri,
    onboardingCompleted: settings.onboardingCompleted,
    hapticsEnabled: settings.hapticsEnabled,
    // Intentionally omit appLock PIN hash/salt so restoring after forgetting a PIN remains safe
    pomodoro: settings.pomodoro,
    dailyGoal: settings.dailyGoal,
    planning: settings.planning,
    featureFlags: settings.featureFlags,
    bottomTabs: settings.bottomTabs,
    todaySections: settings.todaySections,
    personalMottoText: settings.personalMottoText,
    swipeActions: settings.swipeActions,
    newTaskDefaults: settings.newTaskDefaults,
    priorityStyles: settings.priorityStyles,
    prayer: settings.prayer,
    backupSafety: settings.backupSafety,
    trashRetentionDays: settings.trashRetentionDays,
    accessibility: settings.accessibility,
    dismissedTips: settings.dismissedTips,
  });

  const filename = `athar-backup-${getTodayISO()}.json`;
  const jsonContent = JSON.stringify(payload, null, 2);

  if (isNative) {
    const writeRes = await Filesystem.writeFile({
      path: filename,
      data: jsonContent,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    let fileUri = writeRes.uri;
    if (!fileUri) {
      const uriRes = await Filesystem.getUri({
        path: filename,
        directory: Directory.Cache,
      });
      fileUri = uriRes.uri;
    }
    await Share.share({
      title: filename,
      text:
        settings.language === 'ar'
          ? 'نسخة احتياطية كاملة من تطبيق أثر'
          : 'Athar full JSON backup',
      url: fileUri,
      files: [fileUri],
      dialogTitle:
        settings.language === 'ar' ? 'حفظ أو مشاركة النسخة الاحتياطية' : 'Export Backup',
    });
    settings.markBackupCompleted();
    return { filename, method: 'native-share' };
  }

  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  settings.markBackupCompleted();
  return { filename, method: 'web-download' };
}
