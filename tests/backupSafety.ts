import { AtharData, Task, initialData, makeTask } from '../services/model';
import { exceedsBackupSizeLimit, maxBackupBytes, parseBackup, revalidatePreview, validateBackup, validateData } from '../services/backupIntegrity';
import { getMergeSummary, mergeBackupData } from '../services/backupMerge';
import { resetAppearanceSettings } from '../services/appearance';

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(`Athar backup safety check failed: ${message}`);
}
function rejected(action: () => unknown, label: string): void {
  let failed = false;
  try { action(); } catch { failed = true; }
  check(failed, label);
}
function fixture(): AtharData {
  const data = initialData();
  const task: Task = {
    ...makeTask('مهمة محلية', 'personal'), id: 'task-local', note: 'ملاحظة محفوظة',
    createdAt: '2026-12-01T09:00:00.000Z', due: '2026-12-04T09:00:00.000Z',
  };
  return { ...data, tasks: [task], closedDays: ['2026-12-01'] };
}
function envelope(data: AtharData, audioFiles: unknown[] = []): string {
  return JSON.stringify({ app: 'Athar', version: 1, exportedAt: '2026-12-03T10:00:00.000Z', data, audioFiles });
}

/** Pure-data regression checks; no React Native imports or storage writes. */
export function runBackupSafetyChecks(): void {
  const local = fixture();
  const before = JSON.stringify(local);
  const preview = parseBackup(envelope(local));
  check(preview.summary.tasks === 1 && preview.summary.spaces === 3, 'preview entity counts');
  check(preview.summary.settings === Object.keys(local.settings).length - 1, 'preview preference count');
  check(preview.summary.themes === 0 && preview.summary.missingAudio === 0, 'empty theme/audio summary');
  check(parseBackup('\uFEFF' + envelope(local)).data.tasks.length === 1, 'UTF-8 BOM compatibility');
  rejected(() => parseBackup('{"app":"Athar",'), 'malformed JSON rejected');
  rejected(() => parseBackup('null'), 'non-object envelope rejected');
  rejected(() => parseBackup(JSON.stringify({ app: 'Athar', version: 2 })), 'unsupported version rejected');
  rejected(() => validateData({ ...local, tasks: [...local.tasks, local.tasks[0]] }), 'duplicate IDs rejected');
  rejected(() => validateData({ ...local, tasks: [{ ...local.tasks[0], spaceId: 'missing-space' }] }), 'invalid space reference rejected');
  rejected(() => validateData({ ...local, tasks: [{ ...local.tasks[0], listId: 'missing-list' }] }), 'invalid list reference rejected');
  rejected(() => validateData({ ...local, tasks: [{ ...local.tasks[0], due: 'not-a-date' }] }), 'invalid date rejected');
  rejected(() => validateData({ ...local, settings: { ...local.settings, radius: '24' } }), 'invalid preference type rejected');
  rejected(() => parseBackup(envelope(local).replace('"version":1', '"constructor":{},"version":1')), 'unsafe envelope keys rejected');
  rejected(() => parseBackup(envelope(local).replace('"audioFiles":[]', '"audioFiles":[],"summary":{"__proto__":{"polluted":true}}')), 'unsafe keys in ignored metadata rejected');
  rejected(() => validateBackup({ app: 'Athar', version: 1, exportedAt: '2026-12-03T10:00:00.000Z', data: local, constructor: {} }), 'unsafe direct envelope rejected');
  rejected(() => revalidatePreview({ ...preview, data: { ...preview.data, tasks: [{ ...preview.data.tasks[0], due: 'invalid-after-preview' }] } }), 'preview is revalidated before commit');
  check(exceedsBackupSizeLimit('a'.repeat(maxBackupBytes + 1)), 'oversize ASCII rejected');
  check(exceedsBackupSizeLimit('أ'.repeat(Math.floor(maxBackupBytes / 2) + 1)), 'UTF-8 byte limit applies to Arabic, not just character count');
  check(!exceedsBackupSizeLimit('أثر Athar'), 'small Arabic text stays within byte limit');
  check(JSON.stringify(local) === before, 'validation must not mutate local data');
  preview.data.tasks[0].title = 'تعديل المعاينة فقط';
  check(JSON.stringify(local) === before, 'preview owns a separate data snapshot');

  const withAudio: AtharData = {
    ...local,
    sounds: [{ id: 'audio-one', name: 'تنبيه.mp3', uri: 'file:///another-device/alarm.mp3' }],
    settings: { ...local.settings, soundId: 'audio-one' },
  };
  const absent = parseBackup(envelope(withAudio));
  check(absent.summary.missingAudio === 1 && absent.missingAudioNames[0] === 'تنبيه.mp3', 'missing audio preview');
  const included = parseBackup(envelope(withAudio, [{ id: 'audio-one', base64: 'YWJj' }]));
  check(included.summary.includedAudio === 1 && included.summary.missingAudio === 0, 'included audio preview');
  rejected(() => parseBackup(envelope(withAudio, [{ id: 'audio-one', base64: 'not-base64!' }])), 'corrupt audio payload rejected');
  rejected(() => parseBackup(envelope(withAudio, [{ id: 'unknown-audio', base64: 'YWJj' }])), 'orphan audio payload rejected');
  rejected(() => parseBackup(envelope(withAudio, [{ id: 'audio-one', base64: 'A===' }])), 'invalid base64 padding rejected');
  rejected(() => parseBackup(envelope(withAudio, [{ id: 'audio-one', base64: 'YWJj' }, { id: 'audio-one', base64: 'YWJj' }])), 'duplicate audio payloads rejected');
  const legacy = JSON.parse(envelope(withAudio)) as Record<string, unknown>;
  delete legacy.audioFiles;
  check(parseBackup(JSON.stringify(legacy)).summary.missingAudio === 1, 'older audio-less envelopes preview safely');

  const importedTask: Task = { ...makeTask('مهمة مستوردة', 'personal'), id: 'task-new', listId: 'list-new', notificationId: 'foreign-id', focused: true };
  const incoming: AtharData = {
    ...local,
    tasks: [{ ...local.tasks[0], title: 'تعديل من النسخة' }, importedTask],
    spaces: local.spaces.map(entry => entry.id === 'personal' ? { ...entry, title: 'عنوان من النسخة', lists: [{ id: 'list-new', title: 'قائمة جديدة' }] } : entry),
    patterns: local.patterns.map(entry => ({ ...entry, checkedDays: ['2026-12-02'] })),
    settings: {
      ...local.settings, mode: 'dark',
      savedThemes: [{ id: 'theme-new', name: 'هادئ', mode: 'light', accent: '#4F6F58', radius: 24, density: 'comfortable' }],
    },
    closedDays: ['2026-12-02'],
  };
  const incomingBefore = JSON.stringify(incoming);
  const replacement = parseBackup(envelope(incoming));
  check(replacement.summary.themes === 1, 'custom themes included in preview summary');
  check(JSON.stringify(replacement.data) === incomingBefore, 'full replacement snapshot retains validated backup contents');
  check(JSON.stringify(local) === before, 'replacement preview cannot wipe local data');
  const summary = getMergeSummary(local, incoming);
  check(summary.newTasks === 1 && summary.duplicateTasks === 1 && summary.newThemes === 1, 'merge preview counts');
  const merged = mergeBackupData(local, incoming);
  check(merged.tasks.length === 2 && merged.tasks[0].title === 'مهمة محلية', 'local edits win and tasks deduplicate');
  check(merged.spaces[0].title === local.spaces[0].title && merged.spaces[0].lists.length === 1, 'local space edits win while lists merge');
  check(merged.settings.mode === local.settings.mode && merged.settings.savedThemes.length === 1, 'local settings preserved and themes merged');
  check(merged.closedDays.length === 2 && merged.patterns[0].checkedDays.length === 1, 'day history union');
  const newTask = merged.tasks.find(task => task.id === 'task-new');
  check(newTask && !newTask.focused && newTask.notificationId === undefined, 'new tasks have portable notification/focus state');
  check(JSON.stringify(mergeBackupData(merged, incoming)) === JSON.stringify(merged), 'repeated import is idempotent');
  check(JSON.stringify(local) === before && JSON.stringify(incoming) === incomingBefore, 'merge does not mutate either source');

  const settings = {
    ...merged.settings, mode: 'dark' as const, accent: '#296B70', density: 'compact' as const, radius: 8,
    overduePolicy: 'archive' as const, dayStart: 7, notifications: true, lock: true, soundId: 'audio-one',
  };
  const settingsBefore = JSON.stringify(settings);
  const reset = resetAppearanceSettings(settings);
  const defaults = initialData().settings;
  check(reset.mode === defaults.mode && reset.accent === defaults.accent && reset.density === defaults.density && reset.radius === defaults.radius, 'only default visual preferences restored');
  check(reset.savedThemes === settings.savedThemes, 'saved themes retained');
  const visualKeys = new Set(['mode', 'accent', 'density', 'radius']);
  for (const key of Object.keys(settings) as (keyof typeof settings)[]) {
    if (!visualKeys.has(key)) check(reset[key] === settings[key], `non-visual preference preserved: ${key}`);
  }
  check(JSON.stringify(settings) === settingsBefore, 'appearance reset is immutable');
  const resetData = { ...merged, settings: reset };
  check(resetData.tasks === merged.tasks && resetData.spaces === merged.spaces && resetData.patterns === merged.patterns && resetData.sounds === merged.sounds, 'appearance reset leaves task and content references intact');
  console.log('Athar backup integrity, merge, and appearance safety checks passed.');
}

runBackupSafetyChecks();
