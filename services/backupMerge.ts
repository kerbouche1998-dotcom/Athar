import { AtharData, Task } from './model';
import { validateData } from './backupIntegrity';

export interface MergeSummary {
  newTasks: number;
  newSpaces: number;
  newThemes: number;
  duplicateTasks: number;
}
function byId<T extends { id: string }>(local: T[], imported: T[]): T[] {
  const existing = new Set(local.map(item => item.id));
  return [...local, ...imported.filter(item => !existing.has(item.id))];
}
export function getMergeSummary(local: AtharData, imported: AtharData): MergeSummary {
  const tasks = new Set(local.tasks.map(task => task.id));
  const spaces = new Set(local.spaces.map(entry => entry.id));
  const themes = new Set(local.settings.savedThemes.map(theme => theme.id));
  const newTasks = imported.tasks.filter(task => !tasks.has(task.id)).length;
  return {
    newTasks, duplicateTasks: imported.tasks.length - newTasks,
    newSpaces: imported.spaces.filter(entry => !spaces.has(entry.id)).length,
    newThemes: imported.settings.savedThemes.filter(theme => !themes.has(theme.id)).length,
  };
}

/** Stable IDs, not titles, identify duplicates. Local edits and local settings win. */
export function mergeBackupData(current: AtharData, incoming: AtharData): AtharData {
  const local = validateData(current);
  const imported = validateData(incoming);
  const incomingSpaces = new Map(imported.spaces.map(entry => [entry.id, entry]));
  const spaces = byId(local.spaces.map(entry => {
    const other = incomingSpaces.get(entry.id);
    return other ? { ...entry, lists: byId(entry.lists, other.lists), fields: byId(entry.fields, other.fields) } : entry;
  }), imported.spaces);
  const localIds = new Set(local.tasks.map(task => task.id));
  const importedTasks: Task[] = imported.tasks.filter(task => !localIds.has(task.id)).map(task => {
    // Notification IDs are device-specific. Existing scheduling service handles the new tasks.
    const { notificationId: _notificationId, ...portable } = task;
    return { ...portable, focused: false };
  });
  const incomingPatterns = new Map(imported.patterns.map(pattern => [pattern.id, pattern]));
  const patterns = byId(local.patterns.map(pattern => {
    const other = incomingPatterns.get(pattern.id);
    return other ? { ...pattern, checkedDays: [...new Set([...pattern.checkedDays, ...other.checkedDays])].sort() } : pattern;
  }), imported.patterns);
  const sounds = byId(local.sounds, imported.sounds);
  const settings = { ...local.settings, savedThemes: byId(local.settings.savedThemes, imported.settings.savedThemes) };
  return validateData({
    ...local, spaces, tasks: [...local.tasks, ...importedTasks], patterns, sounds, settings,
    closedDays: [...new Set([...local.closedDays, ...imported.closedDays])].sort(),
  });
}
