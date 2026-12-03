import { Platform, Linking } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as Notifications from 'expo-notifications';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import { Sound, Task, uid } from './model';

export interface NotificationPermission {
  status: 'granted' | 'denied' | 'undetermined' | 'unavailable';
  canAskAgain: boolean;
}
export type SoundPlaybackResult = 'custom' | 'default' | 'unavailable';

export async function authenticate(): Promise<boolean> {
  if (Platform.OS === 'web') throw new Error('قفل أثر متاح في تطبيق أندرويد، وليس معاينة المتصفح.');
  const result = await LocalAuthentication.authenticateAsync({ promptMessage: 'أثر — افتح مساحتك الخاصة', fallbackLabel: 'استخدام قفل الجهاز', cancelLabel: 'إلغاء', disableDeviceFallback: false });
  return result.success;
}
async function prepareNotificationChannel(): Promise<void> {
  // Android 13+ requires a channel before the POST_NOTIFICATIONS runtime prompt.
  if (Platform.OS === 'android') await Notifications.setNotificationChannelAsync('athar', { name: 'تنبيهات أثر', importance: Notifications.AndroidImportance.HIGH, sound: 'default' });
}
export async function getNotificationPermission(): Promise<NotificationPermission> {
  if (Platform.OS === 'web') return { status: 'unavailable', canAskAgain: false };
  const result = await Notifications.getPermissionsAsync();
  return { status: result.granted ? 'granted' : result.status === Notifications.PermissionStatus.DENIED ? 'denied' : 'undetermined', canAskAgain: result.canAskAgain };
}
export async function requestNotifications(): Promise<boolean> {
  if (Platform.OS === 'web') throw new Error('التنبيهات المحلية متاحة في نسخة أندرويد.');
  await prepareNotificationChannel();
  const permission = await getNotificationPermission();
  if (permission.status === 'granted') return true;
  if (!permission.canAskAgain) return false;
  const result = await Notifications.requestPermissionsAsync();
  return result.granted;
}
export async function openNotificationSettings(): Promise<void> {
  if (Platform.OS === 'web') throw new Error('إعدادات أذونات التنبيه متاحة على الجهاز.');
  await Linking.openSettings();
}
export async function syncNotifications(tasks: Task[], enabled: boolean): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!enabled) { await Notifications.cancelAllScheduledNotificationsAsync(); return; }
  await prepareNotificationChannel();
  let permission = await getNotificationPermission();
  // Ask once for an undecided permission, not repeatedly after a denial.
  if (permission.status === 'undetermined' && permission.canAskAgain) {
    await requestNotifications();
    permission = await getNotificationPermission();
  }
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (permission.status !== 'granted') return;
  const now = Date.now();
  const upcoming = tasks.filter(t => !t.done && !t.deletedAt && t.due && Date.parse(t.due) > now && (!t.deferredUntil || Date.parse(t.deferredUntil) <= Date.parse(t.due))).sort((a, b) => Date.parse(a.due!) - Date.parse(b.due!)).slice(0, 60);
  for (const task of upcoming) {
    // Runtime-imported files cannot reliably be channel sounds in Expo Android.
    // Always use the system sound: a missing custom file never blocks a task alarm.
    await Notifications.scheduleNotificationAsync({ content: { title: 'أثر — حان وقت خطوتك', body: task.title, sound: 'default' }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(task.due!), channelId: 'athar' } });
  }
}
/** Existence AND readability are checked before attempting custom audio playback. */
export async function isSoundReadable(uri: string): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const info = await FileSystem.getInfoAsync(uri);
    if (!info.exists || info.isDirectory || typeof info.size !== 'number' || info.size <= 0 || info.size > 8 * 1024 * 1024) return false;
    const probe = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64, position: 0, length: 16 });
    return probe.length > 0;
  } catch { return false; }
}
export async function pickSound(): Promise<Sound | null> {
  if (Platform.OS === 'web') throw new Error('استيراد الصوت الدائم متاح على أندرويد.');
  const result = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (!asset) throw new Error('لم يتم اختيار ملف صوتي.');
  if (asset.size !== undefined && asset.size > 8 * 1024 * 1024) throw new Error('اختر صوتاً أصغر من 8 ميغابايت.');
  if (!FileSystem.documentDirectory) throw new Error('تعذّر فتح مجلد أصوات أثر.');
  const directory = FileSystem.documentDirectory + 'athar-sounds/';
  await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
  const id = uid();
  const uri = directory + id + '-' + asset.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  try {
    await FileSystem.copyAsync({ from: asset.uri, to: uri });
    if (!await isSoundReadable(uri)) throw new Error('ملف الصوت غير قابل للقراءة. اختر ملفاً صوتياً آخر.');
    return { id, name: asset.name, uri };
  } catch (error) {
    await FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
    throw error;
  }
}
async function playDefaultSound(): Promise<SoundPlaybackResult> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    const permission = await getNotificationPermission();
    if (permission.status === 'granted') {
      await prepareNotificationChannel();
      await Notifications.scheduleNotificationAsync({ content: { title: 'أثر — تنبيه التركيز', body: 'حان وقت خطوتك التالية.', sound: 'default' }, trigger: Platform.OS === 'android' ? { channelId: 'athar' } : null });
      return 'default';
    }
  } catch { /* A denied permission or unavailable native service must never crash playback. */ }
  await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  return 'unavailable';
}
export async function playSound(uri?: string): Promise<SoundPlaybackResult> {
  if (!uri || !await isSoundReadable(uri)) return playDefaultSound();
  let sound: Audio.Sound | null = null;
  let cleanupTimer: ReturnType<typeof setTimeout> | null = null;
  let released = false;
  let fallbackResult: Promise<SoundPlaybackResult> | null = null;
  const cleanup = async (): Promise<void> => {
    if (released) return;
    released = true;
    if (cleanupTimer) clearTimeout(cleanupTimer);
    await sound?.unloadAsync().catch(() => undefined);
  };
  const fallback = (): Promise<SoundPlaybackResult> => {
    if (!fallbackResult) fallbackResult = cleanup().then(() => playDefaultSound());
    return fallbackResult;
  };
  try {
    const created = await Audio.Sound.createAsync({ uri }, { shouldPlay: false });
    sound = created.sound;
    sound.setOnPlaybackStatusUpdate(status => {
      if (status.isLoaded && status.didJustFinish) void cleanup();
      else if (!status.isLoaded && status.error) { void fallback().catch(() => undefined); }
    });
    // Bound resource lifetime even for corrupt files or players that never report completion.
    cleanupTimer = setTimeout(() => { void cleanup(); }, 120000);
    await sound.playAsync();
    return 'custom';
  } catch {
    return fallback();
  }
}
