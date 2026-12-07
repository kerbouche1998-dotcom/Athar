import type { Language, Reminder, Task } from '../types';
import { parseDateISO } from '../utils/dates';

export type PermissionStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export interface NotificationAdapter {
  getPermissionStatus(): PermissionStatus;
  requestPermission(): Promise<PermissionStatus>;
  scheduleReminder(task: Task, reminder: Reminder, lang: Language): void;
  cancelReminder(reminderId: string): void;
  cancelAllForTask(taskId: string): void;
  syncUpcomingReminders(tasks: Task[], lang: Language): void;
  sendTestNotification(lang: Language): Promise<boolean>;
}

const activeTimers = new Map<string, number>();
const taskReminderMap = new Map<string, Set<string>>();

function computeTriggerTimestamp(dueDate: string, dueTime: string | null, offsetMinutes: number): number {
  const base = parseDateISO(dueDate);
  if (dueTime) {
    const [h, m] = dueTime.split(':').map(Number);
    base.setHours(h || 9, m || 0, 0, 0);
  } else {
    base.setHours(9, 0, 0, 0);
  }
  return base.getTime() - offsetMinutes * 60 * 1000;
}

class WebNotificationService implements NotificationAdapter {
  getPermissionStatus(): PermissionStatus {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission as PermissionStatus;
  }

  async requestPermission(): Promise<PermissionStatus> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    try {
      const result = await Notification.requestPermission();
      return result as PermissionStatus;
    } catch {
      return this.getPermissionStatus();
    }
  }

  scheduleReminder(task: Task, reminder: Reminder, lang: Language): void {
    this.cancelReminder(reminder.id);
    if (typeof window === 'undefined' || !task.dueDate || task.status !== 'active') return;
    if (this.getPermissionStatus() !== 'granted') return;

    const triggerAt = computeTriggerTimestamp(task.dueDate, task.dueTime, reminder.offsetMinutes);
    const delay = triggerAt - Date.now();
    // setTimeout max safe 24 days
    if (delay <= 0 || delay > 2147483647) return;

    const timerId = window.setTimeout(() => {
      try {
        new Notification(lang === 'ar' ? `تذكير: ${task.title}` : `Reminder: ${task.title}`, {
          body: task.notes ? task.notes.slice(0, 120) : lang === 'ar' ? 'حان موعد مهمتك في أثر' : 'Scheduled task in Athar',
          tag: `athar_${task.id}_${reminder.id}`,
        });
      } catch {
        // Ignore browser notification errors in restricted iframes
      }
      activeTimers.delete(reminder.id);
    }, delay);

    activeTimers.set(reminder.id, timerId);
    const existingSet = taskReminderMap.get(task.id) ?? new Set<string>();
    existingSet.add(reminder.id);
    taskReminderMap.set(task.id, existingSet);
  }

  cancelReminder(reminderId: string): void {
    const timerId = activeTimers.get(reminderId);
    if (timerId !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(timerId);
      activeTimers.delete(reminderId);
    }
  }

  cancelAllForTask(taskId: string): void {
    const ids = taskReminderMap.get(taskId);
    if (!ids) return;
    ids.forEach((id) => this.cancelReminder(id));
    taskReminderMap.delete(taskId);
  }

  syncUpcomingReminders(tasks: Task[], lang: Language): void {
    for (const reminderId of activeTimers.keys()) {
      this.cancelReminder(reminderId);
    }
    taskReminderMap.clear();

    for (const task of tasks) {
      if (task.status !== 'active' || !task.dueDate || !task.reminders?.length) continue;
      for (const rem of task.reminders) {
        this.scheduleReminder(task, rem, lang);
      }
    }
  }

  async sendTestNotification(lang: Language): Promise<boolean> {
    const status = await this.requestPermission();
    if (status !== 'granted') return false;
    try {
      new Notification(lang === 'ar' ? 'أثر — اختبار التذكير' : 'Athar — Reminder Test', {
        body:
          lang === 'ar'
            ? 'التذكيرات المحلية تعمل بنجاح على جهازك.'
            : 'Local reminder notifications are working properly.',
      });
      return true;
    } catch {
      return false;
    }
  }
}

export const notificationService: NotificationAdapter = new WebNotificationService();
