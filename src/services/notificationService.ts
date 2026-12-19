import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type {
  FeatureFlags,
  FocusPhase,
  Language,
  PlanningSettings,
  PrayerSettings,
  Reminder,
  Routine,
  RoutineCompletion,
  Task,
} from '../types';
import { formatTimeDisplay, getEffectiveTodayISO, parseDateISO } from '../utils/dates';
import {
  buildRepeatingDailyRoutines,
  buildRollingNotificationBatch,
  hashNotificationId,
  NATIVE_ACTION_TYPE_IDS,
  NATIVE_NOTIFICATION_CHANNELS,
} from '../utils/nativeNotifications';
import { isNative } from '../utils/platform';
import {
  buildRollingPrayerNotifications,
  getPrayerLabel,
  resolveRoutineEffectiveTime24,
  resolveTaskEffectiveTime24,
} from '../utils/prayerTimes';
import { buildCompletionSet, isRoutineDoneOnDate, isRoutineDueOnDate } from '../utils/routines';
import {
  hasSeenNotificationRationale,
  useNativeUiStore,
  type ExactAlarmStatus,
  type NotificationPermStatus,
} from '../store/useNativeUiStore';

export type PermissionStatus = NotificationPermStatus;

export interface NotificationAppDataSnapshot {
  tasks: Task[];
  routines: Routine[];
  routineCompletions: RoutineCompletion[];
  language: Language;
  dayStartsAt: string;
  planning: PlanningSettings;
  prayer: PrayerSettings;
  featureFlags: FeatureFlags;
  focusSession: {
    endAtMs: number | null;
    phase: FocusPhase;
    taskTitle: string | null;
  } | null;
}

export interface NotificationAppHandlers {
  getSnapshot: () => NotificationAppDataSnapshot | null;
  onOpenTask: (taskId: string) => void;
  onCompleteTask: (taskId: string) => Promise<void>;
  onOpenRoutine: (routineId: string) => void;
  onCompleteRoutine: (routineId: string, dateISO: string) => Promise<void>;
  onOpenPlanning: (ritual: 'morning' | 'evening') => void;
}

export interface NotificationAdapter {
  getPermissionStatus(): PermissionStatus;
  refreshPermissionStatuses(): Promise<{
    permission: PermissionStatus;
    exactAlarm: ExactAlarmStatus;
  }>;
  requestPermission(): Promise<PermissionStatus>;
  requestPermissionDirect(): Promise<PermissionStatus>;
  checkExactAlarmStatus(): Promise<ExactAlarmStatus>;
  openExactAlarmSettings(): Promise<ExactAlarmStatus>;
  registerAppHandlers(handlers: NotificationAppHandlers): void;
  initNative(): Promise<void>;
  rebuildAllNativeNotifications(): Promise<void>;
  scheduleReminder(
    task: Task,
    reminder: Reminder,
    lang: Language,
    prayerSettings?: PrayerSettings,
    prayerFeatureEnabled?: boolean
  ): void;
  cancelReminder(reminderId: string): void;
  cancelAllForTask(taskId: string): void;
  syncUpcomingReminders(
    tasks: Task[],
    lang: Language,
    prayerSettings?: PrayerSettings,
    prayerFeatureEnabled?: boolean
  ): void;
  syncRoutineReminders(
    routines: Routine[],
    effectiveTodayISO: string,
    completionSet: Set<string>,
    lang: Language,
    prayerSettings?: PrayerSettings,
    prayerFeatureEnabled?: boolean
  ): void;
  syncPrayerNotifications(
    prayerSettings: PrayerSettings,
    prayerFeatureEnabled: boolean,
    lang: Language
  ): void;
  scheduleFocusEndNotification(
    triggerAtMs: number,
    phase: FocusPhase,
    taskTitle: string | null,
    lang: Language
  ): void;
  cancelFocusEndNotification(): void;
  syncPlanningReminders(
    planning: PlanningSettings,
    flags: FeatureFlags,
    effectiveTodayISO: string,
    lang: Language
  ): void;
  sendTestNotification(lang: Language): Promise<boolean>;
  scheduleDelayedTestNotification(delaySeconds: number, lang: Language): Promise<boolean>;
}

const activeTimers = new Map<string, number>();
const taskReminderMap = new Map<string, Set<string>>();
const routineTimers = new Map<string, number>();
const prayerTimers = new Map<string, number>();
let focusEndTimer: number | null = null;
let morningPlanTimer: number | null = null;
let eveningReviewTimer: number | null = null;
let delayedTestTimer: number | null = null;

function computeTriggerTimestamp(
  dueDate: string,
  dueTime: string | null,
  offsetMinutes: number
): number {
  const base = parseDateISO(dueDate);
  if (dueTime) {
    const [h, m] = dueTime.split(':').map(Number);
    base.setHours(h || 9, m || 0, 0, 0);
  } else {
    base.setHours(9, 0, 0, 0);
  }
  return base.getTime() - offsetMinutes * 60 * 1000;
}

function mapCapacitorPermission(state?: string): PermissionStatus {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  if (state === 'prompt' || state === 'prompt-with-rationale') return 'default';
  return 'default';
}

function mapExactAlarmPermission(state?: string): ExactAlarmStatus {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'prompt';
}

class UnifiedNotificationService implements NotificationAdapter {
  private nativePermStatus: PermissionStatus = 'default';
  private nativeInitialized = false;
  private appHandlers: NotificationAppHandlers | null = null;
  private rebuildQueued = false;
  private rebuildInFlight: Promise<void> = Promise.resolve();
  private listenerHandles: Array<{ remove: () => Promise<void> }> = [];

  registerAppHandlers(handlers: NotificationAppHandlers): void {
    this.appHandlers = handlers;
  }

  getPermissionStatus(): PermissionStatus {
    if (isNative) {
      return this.nativePermStatus;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission as PermissionStatus;
  }

  async refreshPermissionStatuses(): Promise<{
    permission: PermissionStatus;
    exactAlarm: ExactAlarmStatus;
  }> {
    if (isNative) {
      let perm: PermissionStatus = this.nativePermStatus;
      let exactAlarm: ExactAlarmStatus = 'granted';
      try {
        const res = await LocalNotifications.checkPermissions();
        perm = mapCapacitorPermission(res.display);
        this.nativePermStatus = perm;
      } catch {
        perm = this.nativePermStatus;
      }
      try {
        const exactRes = await LocalNotifications.checkExactNotificationSetting();
        exactAlarm = mapExactAlarmPermission(exactRes.exact_alarm);
      } catch {
        exactAlarm = 'granted';
      }
      useNativeUiStore.getState().setPermissionStatus(perm);
      useNativeUiStore.getState().setExactAlarmStatus(exactAlarm);
      return { permission: perm, exactAlarm };
    }

    const webPerm = this.getPermissionStatus();
    useNativeUiStore.getState().setPermissionStatus(webPerm);
    useNativeUiStore.getState().setExactAlarmStatus('granted');
    return { permission: webPerm, exactAlarm: 'granted' };
  }

  async checkExactAlarmStatus(): Promise<ExactAlarmStatus> {
    if (!isNative) return 'granted';
    try {
      const res = await LocalNotifications.checkExactNotificationSetting();
      const mapped = mapExactAlarmPermission(res.exact_alarm);
      useNativeUiStore.getState().setExactAlarmStatus(mapped);
      return mapped;
    } catch {
      return 'granted';
    }
  }

  async openExactAlarmSettings(): Promise<ExactAlarmStatus> {
    if (!isNative) return 'granted';
    try {
      const res = await LocalNotifications.changeExactNotificationSetting();
      const mapped = mapExactAlarmPermission(res.exact_alarm);
      useNativeUiStore.getState().setExactAlarmStatus(mapped);
      if (mapped === 'granted') {
        void this.rebuildAllNativeNotifications();
      }
      return mapped;
    } catch {
      return this.checkExactAlarmStatus();
    }
  }

  async requestPermissionDirect(): Promise<PermissionStatus> {
    if (isNative) {
      try {
        const res = await LocalNotifications.requestPermissions();
        const mapped = mapCapacitorPermission(res.display);
        this.nativePermStatus = mapped;
        useNativeUiStore.getState().setPermissionStatus(mapped);
        if (mapped === 'granted') {
          await this.ensureChannelsAndActions();
          void this.rebuildAllNativeNotifications();
        }
        return mapped;
      } catch {
        return this.nativePermStatus;
      }
    }

    if (typeof window === 'undefined' || !('Notification' in window)) {
      useNativeUiStore.getState().setPermissionStatus('unsupported');
      return 'unsupported';
    }
    try {
      const result = (await Notification.requestPermission()) as PermissionStatus;
      useNativeUiStore.getState().setPermissionStatus(result);
      return result;
    } catch {
      return this.getPermissionStatus();
    }
  }

  async requestPermission(): Promise<PermissionStatus> {
    await this.refreshPermissionStatuses();
    const current = this.getPermissionStatus();
    if (current === 'granted' || current === 'unsupported' || current === 'denied') {
      return current;
    }

    // Show short explanatory rationale sheet before asking OS/browser permission the first time
    if (!hasSeenNotificationRationale()) {
      const userProceeded = await new Promise<boolean>((resolve) => {
        useNativeUiStore.getState().openRationale(resolve);
      });
      if (!userProceeded) {
        return this.getPermissionStatus();
      }
    }

    return this.requestPermissionDirect();
  }

  private async ensureChannelsAndActions(): Promise<void> {
    if (!isNative) return;
    try {
      await LocalNotifications.createChannel({
        id: NATIVE_NOTIFICATION_CHANNELS.reminders,
        name: 'Reminders',
        description: 'Task, routine, and daily planning reminders',
        importance: 4,
        sound: 'default',
        vibration: true,
        visibility: 1,
      });
      await LocalNotifications.createChannel({
        id: NATIVE_NOTIFICATION_CHANNELS.prayers,
        name: 'Prayer times',
        description: 'Offline prayer time alerts',
        importance: 4,
        sound: 'default',
        vibration: true,
        visibility: 1,
      });
      await LocalNotifications.createChannel({
        id: NATIVE_NOTIFICATION_CHANNELS.focus,
        name: 'Focus timer',
        description: 'Pomodoro focus and break alerts',
        importance: 4,
        sound: 'default',
        vibration: true,
        visibility: 1,
      });
    } catch {
      // Ignore channel creation error on non-Android platforms
    }

    try {
      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: NATIVE_ACTION_TYPE_IDS.taskReminder,
            actions: [
              { id: 'complete', title: 'تم' },
              { id: 'snooze_10', title: 'تأجيل 10 د' },
            ],
          },
          {
            id: NATIVE_ACTION_TYPE_IDS.routineReminder,
            actions: [
              { id: 'complete', title: 'تم' },
              { id: 'snooze_10', title: 'تأجيل 10 د' },
            ],
          },
        ],
      });
    } catch {
      // Ignore action type registration errors
    }
  }

  async initNative(): Promise<void> {
    await this.refreshPermissionStatuses();
    if (!isNative || this.nativeInitialized) return;
    this.nativeInitialized = true;

    await this.ensureChannelsAndActions();

    for (const handle of this.listenerHandles) {
      try {
        await handle.remove();
      } catch {
        // Ignore cleanup failures
      }
    }
    this.listenerHandles = [];

    try {
      const actionHandle = await LocalNotifications.addListener(
        'localNotificationActionPerformed',
        async (event) => {
          const actionId = event.actionId;
          const extra = (event.notification?.extra ?? {}) as Record<string, unknown>;
          const kind = typeof extra.kind === 'string' ? extra.kind : '';
          const handlers = this.appHandlers;

          if (actionId === 'snooze_10') {
            const snoozeAt = new Date(Date.now() + 10 * 60 * 1000);
            const notifId = hashNotificationId(
              `snooze:${event.notification?.id ?? 'item'}:${snoozeAt.getTime()}`
            );
            try {
              await LocalNotifications.schedule({
                notifications: [
                  {
                    id: notifId,
                    title: event.notification?.title || 'أثر',
                    body: event.notification?.body || '',
                    channelId:
                      event.notification?.channelId || NATIVE_NOTIFICATION_CHANNELS.reminders,
                    actionTypeId: event.notification?.actionTypeId,
                    extra: event.notification?.extra,
                    schedule: { at: snoozeAt, allowWhileIdle: true },
                  },
                ],
              });
            } catch {
              // Ignore snooze scheduling failure
            }
            return;
          }

          if (actionId === 'complete') {
            if (kind === 'task' && typeof extra.taskId === 'string' && handlers) {
              await handlers.onCompleteTask(extra.taskId);
              return;
            }
            if (kind === 'routine' && typeof extra.routineId === 'string' && handlers) {
              const snapshot = handlers.getSnapshot();
              const dateISO =
                typeof extra.dateISO === 'string'
                  ? extra.dateISO
                  : getEffectiveTodayISO(snapshot?.dayStartsAt ?? '00:00');
              await handlers.onCompleteRoutine(extra.routineId, dateISO);
              return;
            }
          }

          // Default tap action (actionId === 'tap' or fallback)
          if (!handlers) return;
          if (kind === 'task' && typeof extra.taskId === 'string') {
            if (typeof window !== 'undefined') window.location.hash = '#/';
            handlers.onOpenTask(extra.taskId);
          } else if (kind === 'routine' && typeof extra.routineId === 'string') {
            if (typeof window !== 'undefined') window.location.hash = '#/';
            handlers.onOpenRoutine(extra.routineId);
          } else if (kind === 'planning') {
            const ritual = extra.ritual === 'evening' ? 'evening' : 'morning';
            handlers.onOpenPlanning(ritual);
          }
        }
      );
      this.listenerHandles.push(actionHandle);
    } catch {
      // Ignore listener attachment errors in preview
    }
  }

  private queueNativeRebuild(): void {
    if (!isNative || this.rebuildQueued) return;
    this.rebuildQueued = true;
    queueMicrotask(() => {
      this.rebuildQueued = false;
      void this.rebuildAllNativeNotifications();
    });
  }

  async rebuildAllNativeNotifications(): Promise<void> {
    if (!isNative) return;
    this.rebuildInFlight = this.rebuildInFlight.then(async () => {
      const snapshot = this.appHandlers?.getSnapshot();
      if (!snapshot) return;

      const { permission } = await this.refreshPermissionStatuses();
      if (permission !== 'granted') return;

      try {
        const pending = await LocalNotifications.getPending();
        if (pending.notifications.length > 0) {
          await LocalNotifications.cancel({
            notifications: pending.notifications.map((n) => ({ id: n.id })),
          });
        }
      } catch {
        // Ignore clear error and proceed
      }

      const effectiveTodayISO = getEffectiveTodayISO(snapshot.dayStartsAt);
      const completionSet = buildCompletionSet(snapshot.routineCompletions);
      const nowMs = Date.now();

      const repeatingRoutines = buildRepeatingDailyRoutines({
        routines: snapshot.routines,
        effectiveTodayISO,
        completionSet,
        lang: snapshot.language,
        nowMs,
        remindersEnabled: snapshot.featureFlags.reminders,
        routinesEnabled: snapshot.featureFlags.dailyRoutines,
      });

      const rollingMax = Math.max(20, 150 - repeatingRoutines.length);
      const rollingItems = buildRollingNotificationBatch({
        tasks: snapshot.tasks,
        routines: snapshot.routines,
        completionSet,
        effectiveTodayISO,
        lang: snapshot.language,
        prayerSettings: snapshot.prayer,
        planning: snapshot.planning,
        flags: snapshot.featureFlags,
        focusSession: snapshot.focusSession,
        nowMs,
        maxCount: rollingMax,
      });

      const schemas: LocalNotificationSchema[] = [
        ...repeatingRoutines.map((r) => ({
          id: r.id,
          title: r.title,
          body: r.body,
          channelId: r.channelId,
          actionTypeId: r.actionTypeId,
          extra: r.extra,
          schedule: {
            on: { hour: r.hour, minute: r.minute },
            every: 'day' as const,
            repeats: true,
            allowWhileIdle: true,
          },
        })),
        ...rollingItems.map((item) => ({
          id: item.id,
          title: item.title,
          body: item.body,
          channelId: item.channelId,
          actionTypeId: item.actionTypeId,
          extra: item.extra,
          schedule: {
            at: new Date(item.triggerAtMs),
            allowWhileIdle: true,
          },
        })),
      ];

      if (schemas.length > 0) {
        try {
          await LocalNotifications.schedule({ notifications: schemas });
        } catch {
          // Ignore individual scheduling errors on unsupported configurations
        }
      }
    });

    await this.rebuildInFlight;
  }

  scheduleReminder(
    task: Task,
    reminder: Reminder,
    lang: Language,
    prayerSettings?: PrayerSettings,
    prayerFeatureEnabled: boolean = true
  ): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }

    this.cancelReminder(reminder.id);
    if (typeof window === 'undefined' || !task.dueDate || task.status !== 'active') return;
    if (this.getPermissionStatus() !== 'granted') return;

    const effectiveTime = prayerSettings
      ? resolveTaskEffectiveTime24(task, task.dueDate, prayerSettings, prayerFeatureEnabled)
      : task.dueTime;

    const triggerAt = computeTriggerTimestamp(task.dueDate, effectiveTime, reminder.offsetMinutes);
    const delay = triggerAt - Date.now();
    if (delay <= 0 || delay > 2147483647) return;

    const timerId = window.setTimeout(() => {
      try {
        const notif = new Notification(
          lang === 'ar' ? `تذكير: ${task.title}` : `Reminder: ${task.title}`,
          {
            body: task.notes
              ? task.notes.slice(0, 120)
              : lang === 'ar'
                ? 'حان موعد مهمتك في أثر'
                : 'Scheduled task in Athar',
            tag: `athar_${task.id}_${reminder.id}`,
          }
        );
        notif.onclick = () => {
          window.focus();
          this.appHandlers?.onOpenTask(task.id);
        };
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
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    const timerId = activeTimers.get(reminderId);
    if (timerId !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(timerId);
      activeTimers.delete(reminderId);
    }
  }

  cancelAllForTask(taskId: string): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    const ids = taskReminderMap.get(taskId);
    if (!ids) return;
    ids.forEach((id) => this.cancelReminder(id));
    taskReminderMap.delete(taskId);
  }

  syncUpcomingReminders(
    tasks: Task[],
    lang: Language,
    prayerSettings?: PrayerSettings,
    prayerFeatureEnabled: boolean = true
  ): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    for (const reminderId of activeTimers.keys()) {
      this.cancelReminder(reminderId);
    }
    taskReminderMap.clear();

    for (const task of tasks) {
      if (task.status !== 'active' || !task.dueDate || !task.reminders?.length) continue;
      for (const rem of task.reminders) {
        this.scheduleReminder(task, rem, lang, prayerSettings, prayerFeatureEnabled);
      }
    }
  }

  syncRoutineReminders(
    routines: Routine[],
    effectiveTodayISO: string,
    completionSet: Set<string>,
    lang: Language,
    prayerSettings?: PrayerSettings,
    prayerFeatureEnabled: boolean = true
  ): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    if (typeof window !== 'undefined') {
      for (const timerId of routineTimers.values()) {
        window.clearTimeout(timerId);
      }
    }
    routineTimers.clear();
    if (typeof window === 'undefined' || this.getPermissionStatus() !== 'granted') return;

    for (const routine of routines) {
      if (routine.reminderOffsetMinutes === null || routine.archived) continue;
      if (!isRoutineDueOnDate(routine, effectiveTodayISO)) continue;
      if (isRoutineDoneOnDate(routine.id, effectiveTodayISO, completionSet)) continue;

      const effectiveTime = prayerSettings
        ? resolveRoutineEffectiveTime24(
            routine,
            effectiveTodayISO,
            prayerSettings,
            prayerFeatureEnabled
          )
        : routine.timeOfDay;

      const triggerAt = computeTriggerTimestamp(
        effectiveTodayISO,
        effectiveTime,
        routine.reminderOffsetMinutes
      );
      const delay = triggerAt - Date.now();
      if (delay <= 0 || delay > 2147483647) continue;

      const timerId = window.setTimeout(() => {
        try {
          const notif = new Notification(
            lang === 'ar' ? `روتين اليوم: ${routine.title}` : `Daily Routine: ${routine.title}`,
            {
              body: routine.notes
                ? routine.notes.slice(0, 120)
                : lang === 'ar'
                  ? 'حان وقت روتينك اليومي في أثر'
                  : 'Time for your daily routine in Athar',
              tag: `athar_routine_${routine.id}_${effectiveTodayISO}`,
            }
          );
          notif.onclick = () => {
            window.focus();
            this.appHandlers?.onOpenRoutine(routine.id);
          };
        } catch {
          // Ignore browser notification errors in restricted iframes
        }
        routineTimers.delete(routine.id);
      }, delay);

      routineTimers.set(routine.id, timerId);
    }
  }

  syncPrayerNotifications(
    prayerSettings: PrayerSettings,
    prayerFeatureEnabled: boolean,
    lang: Language
  ): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    if (typeof window !== 'undefined') {
      for (const timerId of prayerTimers.values()) {
        window.clearTimeout(timerId);
      }
    }
    prayerTimers.clear();
    if (
      typeof window === 'undefined' ||
      !prayerFeatureEnabled ||
      !prayerSettings.notificationsEnabled ||
      !prayerSettings.location ||
      this.getPermissionStatus() !== 'granted'
    ) {
      return;
    }

    const now = new Date();
    const upcoming = buildRollingPrayerNotifications(now, 14, prayerSettings);
    for (const item of upcoming) {
      const delay = item.triggerAtMs - Date.now();
      if (delay <= 0 || delay > 2147483647) continue;
      const prayerName = getPrayerLabel(item.prayer, lang);
      const formattedTime = formatTimeDisplay(item.prayerTime24, lang);
      const timerId = window.setTimeout(() => {
        try {
          const title =
            item.minutesBefore > 0
              ? lang === 'ar'
                ? `اقترب وقت ${prayerName}`
                : `${prayerName} approaching`
              : lang === 'ar'
                ? `حان وقت ${prayerName}`
                : `${prayerName} time`;
          const body =
            item.minutesBefore > 0
              ? lang === 'ar'
                ? `بعد ${item.minutesBefore} دقيقة (${formattedTime})`
                : `In ${item.minutesBefore} min (${formattedTime})`
              : lang === 'ar'
                ? `الساعة ${formattedTime}`
                : `At ${formattedTime}`;
          new Notification(title, {
            body,
            silent: true,
            tag: `athar_${item.id}`,
          });
        } catch {
          // Ignore browser notification errors in restricted iframes
        }
        prayerTimers.delete(item.id);
      }, delay);
      prayerTimers.set(item.id, timerId);
    }
  }

  scheduleFocusEndNotification(
    triggerAtMs: number,
    phase: FocusPhase,
    taskTitle: string | null,
    lang: Language
  ): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    this.cancelFocusEndNotification();
    if (typeof window === 'undefined' || this.getPermissionStatus() !== 'granted') return;

    const delay = triggerAtMs - Date.now();
    if (delay <= 0 || delay > 2147483647) return;

    focusEndTimer = window.setTimeout(() => {
      try {
        const isFocus = phase === 'focus';
        const title = isFocus
          ? lang === 'ar'
            ? 'انتهت جلسة التركيز!'
            : 'Focus session complete!'
          : lang === 'ar'
            ? 'انتهت الاستراحة!'
            : 'Break finished!';
        const body = taskTitle
          ? taskTitle
          : isFocus
            ? lang === 'ar'
              ? 'أحسنت! حان وقت الاستراحة.'
              : 'Well done! Time for a break.'
            : lang === 'ar'
              ? 'هل أنت مستعد لجلسة تركيز جديدة؟'
              : 'Ready for your next focus session?';
        new Notification(title, {
          body,
          tag: 'athar_focus_end',
        });
      } catch {
        // Ignore browser notification errors in restricted iframes
      }
      focusEndTimer = null;
    }, delay);
  }

  cancelFocusEndNotification(): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    if (focusEndTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(focusEndTimer);
      focusEndTimer = null;
    }
  }

  syncPlanningReminders(
    planning: PlanningSettings,
    flags: FeatureFlags,
    effectiveTodayISO: string,
    lang: Language
  ): void {
    if (isNative) {
      this.queueNativeRebuild();
      return;
    }
    if (typeof window !== 'undefined') {
      if (morningPlanTimer !== null) {
        window.clearTimeout(morningPlanTimer);
        morningPlanTimer = null;
      }
      if (eveningReviewTimer !== null) {
        window.clearTimeout(eveningReviewTimer);
        eveningReviewTimer = null;
      }
    }
    if (typeof window === 'undefined' || this.getPermissionStatus() !== 'granted') return;

    if (flags.morningPlanning && planning.morningReminderEnabled) {
      const triggerAt = computeTriggerTimestamp(
        effectiveTodayISO,
        planning.morningReminderTime,
        0
      );
      const delay = triggerAt - Date.now();
      if (delay > 0 && delay <= 2147483647) {
        morningPlanTimer = window.setTimeout(() => {
          try {
            const notif = new Notification(
              lang === 'ar' ? 'تخطيط الصباح — أثر' : 'Morning Planning — Athar',
              {
                body:
                  lang === 'ar'
                    ? 'خصص دقيقتين لترتيب أولويات يومك'
                    : 'Take 2 minutes to plan your top priorities today',
                tag: `athar_morning_plan_${effectiveTodayISO}`,
              }
            );
            notif.onclick = () => {
              window.focus();
              window.location.hash = '#/?ritual=morning';
            };
          } catch {
            // Ignore browser notification errors in restricted iframes
          }
          morningPlanTimer = null;
        }, delay);
      }
    }

    if (flags.eveningReview && planning.eveningReminderEnabled) {
      const triggerAt = computeTriggerTimestamp(
        effectiveTodayISO,
        planning.eveningReminderTime,
        0
      );
      const delay = triggerAt - Date.now();
      if (delay > 0 && delay <= 2147483647) {
        eveningReviewTimer = window.setTimeout(() => {
          try {
            const notif = new Notification(
              lang === 'ar' ? 'المراجعة المسائية — أثر' : 'Evening Review — Athar',
              {
                body:
                  lang === 'ar'
                    ? 'راجع إنجازات اليوم ودوّن ملاحظتك المسائية'
                    : 'Wrap up your day and save a quick evening note',
                tag: `athar_evening_review_${effectiveTodayISO}`,
              }
            );
            notif.onclick = () => {
              window.focus();
              window.location.hash = '#/?ritual=evening';
            };
          } catch {
            // Ignore browser notification errors in restricted iframes
          }
          eveningReviewTimer = null;
        }, delay);
      }
    }
  }

  async sendTestNotification(lang: Language): Promise<boolean> {
    return this.scheduleDelayedTestNotification(0, lang);
  }

  async scheduleDelayedTestNotification(delaySeconds: number, lang: Language): Promise<boolean> {
    const status = await this.requestPermission();
    if (status !== 'granted') return false;

    const title = lang === 'ar' ? 'أثر — اختبار التذكير' : 'Athar — Reminder Test';
    const body =
      lang === 'ar'
        ? delaySeconds > 0
          ? `وصل الإشعار التجريبي بنجاح بعد ${delaySeconds} ثوانٍ.`
          : 'التذكيرات المحلية تعمل بنجاح على جهازك.'
        : delaySeconds > 0
          ? `Test notification arrived reliably after ${delaySeconds} seconds.`
          : 'Local reminder notifications are working properly.';

    if (isNative) {
      try {
        await this.ensureChannelsAndActions();
        const at = new Date(Date.now() + Math.max(1, delaySeconds) * 1000);
        await LocalNotifications.schedule({
          notifications: [
            {
              id: hashNotificationId('test_notification'),
              title,
              body,
              channelId: NATIVE_NOTIFICATION_CHANNELS.reminders,
              schedule: { at, allowWhileIdle: true },
            },
          ],
        });
        return true;
      } catch {
        return false;
      }
    }

    if (typeof window === 'undefined') return false;
    if (delayedTestTimer !== null) {
      window.clearTimeout(delayedTestTimer);
      delayedTestTimer = null;
    }

    if (delaySeconds <= 0) {
      try {
        new Notification(title, { body });
        return true;
      } catch {
        return false;
      }
    }

    delayedTestTimer = window.setTimeout(() => {
      try {
        new Notification(title, { body });
      } catch {
        // Ignore restricted preview error
      }
      delayedTestTimer = null;
    }, delaySeconds * 1000);
    return true;
  }
}

export const notificationService: NotificationAdapter = new UnifiedNotificationService();
