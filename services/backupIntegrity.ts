import { AtharData, initialData } from './model';
import { validAccent } from './theme';

export type ImportMode = 'merge' | 'replace';
export interface BackupAudio { id: string; base64: string }
export interface BackupSummary {
  tasks: number;
  spaces: number;
  patterns: number;
  themes: number;
  settings: number;
  sounds: number;
  includedAudio: number;
  missingAudio: number;
}
export interface BackupPreview {
  data: AtharData;
  exportedAt: string;
  audioFiles: BackupAudio[];
  summary: BackupSummary;
  missingAudioNames: string[];
}
export const maxBackupBytes = 40 * 1024 * 1024;
const maxAudioBytes = 8 * 1024 * 1024;
type JsonRecord = Record<string, unknown>;
const unsafeKeys = new Set(['__proto__', 'constructor', 'prototype']);

function fail(message: string): never { throw new Error(`${message} لم تتغير بيانات أثر الحالية.`); }
function safeJsonEntry(key: string, entry: unknown): unknown {
  if (unsafeKeys.has(key)) fail('تحتوي النسخة على مفاتيح غير آمنة.');
  return entry;
}
/** Count UTF-8 bytes without requiring TextEncoder on Android. Stop at the limit. */
export function exceedsBackupSizeLimit(value: string): boolean {
  if (value.length > maxBackupBytes) return true;
  let bytes = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length && value.charCodeAt(index + 1) >= 0xdc00 && value.charCodeAt(index + 1) <= 0xdfff) {
      bytes += 4;
      index += 1;
    } else bytes += 3;
    if (bytes > maxBackupBytes) return true;
  }
  return false;
}
function isRecord(value: unknown): value is JsonRecord {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function object(value: unknown, label: string): JsonRecord {
  if (!isRecord(value)) fail(`${label} غير سليمة.`);
  if (Object.keys(value).some(key => unsafeKeys.has(key))) fail('تحتوي النسخة على مفاتيح غير آمنة.');
  return value;
}
function records(value: unknown, label: string, maximum: number): JsonRecord[] {
  if (!Array.isArray(value) || value.length > maximum || !value.every(isRecord)) fail(`${label} غير سليمة أو تتجاوز حد الاستعادة الآمن.`);
  return value as JsonRecord[];
}
function id(value: unknown): value is string { return typeof value === 'string' && value.length > 0 && value.length <= 256; }
function text(value: unknown): value is string { return typeof value === 'string'; }
function finite(value: unknown): value is number { return typeof value === 'number' && Number.isFinite(value); }
function date(value: unknown): boolean { return value === null || (text(value) && value.length > 0 && Number.isFinite(Date.parse(value))); }
function oneOf(value: unknown, values: readonly string[]): boolean { return text(value) && values.includes(value); }
function unique(items: JsonRecord[], label: string): void {
  const seen = new Set<string>();
  for (const item of items) {
    if (!id(item.id) || seen.has(item.id)) fail(`معرّفات ${label} مفقودة أو مكررة.`);
    seen.add(item.id);
  }
}
function day(value: unknown): boolean {
  if (!text(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T12:00:00.000Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}
function days(value: unknown): boolean { return Array.isArray(value) && value.length <= 100000 && value.every(day); }
function safeClone(value: unknown): unknown {
  try {
    const serialized = JSON.stringify(value);
    if (!serialized) fail('محتوى النسخة غير صالح.');
    return JSON.parse(serialized, safeJsonEntry) as unknown;
  } catch (error) {
    if (error instanceof Error && error.message.includes('لم تتغير')) throw error;
    return fail('تعذّر التحقق من محتوى النسخة.');
  }
}

/** Validates the existing v1 schema; no storage key, migration, or schema changes. */
export function validateData(raw: unknown): AtharData {
  const root = object(raw, 'بنية البيانات');
  if (root.version !== 1) fail('إصدار بيانات النسخة غير مدعوم.');
  const tasks = records(root.tasks, 'المهام', 50000);
  const spaces = records(root.spaces, 'المساحات', 1000);
  const patterns = records(root.patterns, 'الأنماط', 1000);
  const sounds = records(root.sounds, 'الأصوات', 100);
  const settings = object(root.settings, 'الإعدادات');
  const themes = records(settings.savedThemes, 'الثيمات المحفوظة', 1000);
  unique(tasks, 'المهام'); unique(spaces, 'المساحات'); unique(patterns, 'الأنماط'); unique(sounds, 'الأصوات'); unique(themes, 'الثيمات');
  const owners = new Map<string, Set<string>>();
  for (const entry of spaces) {
    if (!text(entry.title) || !text(entry.color) || !/^#[0-9a-f]{6}$/i.test(entry.color) || !date(entry.deletedAt)) fail('بيانات مساحة غير سليمة.');
    const lists = records(entry.lists, 'القوائم الفرعية', 1000);
    const fields = records(entry.fields, 'حقول الجدول', 1000);
    unique(lists, 'القوائم'); unique(fields, 'الحقول');
    for (const list of lists) if (!text(list.title)) fail('اسم قائمة فرعية غير سليم.');
    for (const field of fields) {
      if (!text(field.name) || !oneOf(field.type, ['status', 'number', 'date', 'multi', 'link', 'progress', 'formula']) || !Array.isArray(field.options) || field.options.length > 1000 || !field.options.every(text) || (field.formula !== undefined && !text(field.formula))) fail('حقل جدول غير سليم.');
    }
    owners.set(entry.id as string, new Set(lists.map(list => list.id as string)));
  }
  for (const task of tasks) {
    if (!text(task.title) || typeof task.done !== 'boolean' || typeof task.focused !== 'boolean' || !text(task.note) || task.createdAt === null || !date(task.createdAt) || !date(task.completedAt) || !date(task.due) || !date(task.deferredUntil) || !date(task.deletedAt)) fail('بيانات مهمة غير سليمة.');
    if (task.spaceId !== null && (!id(task.spaceId) || !owners.has(task.spaceId))) fail('مرجع مساحة المهمة غير صالح.');
    if (task.listId !== null && (!id(task.listId) || !id(task.spaceId) || !owners.get(task.spaceId)?.has(task.listId))) fail('مرجع قائمة المهمة غير صالح.');
    const values = object(task.values, 'قيم حقول المهمة');
    for (const value of Object.values(values)) {
      if (!(text(value) || finite(value) || (Array.isArray(value) && value.every(text)))) fail('قيمة حقل مهمة غير سليمة.');
    }
    if (task.notificationId !== undefined && !text(task.notificationId)) fail('مرجع تنبيه المهمة غير سليم.');
  }
  if (!oneOf(settings.mode, ['light', 'dark', 'system']) || !text(settings.accent) || !validAccent(settings.accent) || !oneOf(settings.density, ['comfortable', 'compact']) || !finite(settings.dayStart) || !Number.isInteger(settings.dayStart) || settings.dayStart < 0 || settings.dayStart > 23 || !oneOf(settings.overduePolicy, ['keep', 'rollover', 'defer', 'archive']) || typeof settings.lock !== 'boolean' || typeof settings.notifications !== 'boolean' || !text(settings.soundId) || !oneOf(settings.calendarView, ['week', 'day']) || !finite(settings.radius) || settings.radius < 8 || settings.radius > 32 || !finite(settings.pomodoro) || settings.pomodoro < 1 || settings.pomodoro > 120 || !finite(settings.shortBreak) || settings.shortBreak < 1 || settings.shortBreak > 60) fail('إعدادات النسخة غير سليمة.');
  for (const pattern of patterns) {
    if (!text(pattern.title) || !finite(pattern.target) || !days(pattern.checkedDays)) fail('بيانات نمط غير سليمة.');
  }
  for (const sound of sounds) if (!text(sound.name) || !text(sound.uri)) fail('بيانات صوت غير سليمة.');
  for (const theme of themes) {
    if (!text(theme.name) || !oneOf(theme.mode, ['light', 'dark', 'system']) || !text(theme.accent) || !validAccent(theme.accent) || !finite(theme.radius) || theme.radius < 8 || theme.radius > 32 || !oneOf(theme.density, ['comfortable', 'compact'])) fail('ثيم محفوظ غير سليم.');
  }
  if (!days(root.closedDays)) fail('أيام إغلاق اليوم غير سليمة.');
  return safeClone({ ...initialData(), ...root }) as AtharData;
}

export function validateBackup(raw: unknown): BackupPreview {
  const envelope = object(raw, 'بنية ملف النسخة');
  if (envelope.app !== 'Athar' || envelope.version !== 1 || !text(envelope.exportedAt) || !date(envelope.exportedAt)) fail('اختر نسخة JSON صالحة من أثر بالإصدار المدعوم.');
  const data = validateData(envelope.data);
  // Older backups may omit audio payloads; preview the absence instead of trusting device URIs.
  const entries = envelope.audioFiles === undefined ? [] : records(envelope.audioFiles, 'ملفات الصوت المضمنة', 100);
  unique(entries, 'ملفات الصوت المضمنة');
  const soundIds = new Set(data.sounds.map(sound => sound.id));
  const audioFiles: BackupAudio[] = [];
  let totalBytes = 0;
  for (const audio of entries) {
    if (!soundIds.has(audio.id as string) || !text(audio.base64) || audio.base64.length === 0 || audio.base64.length > Math.ceil(maxAudioBytes / 3) * 4 || audio.base64.length % 4 !== 0 || /[^A-Za-z0-9+/=]/.test(audio.base64)) fail('ملف صوت مضمن تالف أو غير صالح.');
    const padding = audio.base64.endsWith('==') ? 2 : audio.base64.endsWith('=') ? 1 : 0;
    if (audio.base64.slice(0, audio.base64.length - padding).includes('=')) fail('ترميز ملف الصوت غير سليم.');
    const bytes = audio.base64.length / 4 * 3 - padding;
    if (bytes > maxAudioBytes) fail('ملف الصوت يتجاوز 8 ميغابايت.');
    totalBytes += bytes;
    if (totalBytes > maxBackupBytes) fail('ملفات الصوت تتجاوز حد الاستعادة الآمن.');
    audioFiles.push({ id: audio.id as string, base64: audio.base64 });
  }
  const included = new Set(audioFiles.map(audio => audio.id));
  const missingAudioNames = data.sounds.filter(sound => !included.has(sound.id)).map(sound => sound.name);
  return {
    data, exportedAt: envelope.exportedAt, audioFiles, missingAudioNames,
    summary: {
      tasks: data.tasks.length, spaces: data.spaces.length, patterns: data.patterns.length,
      themes: data.settings.savedThemes.length, settings: Object.keys(data.settings).filter(key => key !== 'savedThemes').length,
      sounds: data.sounds.length, includedAudio: audioFiles.length, missingAudio: missingAudioNames.length,
    },
  };
}

export function parseBackup(textValue: string): BackupPreview {
  if (exceedsBackupSizeLimit(textValue)) fail('حجم نسخة JSON يتجاوز 40 ميغابايت.');
  let raw: unknown;
  try { raw = JSON.parse(textValue.replace(/^\uFEFF/, ''), safeJsonEntry) as unknown; }
  catch (error) {
    if (error instanceof Error && error.message.includes('لم تتغير')) throw error;
    return fail('ملف JSON تالف أو غير مكتمل. اختر نسخة أخرى.');
  }
  return validateBackup(raw);
}

/** Revalidate at commit time as well as before the preview is displayed. */
export function revalidatePreview(preview: BackupPreview): BackupPreview {
  return validateBackup({ app: 'Athar', version: 1, exportedAt: preview.exportedAt, data: preview.data, audioFiles: preview.audioFiles });
}
