import type {
  FeatureFlags,
  FocusPhase,
  Language,
  PlanningSettings,
  PrayerSettings,
  Routine,
  Task,
} from '../types';
import {
  addDaysISO,
  formatDateISO,
  formatTimeDisplay,
  parseDateISO,
} from './dates';
import {
  buildRollingPrayerNotifications,
  getPrayerLabel,
  resolveRoutineEffectiveTime24,
  resolveTaskEffectiveTime24,
} from './prayerTimes';
import { computeNextOccurrence } from './recurrence';
import { isRoutineDoneOnDate, isRoutineDueOnDate } from './routines';

export const NATIVE_NOTIFICATION_CHANNELS = {
  reminders: 'athar_reminders',
  prayers: 'athar_prayers',
  focus: 'athar_focus',
} as const;

export const NATIVE_ACTION_TYPE_IDS = {
  taskReminder: 'ATHAR_TASK_REMINDER',
  routineReminder: 'ATHAR_ROUTINE_REMINDER',
} as const;

export interface RepeatingRoutineNotificationSpec {
  id: number;
  routineId: string;
  title: string;
  body: string;
  hour: number;
  minute: number;
  channelId: string;
  actionTypeId: string;
  extra: {
    kind: 'routine';
    routineId: string;
    dateISO?: string;
    isRepeatingDaily: true;
  };
}

export interface RollingNotificationSpec {
  id: number;
  kind: 'task' | 'routine' | 'prayer' | 'planning' | 'focus';
  triggerAtMs: number;
  title: string;
  body: string;
  channelId: string;
  actionTypeId?: string;
  extra: Record<string, string | number | boolean | null | undefined>;
}

/**
 * Deterministic positive 31-bit integer ID from an arbitrary string key.
 * Android LocalNotifications require signed 32-bit int IDs (> 0 avoids 0 edge cases).
 */
export function hashNotificationId(key: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const positive = (hash >>> 0) % 2147483646;
  return positive + 1;
}

export function computeClockTriggerTimestamp(
  dateISO: string,
  time24: string | null | undefined,
  offsetMinutes: number = 0
): number {
  const base = parseDateISO(dateISO);
  if (time24 && /^\d{1,2}:\d{2}$/.test(time24)) {
    const [h, m] = time24.split(':').map(Number);
    base.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
  } else {
    base.setHours(9, 0, 0, 0);
  }
  return base.getTime() - offsetMinutes * 60 * 1000;
}

function getEffectiveHourMinuteWithOffset(
  time24: string | null,
  offsetMinutes: number
): { hour: number; minute: number } {
  let totalMin = 9 * 60;
  if (time24 && /^\d{1,2}:\d{2}$/.test(time24)) {
    const [h, m] = time24.split(':').map(Number);
    if (Number.isFinite(h) && Number.isFinite(m)) {
      totalMin = h * 60 + m;
    }
  }
  let shifted = (totalMin - offsetMinutes) % (24 * 60);
  if (shifted < 0) shifted += 24 * 60;
  return {
    hour: Math.floor(shifted / 60),
    minute: shifted % 60,
  };
}

function isFixedDailyClockRoutineEligibleForRepeating(
  routine: Routine,
  effectiveTodayISO: string,
  completionSet: Set<string>,
  nowMs: number
): boolean {
  if (routine.archived || routine.reminderOffsetMinutes === null) return false;
  if (routine.prayerAnchor) return false;
  if (routine.repeatType !== 'daily') return false;
  if (routine.startDate > effectiveTodayISO) return false;
  if (routine.endDate && routine.endDate < effectiveTodayISO) return false;

  // If today's routine is already completed AND today's reminder time hasn't passed yet,
  // avoid a repeating daily trigger firing today — handle future days via rolling window instead.
  if (isRoutineDoneOnDate(routine.id, effectiveTodayISO, completionSet)) {
    const todayTrigger = computeClockTriggerTimestamp(
      effectiveTodayISO,
      routine.timeOfDay,
      routine.reminderOffsetMinutes
    );
    if (todayTrigger > nowMs) {
      return false;
    }
  }
  return true;
}

export function buildRepeatingDailyRoutines(params: {
  routines: Routine[];
  effectiveTodayISO: string;
  completionSet: Set<string>;
  lang: Language;
  nowMs?: number;
  remindersEnabled: boolean;
  routinesEnabled: boolean;
}): RepeatingRoutineNotificationSpec[] {
  const {
    routines,
    effectiveTodayISO,
    completionSet,
    lang,
    nowMs = Date.now(),
    remindersEnabled,
    routinesEnabled,
  } = params;

  if (!remindersEnabled || !routinesEnabled) return [];

  const specs: RepeatingRoutineNotificationSpec[] = [];
  for (const routine of routines) {
    if (
      !isFixedDailyClockRoutineEligibleForRepeating(
        routine,
        effectiveTodayISO,
        completionSet,
        nowMs
      )
    ) {
      continue;
    }

    const { hour, minute } = getEffectiveHourMinuteWithOffset(
      routine.timeOfDay,
      routine.reminderOffsetMinutes ?? 0
    );

    specs.push({
      id: hashNotificationId(`routine_daily:${routine.id}`),
      routineId: routine.id,
      title: lang === 'ar' ? `روتين اليوم: ${routine.title}` : `Daily Routine: ${routine.title}`,
      body: routine.notes
        ? routine.notes.slice(0, 120)
        : lang === 'ar'
          ? 'حان وقت روتينك اليومي في أثر'
          : 'Time for your daily routine in Athar',
      hour,
      minute,
      channelId: NATIVE_NOTIFICATION_CHANNELS.reminders,
      actionTypeId: NATIVE_ACTION_TYPE_IDS.routineReminder,
      extra: {
        kind: 'routine',
        routineId: routine.id,
        isRepeatingDaily: true,
      },
    });
  }

  return specs;
}

export interface BuildRollingNotificationBatchParams {
  tasks: Task[];
  routines: Routine[];
  completionSet: Set<string>;
  effectiveTodayISO: string;
  lang: Language;
  prayerSettings: PrayerSettings;
  planning: PlanningSettings;
  flags: FeatureFlags;
  focusSession?: {
    endAtMs: number | null;
    phase: FocusPhase;
    taskTitle: string | null;
  } | null;
  nowMs?: number;
  horizonDays?: number;
  maxCount?: number;
}

/**
 * Collects all upcoming non-repeating notifications (one-time tasks, recurring tasks,
 * non-daily/prayer-anchored routines, prayers, morning/evening planning, focus timer end),
 * skips completed/archived tasks & done routine occurrences, sorts chronologically,
 * and caps to the next `maxCount` (~150) notifications for Android alarm-slot safety.
 */
export function buildRollingNotificationBatch(
  params: BuildRollingNotificationBatchParams
): RollingNotificationSpec[] {
  const {
    tasks,
    routines,
    completionSet,
    effectiveTodayISO,
    lang,
    prayerSettings,
    planning,
    flags,
    focusSession,
    nowMs = Date.now(),
    horizonDays = 30,
    maxCount = 150,
  } = params;

  const collected: RollingNotificationSpec[] = [];
  const horizonEndISO = addDaysISO(effectiveTodayISO, horizonDays);

  // 1. Active Task Reminders (including recurring projections within horizon)
  if (flags.reminders) {
    for (const task of tasks) {
      if (task.status !== 'active' || !task.dueDate || !task.reminders?.length) {
        continue;
      }

      const occurrenceDates: string[] = [];
      let cursorDate: string | null = task.dueDate;
      let steps = 0;

      // Project future occurrences for fixed-interval recurring tasks (not after_completion)
      while (cursorDate && cursorDate <= horizonEndISO && steps < 20) {
        occurrenceDates.push(cursorDate);
        if (!task.recurrence || task.recurrence.type === 'after_completion') {
          break;
        }
        const nextDate = computeNextOccurrence(cursorDate, task.recurrence);
        if (!nextDate || nextDate === cursorDate) break;
        cursorDate = nextDate;
        steps += 1;
      }

      for (const dateISO of occurrenceDates) {
        const effectiveTime = resolveTaskEffectiveTime24(
          task,
          dateISO,
          prayerSettings,
          flags.prayerTimes
        );
        for (const rem of task.reminders) {
          const triggerAtMs = computeClockTriggerTimestamp(
            dateISO,
            effectiveTime,
            rem.offsetMinutes
          );
          if (triggerAtMs <= nowMs) continue;
          const id = hashNotificationId(`task:${task.id}:${rem.id}:${dateISO}`);
          collected.push({
            id,
            kind: 'task',
            triggerAtMs,
            title: lang === 'ar' ? `تذكير: ${task.title}` : `Reminder: ${task.title}`,
            body: task.notes
              ? task.notes.slice(0, 120)
              : lang === 'ar'
                ? 'حان موعد مهمتك في أثر'
                : 'Scheduled task in Athar',
            channelId: NATIVE_NOTIFICATION_CHANNELS.reminders,
            actionTypeId: NATIVE_ACTION_TYPE_IDS.taskReminder,
            extra: {
              kind: 'task',
              taskId: task.id,
              reminderId: rem.id,
              dateISO,
            },
          });
        }
      }
    }
  }

  // 2. Non-daily / prayer-anchored / skipped-today Routine Reminders across horizon
  if (flags.reminders && flags.dailyRoutines) {
    const repeatingIds = new Set(
      buildRepeatingDailyRoutines({
        routines,
        effectiveTodayISO,
        completionSet,
        lang,
        nowMs,
        remindersEnabled: flags.reminders,
        routinesEnabled: flags.dailyRoutines,
      }).map((r) => r.routineId)
    );

    for (const routine of routines) {
      if (routine.archived || routine.reminderOffsetMinutes === null) continue;
      if (repeatingIds.has(routine.id)) continue;

      for (let d = 0; d <= horizonDays; d += 1) {
        const dateISO = addDaysISO(effectiveTodayISO, d);
        if (!isRoutineDueOnDate(routine, dateISO)) continue;
        if (isRoutineDoneOnDate(routine.id, dateISO, completionSet)) continue;

        const effectiveTime = resolveRoutineEffectiveTime24(
          routine,
          dateISO,
          prayerSettings,
          flags.prayerTimes
        );
        const triggerAtMs = computeClockTriggerTimestamp(
          dateISO,
          effectiveTime,
          routine.reminderOffsetMinutes
        );
        if (triggerAtMs <= nowMs) continue;

        collected.push({
          id: hashNotificationId(`routine:${routine.id}:${dateISO}`),
          kind: 'routine',
          triggerAtMs,
          title:
            lang === 'ar' ? `روتين اليوم: ${routine.title}` : `Daily Routine: ${routine.title}`,
          body: routine.notes
            ? routine.notes.slice(0, 120)
            : lang === 'ar'
              ? 'حان وقت روتينك اليومي في أثر'
              : 'Time for your daily routine in Athar',
          channelId: NATIVE_NOTIFICATION_CHANNELS.reminders,
          actionTypeId: NATIVE_ACTION_TYPE_IDS.routineReminder,
          extra: {
            kind: 'routine',
            routineId: routine.id,
            dateISO,
          },
        });
      }
    }
  }

  // 3. Prayer Times (rolling window)
  if (flags.prayerTimes && prayerSettings.notificationsEnabled && prayerSettings.location) {
    const nowDate = new Date(nowMs);
    const prayerAlerts = buildRollingPrayerNotifications(nowDate, 14, prayerSettings);
    for (const item of prayerAlerts) {
      if (item.triggerAtMs <= nowMs) continue;
      const prayerName = getPrayerLabel(item.prayer, lang);
      const formattedTime = formatTimeDisplay(item.prayerTime24, lang);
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

      collected.push({
        id: hashNotificationId(`prayer:${item.id}`),
        kind: 'prayer',
        triggerAtMs: item.triggerAtMs,
        title,
        body,
        channelId: NATIVE_NOTIFICATION_CHANNELS.prayers,
        extra: {
          kind: 'prayer',
          prayer: item.prayer,
          dateISO: formatDateISO(new Date(item.triggerAtMs)),
        },
      });
    }
  }

  // 4. Morning Planning & Evening Review Reminders (next 14 days)
  if (flags.reminders) {
    for (let d = 0; d < 14; d += 1) {
      const dateISO = addDaysISO(effectiveTodayISO, d);
      if (flags.morningPlanning && planning.morningReminderEnabled) {
        const triggerAtMs = computeClockTriggerTimestamp(
          dateISO,
          planning.morningReminderTime,
          0
        );
        if (triggerAtMs > nowMs) {
          collected.push({
            id: hashNotificationId(`planning:morning:${dateISO}`),
            kind: 'planning',
            triggerAtMs,
            title: lang === 'ar' ? 'تخطيط الصباح — أثر' : 'Morning Planning — Athar',
            body:
              lang === 'ar'
                ? 'خصص دقيقتين لترتيب أولويات يومك'
                : 'Take 2 minutes to plan your top priorities today',
            channelId: NATIVE_NOTIFICATION_CHANNELS.reminders,
            extra: {
              kind: 'planning',
              ritual: 'morning',
              dateISO,
            },
          });
        }
      }

      if (flags.eveningReview && planning.eveningReminderEnabled) {
        const triggerAtMs = computeClockTriggerTimestamp(
          dateISO,
          planning.eveningReminderTime,
          0
        );
        if (triggerAtMs > nowMs) {
          collected.push({
            id: hashNotificationId(`planning:evening:${dateISO}`),
            kind: 'planning',
            triggerAtMs,
            title: lang === 'ar' ? 'المراجعة المسائية — أثر' : 'Evening Review — Athar',
            body:
              lang === 'ar'
                ? 'راجع إنجازات اليوم ودوّن ملاحظتك المسائية'
                : 'Wrap up your day and save a quick evening note',
            channelId: NATIVE_NOTIFICATION_CHANNELS.reminders,
            extra: {
              kind: 'planning',
              ritual: 'evening',
              dateISO,
            },
          });
        }
      }
    }
  }

  // 5. Active Focus Timer End
  if (focusSession?.endAtMs && focusSession.endAtMs > nowMs) {
    const isFocus = focusSession.phase === 'focus';
    const title = isFocus
      ? lang === 'ar'
        ? 'انتهت جلسة التركيز!'
        : 'Focus session complete!'
      : lang === 'ar'
        ? 'انتهت الاستراحة!'
        : 'Break finished!';
    const body = focusSession.taskTitle
      ? focusSession.taskTitle
      : isFocus
        ? lang === 'ar'
          ? 'أحسنت! حان وقت الاستراحة.'
          : 'Well done! Time for a break.'
        : lang === 'ar'
          ? 'هل أنت مستعد لجلسة تركيز جديدة؟'
          : 'Ready for your next focus session?';

    collected.push({
      id: hashNotificationId('focus:end'),
      kind: 'focus',
      triggerAtMs: focusSession.endAtMs,
      title,
      body,
      channelId: NATIVE_NOTIFICATION_CHANNELS.focus,
      extra: {
        kind: 'focus',
      },
    });
  }

  // Deduplicate by numeric id, sort chronologically, and cap at maxCount (~150)
  const seenIds = new Set<number>();
  const unique = collected.filter((item) => {
    if (seenIds.has(item.id)) return false;
    seenIds.add(item.id);
    return true;
  });

  unique.sort((a, b) => a.triggerAtMs - b.triggerAtMs);
  return unique.slice(0, maxCount);
}
