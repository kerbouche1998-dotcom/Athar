import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { AtharData, Sound, uid } from './model';
import { BackupPreview, exceedsBackupSizeLimit, maxBackupBytes, parseBackup, revalidatePreview, validateData } from './backupIntegrity';

export { validateData } from './backupIntegrity';
export type { BackupPreview, BackupSummary, ImportMode } from './backupIntegrity';

function audioExtension(name: string): string {
  const extension = name.match(/\.(mp3|wav|ogg|m4a|aac|flac)$/i)?.[1].toLowerCase();
  return extension ? `.${extension}` : '.mp3';
}
function audioMime(name: string): string {
  const extension = audioExtension(name);
  return extension === '.wav' ? 'audio/wav' : extension === '.ogg' ? 'audio/ogg' : extension === '.m4a' ? 'audio/mp4' : extension === '.aac' ? 'audio/aac' : extension === '.flac' ? 'audio/flac' : 'audio/mpeg';
}
export async function exportBackup(data: AtharData): Promise<void> {
  const validated = validateData(data);
  const audioFiles: { id: string; base64: string }[] = [];
  for (const sound of validated.sounds) {
    if (Platform.OS === 'web') {
      const match = sound.uri.match(/^data:audio\/[^;,]+;base64,([A-Za-z0-9+/=]+)$/);
      if (match) audioFiles.push({ id: sound.id, base64: match[1] });
      continue;
    }
    const info = await FileSystem.getInfoAsync(sound.uri);
    if (!info.exists || info.isDirectory) throw new Error(`ملف الصوت «${sound.name}» مفقود. أعد اختياره قبل النسخ.`);
    if (info.size > 8 * 1024 * 1024) throw new Error(`ملف الصوت «${sound.name}» أكبر من حد النسخ الآمن.`);
    audioFiles.push({ id: sound.id, base64: await FileSystem.readAsStringAsync(sound.uri, { encoding: FileSystem.EncodingType.Base64 }) });
  }
  const exportedAt = new Date().toISOString();
  const text = JSON.stringify({
    app: 'Athar', version: 1, exportedAt,
    summary: { tasks: validated.tasks.length, spaces: validated.spaces.length, patterns: validated.patterns.length, sounds: validated.sounds.length },
    data: validated, audioFiles,
  }, null, 2);
  if (exceedsBackupSizeLimit(text)) throw new Error('حجم النسخة يتجاوز 40 ميغابايت.');
  // Confirm that exported backups pass the very same import checks.
  parseBackup(text);
  const name = `Athar-${exportedAt.slice(0, 10)}.json`;
  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') throw new Error('تصدير النسخة متاح عند فتح أثر في المتصفح.');
    const blob = new Blob([text], { type: 'application/json' });
    if (blob.size > maxBackupBytes) throw new Error('حجم النسخة يتجاوز 40 ميغابايت.');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = name; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  if (!FileSystem.cacheDirectory) throw new Error('تعذّر الوصول إلى مجلد النسخ المؤقت.');
  const uri = FileSystem.cacheDirectory + name;
  await FileSystem.writeAsStringAsync(uri, text);
  if (!await Sharing.isAvailableAsync()) throw new Error('المشاركة غير متاحة على هذا الجهاز.');
  await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'نسخة أثر الاحتياطية' });
}

export async function pickBackup(): Promise<BackupPreview | null> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain'], copyToCacheDirectory: true });
  if (result.canceled) return null;
  const file = result.assets[0];
  if (!file) throw new Error('لم يتم اختيار ملف نسخة أثر.');
  if (file.size !== undefined && file.size > maxBackupBytes) throw new Error('حجم النسخة أكبر من 40 ميغابايت. بياناتك لم تتغير.');
  let text: string;
  if (Platform.OS === 'web') {
    const response = await fetch(file.uri);
    if (!response.ok) throw new Error('تعذّرت قراءة ملف النسخة. بياناتك لم تتغير.');
    const blob = await response.blob();
    if (blob.size > maxBackupBytes) throw new Error('حجم النسخة أكبر من 40 ميغابايت. بياناتك لم تتغير.');
    text = await blob.text();
  } else {
    const info = await FileSystem.getInfoAsync(file.uri);
    if (!info.exists || info.isDirectory) throw new Error('ملف النسخة غير قابل للقراءة. بياناتك لم تتغير.');
    if (info.size > maxBackupBytes) throw new Error('حجم النسخة أكبر من 40 ميغابايت. بياناتك لم تتغير.');
    text = await FileSystem.readAsStringAsync(file.uri);
  }
  return parseBackup(text);
}

/** Missing payloads are never replaced by untrusted paths from another device. */
export async function materializeBackup(preview: BackupPreview, existingSounds: readonly Sound[] = []): Promise<AtharData> {
  const checked = revalidatePreview(preview);
  const existing = new Map(existingSounds.map(sound => [sound.id, sound]));
  const payloads = new Map(checked.audioFiles.map(audio => [audio.id, audio.base64]));
  const sounds: Sound[] = [];
  const created: string[] = [];
  let directory: string | null = null;
  try {
    for (const sound of checked.data.sounds) {
      const local = existing.get(sound.id);
      if (local) { sounds.push(local); continue; }
      const payload = payloads.get(sound.id);
      if (!payload) continue;
      if (Platform.OS === 'web') {
        sounds.push({ ...sound, uri: `data:${audioMime(sound.name)};base64,${payload}` });
        continue;
      }
      if (!directory) {
        if (!FileSystem.documentDirectory) throw new Error('تعذّر الوصول إلى مجلد أصوات أثر. لم تتغير بياناتك.');
        directory = FileSystem.documentDirectory + 'athar-sounds/';
        await FileSystem.makeDirectoryAsync(directory, { intermediates: true });
      }
      const uri: string = directory + `restored-${uid()}${audioExtension(sound.name)}`;
      created.push(uri);
      await FileSystem.writeAsStringAsync(uri, payload, { encoding: FileSystem.EncodingType.Base64 });
      const info = await FileSystem.getInfoAsync(uri);
      if (!info.exists || info.isDirectory || info.size === 0) throw new Error('تعذّر استعادة أحد ملفات الصوت. لم تتغير بياناتك.');
      sounds.push({ ...sound, uri });
    }
    const availableIds = new Set(sounds.map(sound => sound.id));
    const settings = { ...checked.data.settings, soundId: checked.data.settings.soundId === 'default' || availableIds.has(checked.data.settings.soundId) ? checked.data.settings.soundId : 'default' };
    // A notification ID belongs to the source device, not this import.
    const tasks = checked.data.tasks.map(task => {
      const { notificationId: _notificationId, ...portable } = task;
      return portable;
    });
    return validateData({ ...checked.data, tasks, sounds, settings });
  } catch (error) {
    await Promise.all(created.map(uri => FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined)));
    throw error;
  }
}
