import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Calendar,
  CalendarClock,
  Clock,
  CopyPlus,
  Flag,
  Folder,
  Mic,
  MicOff,
  Moon,
  Repeat,
  Send,
  Sparkles,
  Tag,
  Timer,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { createId } from '../../db/database';
import {
  formatRecurrenceLabel,
  getPriorityColor,
  getPriorityLabel,
  getT,
} from '../../i18n/translations';
import { notificationService } from '../../services/notificationService';
import { speechService } from '../../services/speechService';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type {
  ParsedQuickAdd,
  PrayerAnchor,
  Priority,
  RecurrenceRule,
  RoutineDurationType,
  RoutineRepeatType,
  TaskTemplate,
} from '../../types';
import {
  addDaysISO,
  formatDisplayDate,
  formatTimeDisplay,
  getEffectiveTodayISO,
} from '../../utils/dates';
import { parseQuickAddInput } from '../../utils/nlpParser';
import { formatPrayerAnchorLabel, resolvePrayerAnchorTime24 } from '../../utils/prayerTimes';
import { cloneChecklistWithFreshIds, cloneSubtaskTreeWithFreshIds } from '../../utils/templates';
import { PrayerAnchorPicker } from '../prayers/PrayerAnchorPicker';

type QuickAddEditor =
  | null
  | 'date'
  | 'time'
  | 'project'
  | 'recurrence'
  | 'labels'
  | 'duration'
  | 'templates'
  | 'routineRepeat'
  | 'routineDuration'
  | 'routineStart'
  | 'routineReminder';

export function QuickAddSheet() {
  const open = useTaskStore((s) => s.quickAddOpen);
  const defaults = useTaskStore((s) => s.quickAddDefaults);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);
  const createTask = useTaskStore((s) => s.createTask);
  const createRoutine = useTaskStore((s) => s.createRoutine);
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);
  const taskTemplates = useTaskStore((s) => s.taskTemplates);
  const ensureProjectByName = useTaskStore((s) => s.ensureProjectByName);
  const ensureLabelByName = useTaskStore((s) => s.ensureLabelByName);

  const language = useSettingsStore((s) => s.language);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const flags = useSettingsStore((s) => s.featureFlags);
  const newTaskDefaults = useSettingsStore((s) => s.newTaskDefaults);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const prayer = useSettingsStore((s) => s.prayer);
  const t = getT(language);

  const effectiveToday = getEffectiveTodayISO(dayStartsAt);

  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(() => speechService.isSupported());
  const [voiceErrorMessage, setVoiceErrorMessage] = useState<string | null>(null);
  const [routineModeOverride, setRoutineModeOverride] = useState<boolean | undefined>(undefined);

  // Task overrides
  const [dateOverride, setDateOverride] = useState<string | null | undefined>(undefined);
  const [timeOverride, setTimeOverride] = useState<string | null | undefined>(undefined);
  const [prayerAnchorOverride, setPrayerAnchorOverride] = useState<
    PrayerAnchor | null | undefined
  >(undefined);
  const [eveningOverride, setEveningOverride] = useState<boolean | undefined>(undefined);
  const [priorityOverride, setPriorityOverride] = useState<Priority | undefined>(undefined);
  const [projectOverride, setProjectOverride] = useState<string | null | undefined>(undefined);
  const [recurrenceOverride, setRecurrenceOverride] = useState<RecurrenceRule | null | undefined>(
    undefined
  );
  const [durationOverride, setDurationOverride] = useState<number | null | undefined>(undefined);
  const [removedLabels, setRemovedLabels] = useState<string[]>([]);
  const [extraLabelIds, setExtraLabelIds] = useState<string[]>([]);

  // Routine overrides
  const [routineRepeatOverride, setRoutineRepeatOverride] = useState<
    RoutineRepeatType | undefined
  >(undefined);
  const [routineWeekdaysOverride, setRoutineWeekdaysOverride] = useState<number[] | undefined>(
    undefined
  );
  const [routineIntervalOverride, setRoutineIntervalOverride] = useState<number | undefined>(
    undefined
  );
  const [routineDurationTypeOverride, setRoutineDurationTypeOverride] = useState<
    RoutineDurationType | undefined
  >(undefined);
  const [routineDurationDaysOverride, setRoutineDurationDaysOverride] = useState<
    number | null | undefined
  >(undefined);
  const [routineEndDateOverride, setRoutineEndDateOverride] = useState<string | null>(null);
  const [routineStartDate, setRoutineStartDate] = useState<string>(effectiveToday);
  const [routineReminderOffset, setRoutineReminderOffset] = useState<number | null>(null);

  const [activeEditor, setActiveEditor] = useState<QuickAddEditor>(null);
  const [appliedTemplate, setAppliedTemplate] = useState<TaskTemplate | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const todayISO = getEffectiveTodayISO(dayStartsAt);
      const useCustomDefaults = flags.customGesturesAndDefaults;
      setInput('');
      setListening(false);
      setVoiceErrorMessage(null);
      speechService.stop();
      void speechService.checkAvailability().then((avail) => setVoiceSupported(avail));
      setAppliedTemplate(null);
      setRoutineModeOverride(undefined);
      setDateOverride(defaults?.dueDate);
      setTimeOverride(defaults?.dueTime);
      setPrayerAnchorOverride(defaults?.prayerAnchor);
      setEveningOverride(defaults?.isEvening);
      setPriorityOverride(
        defaults?.priority ?? (useCustomDefaults ? newTaskDefaults.priority : undefined)
      );
      setProjectOverride(
        defaults?.projectId !== undefined
          ? defaults.projectId
          : useCustomDefaults
            ? newTaskDefaults.projectId
            : undefined
      );
      setRecurrenceOverride(defaults?.recurrence);
      setDurationOverride(
        defaults?.estimatedMinutes !== undefined
          ? defaults.estimatedMinutes
          : useCustomDefaults
            ? newTaskDefaults.estimatedMinutes
            : undefined
      );
      setRemovedLabels([]);
      setExtraLabelIds(defaults?.labelIds ?? []);
      setRoutineRepeatOverride(undefined);
      setRoutineWeekdaysOverride(undefined);
      setRoutineIntervalOverride(undefined);
      setRoutineDurationTypeOverride(undefined);
      setRoutineDurationDaysOverride(undefined);
      setRoutineEndDateOverride(null);
      setRoutineStartDate(defaults?.dueDate || todayISO);
      setRoutineReminderOffset(null);
      setActiveEditor(null);
    } else if (!open && wasOpenRef.current) {
      speechService.stop();
      setListening(false);
    }
    wasOpenRef.current = open;
  }, [open, defaults, dayStartsAt, flags.customGesturesAndDefaults, newTaskDefaults]);

  const parsed: ParsedQuickAdd = useMemo(() => {
    if (!flags.quickAddNlp) {
      return {
        raw: input,
        title: input.trim(),
        dueDate: null,
        dueTime: null,
        prayerAnchor: null,
        isEvening: false,
        recurrence: null,
        projectName: null,
        labelNames: [],
        priority: 4 as Priority,
        estimatedMinutes: null,
        isRoutine: false,
        routineRepeatType: 'daily',
        routineWeekdays: [],
        routineIntervalDays: 1,
        routineDurationType: 'days',
        routineDurationDays: null,
      };
    }
    return parseQuickAddInput(input, effectiveToday);
  }, [input, flags.quickAddNlp, effectiveToday]);

  const isRoutineMode =
    flags.dailyRoutines &&
    (routineModeOverride !== undefined ? routineModeOverride : parsed.isRoutine);

  const effectiveDate = dateOverride !== undefined ? dateOverride : parsed.dueDate;
  const effectiveTime = timeOverride !== undefined ? timeOverride : parsed.dueTime;
  const effectivePrayerAnchor =
    flags.prayerTimes
      ? prayerAnchorOverride !== undefined
        ? prayerAnchorOverride
        : parsed.prayerAnchor
      : null;
  const effectiveEvening =
    eveningOverride !== undefined ? eveningOverride : parsed.isEvening;
  const effectivePriority =
    priorityOverride !== undefined ? priorityOverride : parsed.priority;
  const effectiveRecurrence =
    recurrenceOverride !== undefined ? recurrenceOverride : parsed.recurrence;
  const effectiveDuration =
    durationOverride !== undefined ? durationOverride : parsed.estimatedMinutes;

  const resolvedAnchorTime24 = effectivePrayerAnchor
    ? resolvePrayerAnchorTime24(
        effectivePrayerAnchor,
        (isRoutineMode ? routineStartDate : effectiveDate) || effectiveToday,
        prayer
      )
    : null;

  const timeChipLabel = effectivePrayerAnchor
    ? resolvedAnchorTime24
      ? `${formatPrayerAnchorLabel(effectivePrayerAnchor, language)} · ${formatTimeDisplay(resolvedAnchorTime24, language)}`
      : formatPrayerAnchorLabel(effectivePrayerAnchor, language)
    : effectiveTime
      ? formatTimeDisplay(effectiveTime, language)
      : isRoutineMode
        ? t.routines.timeOfDay
        : t.taskDetail.dueTime;

  const effectiveRoutineRepeat = routineRepeatOverride ?? parsed.routineRepeatType;
  const effectiveRoutineWeekdays = routineWeekdaysOverride ?? parsed.routineWeekdays;
  const effectiveRoutineInterval = routineIntervalOverride ?? parsed.routineIntervalDays;
  const effectiveRoutineDurationType =
    routineDurationTypeOverride ?? parsed.routineDurationType;
  const effectiveRoutineDurationDays =
    routineDurationDaysOverride !== undefined
      ? routineDurationDaysOverride
      : parsed.routineDurationDays ?? 30;

  const matchedProject = useMemo(() => {
    if (projectOverride !== undefined) {
      return projects.find((p) => p.id === projectOverride) ?? null;
    }
    if (parsed.projectName) {
      return (
        projects.find((p) => p.name.toLowerCase() === parsed.projectName!.toLowerCase()) ??
        null
      );
    }
    return null;
  }, [projectOverride, parsed.projectName, projects]);

  const effectiveProjectLabel =
    projectOverride === null
      ? t.quickAdd.noProject
      : matchedProject?.name || parsed.projectName || t.quickAdd.noProject;

  const activeParsedLabels = parsed.labelNames.filter((n) => !removedLabels.includes(n));

  const formatRoutineRepeatChip = () => {
    if (effectiveRoutineRepeat === 'daily') return t.routines.repeatDaily;
    if (effectiveRoutineRepeat === 'weekdays') {
      const days =
        effectiveRoutineWeekdays.length > 0
          ? effectiveRoutineWeekdays.map((d) => t.weekdaysShort[d]).join('، ')
          : t.routines.repeatWeekdays;
      return days;
    }
    return `${t.recurrence.intervalLabel} ${effectiveRoutineInterval} ${t.recurrence.days}`;
  };

  const formatRoutineDurationChip = () => {
    if (effectiveRoutineDurationType === 'forever') return t.routines.durationForever;
    if (effectiveRoutineDurationType === 'until') {
      return routineEndDateOverride
        ? formatDisplayDate(routineEndDateOverride, language, flags.hijriDates && useHijri, effectiveToday)
        : t.routines.durationUntil;
    }
    return `${effectiveRoutineDurationDays ?? 30} ${t.routines.daysWord}`;
  };

  const formatReminderChip = () => {
    if (routineReminderOffset === null) return t.routines.dailyReminder;
    if (routineReminderOffset === 0) return t.reminders.atTime;
    if (routineReminderOffset === 10) return t.reminders.min10;
    if (routineReminderOffset === 30) return t.reminders.min30;
    return t.reminders.hour1;
  };

  const slashTemplates = useMemo(() => {
    if (!flags.templates || taskTemplates.length === 0) return [];
    const trimmed = input.trimStart();
    if (!trimmed.startsWith('/')) return [];
    const q = trimmed.slice(1).trim().toLowerCase();
    return taskTemplates.filter(
      (tpl) =>
        !q ||
        tpl.name.toLowerCase().includes(q) ||
        tpl.title.toLowerCase().includes(q)
    );
  }, [flags.templates, taskTemplates, input]);

  const applyTemplateToQuickAdd = (tpl: TaskTemplate) => {
    setAppliedTemplate(tpl);
    setInput(tpl.title);
    setPriorityOverride(tpl.priority);
    setDurationOverride(tpl.estimatedMinutes);
    if (tpl.prayerAnchor) setPrayerAnchorOverride(tpl.prayerAnchor);
    if (tpl.projectId !== undefined) setProjectOverride(tpl.projectId);
    setExtraLabelIds([...tpl.labelIds]);
    setRoutineModeOverride(false);
    setActiveEditor(null);
  };

  const mapVoiceError = (reason: 'permission_denied' | 'unavailable' | 'speech_error') => {
    if (reason === 'permission_denied') return t.voice.permissionDenied;
    if (reason === 'unavailable') return t.voice.unavailable;
    return t.voice.errorHint;
  };

  const toggleVoiceDictation = async () => {
    if (listening) {
      await speechService.stopAsync();
      setListening(false);
      return;
    }
    setVoiceErrorMessage(null);
    const baseText = input.trim();
    const ok = await speechService.start(language, {
      onInterim: (chunk) => {
        setInput(baseText ? `${baseText} ${chunk}` : chunk);
      },
      onFinal: (chunk) => {
        setInput(baseText ? `${baseText} ${chunk}` : chunk);
      },
      onError: (reason) => {
        setListening(false);
        setVoiceErrorMessage(mapVoiceError(reason));
        if (reason === 'unavailable') {
          setVoiceSupported(false);
        }
      },
      onEnd: () => {
        setListening(false);
      },
    });
    setListening(ok);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    speechService.stop();
    setListening(false);
    const title = parsed.title || input.trim();
    if (!title || title.startsWith('/')) return;

    let finalProjectId: string | null = null;
    if (projectOverride !== undefined) {
      finalProjectId = projectOverride;
    } else if (matchedProject) {
      finalProjectId = matchedProject.id;
    } else if (parsed.projectName) {
      const created = await ensureProjectByName(parsed.projectName);
      finalProjectId = created.id;
    }

    const labelIds = [...extraLabelIds];
    for (const lblName of activeParsedLabels) {
      const lbl = await ensureLabelByName(lblName);
      if (!labelIds.includes(lbl.id)) labelIds.push(lbl.id);
    }

    if (isRoutineMode) {
      await createRoutine({
        title,
        repeatType: effectiveRoutineRepeat,
        weekdays:
          effectiveRoutineRepeat === 'weekdays'
            ? effectiveRoutineWeekdays.length > 0
              ? effectiveRoutineWeekdays
              : [new Date().getDay()]
            : [],
        intervalDays: effectiveRoutineInterval,
        startDate: routineStartDate || effectiveToday,
        durationType: effectiveRoutineDurationType,
        durationDays:
          effectiveRoutineDurationType === 'days' ? effectiveRoutineDurationDays ?? 30 : null,
        endDate:
          effectiveRoutineDurationType === 'until'
            ? routineEndDateOverride || addDaysISO(routineStartDate || effectiveToday, 29)
            : null,
        timeOfDay: effectivePrayerAnchor ? null : effectiveTime ?? null,
        prayerAnchor: effectivePrayerAnchor ?? null,
        reminderOffsetMinutes: routineReminderOffset,
        projectId: finalProjectId,
        labelIds,
        priority: effectivePriority,
      });
    } else {
      await createTask({
        title,
        notes: appliedTemplate?.notes ?? '',
        dueDate: effectiveDate ?? null,
        dueTime: effectivePrayerAnchor ? null : effectiveTime ?? null,
        prayerAnchor: effectivePrayerAnchor ?? null,
        isEvening: Boolean(effectiveEvening),
        priority: effectivePriority,
        projectId: finalProjectId,
        sectionId: defaults?.sectionId ?? null,
        labelIds,
        subtasks: appliedTemplate
          ? cloneSubtaskTreeWithFreshIds(appliedTemplate.subtasks, createId, true)
          : [],
        checklist: appliedTemplate
          ? cloneChecklistWithFreshIds(appliedTemplate.checklist, createId, true)
          : [],
        customFields: appliedTemplate?.customFields ? { ...appliedTemplate.customFields } : {},
        recurrence: flags.recurrence ? effectiveRecurrence ?? null : null,
        estimatedMinutes: flags.estimatedDuration ? effectiveDuration ?? null : null,
        status: defaults?.status ?? 'active',
      });
    }

    setQuickAddOpen(false);
  };

  const today = effectiveToday;
  const tomorrow = addDaysISO(today, 1);

  return (
    <BottomSheet open={open} onClose={() => setQuickAddOpen(false)} title={t.actions.quickAdd}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Task vs Daily Routine mode switcher */}
        {flags.dailyRoutines && (
          <div className="flex items-center p-1 rounded-xl bg-elevated border border-subtle">
            <button
              type="button"
              onClick={() => {
                setRoutineModeOverride(false);
                setActiveEditor(null);
              }}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
                !isRoutineMode ? 'bg-surface text-primary shadow-sm' : 'text-secondary'
              }`}
            >
              {t.routines.modeTask}
            </button>
            <button
              type="button"
              onClick={() => {
                setRoutineModeOverride(true);
                setActiveEditor(null);
              }}
              className={`flex-1 min-h-[40px] rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                isRoutineMode ? 'accent-bg shadow-sm' : 'text-secondary'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t.routines.modeRoutine}</span>
            </button>
          </div>
        )}

        <div>
          <label htmlFor="quick-add-input" className="sr-only">
            {t.actions.quickAdd}
          </label>
          <div className="flex items-center gap-2">
            <input
              id="quick-add-input"
              type="text"
              autoFocus
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                isRoutineMode
                  ? language === 'ar'
                    ? 'مثال: اقرأ ورد القرآن كل يوم لمدة 30 يوم'
                    : 'e.g. Read Quran every day for 30 days'
                  : t.quickAdd.placeholder
              }
              className="flex-1 min-w-0 min-h-[48px] px-4 py-3 rounded-xl bg-elevated border border-subtle text-primary placeholder:text-muted text-base focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            {flags.voiceInput && voiceSupported && (
              <button
                type="button"
                onClick={() => void toggleVoiceDictation()}
                aria-label={listening ? t.voice.stopDictation : t.voice.startDictation}
                title={listening ? t.voice.stopDictation : t.voice.startDictation}
                className={`min-w-[48px] min-h-[48px] rounded-xl border flex items-center justify-center shrink-0 transition-colors ${
                  listening
                    ? 'bg-rose-500 border-rose-500 text-white animate-pulse'
                    : 'bg-elevated border-subtle text-secondary hover:text-primary'
                }`}
              >
                {listening ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            )}
          </div>
          {listening && (
            <p className="mt-1.5 text-xs font-semibold text-rose-500">{t.voice.listening}</p>
          )}
          {voiceErrorMessage && (
            <p className="mt-1.5 text-xs text-amber-600 dark:text-amber-400">
              {voiceErrorMessage}
            </p>
          )}
          {flags.quickAddNlp && (
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              {t.quickAdd.hint}
              {flags.templates && taskTemplates.length > 0 ? ` · ${t.templates.slashHint}` : ''}
            </p>
          )}
        </div>

        {/* Slash-command Template Autocomplete */}
        {slashTemplates.length > 0 && (
          <div className="p-2 rounded-2xl bg-elevated border border-[var(--accent)]/40 space-y-1">
            <span className="text-[11px] font-bold text-muted px-2 block">
              {t.templates.createFromTemplate}
            </span>
            {slashTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplateToQuickAdd(tpl)}
                className="w-full min-h-[42px] px-3 py-1.5 rounded-xl bg-surface hover:border-[var(--accent)] border border-subtle text-start flex items-center justify-between gap-2"
              >
                <span className="text-xs font-bold text-primary truncate">{tpl.name}</span>
                <span className="text-[11px] text-muted truncate">{tpl.title}</span>
              </button>
            ))}
          </div>
        )}

        {appliedTemplate && (
          <div className="px-3 py-1.5 rounded-xl accent-soft-bg text-xs font-semibold flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <CopyPlus className="w-3.5 h-3.5" />
              <span>{appliedTemplate.name}</span>
            </span>
            <button
              type="button"
              onClick={() => setAppliedTemplate(null)}
              className="px-1.5 font-bold"
            >
              ×
            </button>
          </div>
        )}

        {/* Parsed preview title */}
        {parsed.title && parsed.title !== input.trim() && (
          <div className="px-3 py-2 rounded-xl bg-elevated/70 border border-subtle text-sm">
            <span className="text-muted text-xs">
              {isRoutineMode ? t.routines.routineLabel : t.quickAdd.parsedTitle}:{' '}
            </span>
            <span className="font-semibold text-primary">{parsed.title}</span>
          </div>
        )}

        {/* Live editable parsed chips */}
        <div className="flex flex-wrap gap-2">
          {isRoutineMode ? (
            <>
              {/* Routine Repeat Chip */}
              <button
                type="button"
                onClick={() =>
                  setActiveEditor(activeEditor === 'routineRepeat' ? null : 'routineRepeat')
                }
                className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border accent-soft-bg border-[var(--accent)]/30"
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{formatRoutineRepeatChip()}</span>
              </button>

              {/* Routine Duration Chip */}
              <button
                type="button"
                onClick={() =>
                  setActiveEditor(activeEditor === 'routineDuration' ? null : 'routineDuration')
                }
                className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border accent-soft-bg border-[var(--accent)]/30"
              >
                <CalendarClock className="w-3.5 h-3.5" />
                <span>{formatRoutineDurationChip()}</span>
              </button>

              {/* Routine Start Date Chip */}
              <button
                type="button"
                onClick={() =>
                  setActiveEditor(activeEditor === 'routineStart' ? null : 'routineStart')
                }
                className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-secondary"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {t.routines.startDate}:{' '}
                  {formatDisplayDate(
                    routineStartDate,
                    language,
                    flags.hijriDates && useHijri,
                    effectiveToday
                  )}
                </span>
              </button>

              {/* Time / Prayer Anchor Chip */}
              <button
                type="button"
                onClick={() => setActiveEditor(activeEditor === 'time' ? null : 'time')}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                  effectiveTime || effectivePrayerAnchor
                    ? 'accent-soft-bg border-[var(--accent)]/30'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{timeChipLabel}</span>
              </button>

              {/* Daily Reminder Chip */}
              {flags.reminders && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveEditor(activeEditor === 'routineReminder' ? null : 'routineReminder')
                  }
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                    routineReminderOffset !== null
                      ? 'accent-soft-bg border-[var(--accent)]/30'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>{formatReminderChip()}</span>
                </button>
              )}
            </>
          ) : (
            <>
              {/* Date Chip */}
              <button
                type="button"
                onClick={() => setActiveEditor(activeEditor === 'date' ? null : 'date')}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                  effectiveDate
                    ? 'accent-soft-bg border-[var(--accent)]/30'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>
                  {effectiveDate
                    ? formatDisplayDate(
                        effectiveDate,
                        language,
                        flags.hijriDates && useHijri,
                        effectiveToday
                      )
                    : t.quickAdd.noDate}
                </span>
              </button>

              {/* Time / Prayer Anchor Chip */}
              <button
                type="button"
                onClick={() => setActiveEditor(activeEditor === 'time' ? null : 'time')}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                  effectiveTime || effectivePrayerAnchor
                    ? 'accent-soft-bg border-[var(--accent)]/30'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{timeChipLabel}</span>
              </button>

              {/* Evening toggle */}
              {flags.eveningSection && (
                <button
                  type="button"
                  onClick={() => setEveningOverride(!effectiveEvening)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                    effectiveEvening
                      ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  <span>{t.quickAdd.evening}</span>
                </button>
              )}

              {/* Recurrence chip */}
              {flags.recurrence && (
                <button
                  type="button"
                  onClick={() =>
                    setActiveEditor(activeEditor === 'recurrence' ? null : 'recurrence')
                  }
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                    effectiveRecurrence
                      ? 'accent-soft-bg border-[var(--accent)]/30'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>{formatRecurrenceLabel(effectiveRecurrence ?? null, language)}</span>
                </button>
              )}

              {/* Duration chip */}
              {flags.estimatedDuration && (
                <button
                  type="button"
                  onClick={() => setActiveEditor(activeEditor === 'duration' ? null : 'duration')}
                  className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                    effectiveDuration
                      ? 'accent-soft-bg border-[var(--accent)]/30'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" />
                  <span className="tabular-nums">
                    {effectiveDuration ? `${effectiveDuration}m` : t.taskDetail.duration}
                  </span>
                </button>
              )}
            </>
          )}

          {/* Shared Priority, Project & Label chips */}
          <button
            type="button"
            onClick={() => {
              const next: Priority =
                effectivePriority === 4 ? 1 : ((effectivePriority + 1) as Priority);
              setPriorityOverride(next);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-primary transition-colors"
          >
            <Flag
              className="w-3.5 h-3.5"
              style={{ color: getPriorityColor(effectivePriority, priorityStyles) }}
            />
            <span>{getPriorityLabel(effectivePriority, language, priorityStyles)}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveEditor(activeEditor === 'project' ? null : 'project')}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-primary"
          >
            <Folder className="w-3.5 h-3.5" style={{ color: matchedProject?.color }} />
            <span>{effectiveProjectLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveEditor(activeEditor === 'labels' ? null : 'labels')}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-secondary"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>{t.taskDetail.labels}</span>
          </button>

          {flags.templates && taskTemplates.length > 0 && !isRoutineMode && (
            <button
              type="button"
              onClick={() => setActiveEditor(activeEditor === 'templates' ? null : 'templates')}
              className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-secondary"
            >
              <CopyPlus className="w-3.5 h-3.5 accent-text" />
              <span>{t.templates.createFromTemplate}</span>
            </button>
          )}

          {activeParsedLabels.map((lbl) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setRemovedLabels([...removedLabels, lbl])}
              className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
            >
              @{lbl} ×
            </button>
          ))}
        </div>

        {/* Inline Routine Editors */}
        {activeEditor === 'routineRepeat' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle space-y-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'daily', label: t.routines.repeatDaily },
                  { id: 'weekdays', label: t.routines.repeatWeekdays },
                  { id: 'interval', label: t.routines.repeatInterval },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setRoutineRepeatOverride(opt.id)}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold border ${
                    effectiveRoutineRepeat === opt.id
                      ? 'accent-bg border-transparent'
                      : 'bg-surface border-subtle text-secondary'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {effectiveRoutineRepeat === 'weekdays' && (
              <div className="flex flex-wrap gap-1.5">
                {t.weekdaysShort.map((label, dayIdx) => {
                  const active = effectiveRoutineWeekdays.includes(dayIdx);
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? effectiveRoutineWeekdays.filter((d) => d !== dayIdx)
                          : [...effectiveRoutineWeekdays, dayIdx];
                        setRoutineWeekdaysOverride(next);
                      }}
                      className={`min-h-[38px] px-2.5 rounded-lg text-xs border ${
                        active
                          ? 'accent-soft-bg border-[var(--accent)] font-bold'
                          : 'bg-surface border-subtle text-muted'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {effectiveRoutineRepeat === 'interval' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">{t.routines.everyNDays}</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={effectiveRoutineInterval}
                  onChange={(e) =>
                    setRoutineIntervalOverride(Math.max(1, Number(e.target.value) || 1))
                  }
                  className="w-20 min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-sm text-center tabular-nums"
                />
              </div>
            )}
          </div>
        )}

        {activeEditor === 'routineDuration' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle space-y-3">
            <div className="flex flex-wrap gap-2">
              {([7, 14, 30, 90] as const).map((days) => {
                const active =
                  effectiveRoutineDurationType === 'days' &&
                  effectiveRoutineDurationDays === days;
                return (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setRoutineDurationTypeOverride('days');
                      setRoutineDurationDaysOverride(days);
                      setActiveEditor(null);
                    }}
                    className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold border tabular-nums ${
                      active
                        ? 'accent-bg border-transparent'
                        : 'bg-surface border-subtle text-secondary'
                    }`}
                  >
                    {days} {t.routines.daysWord}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setRoutineDurationTypeOverride('until')}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold border ${
                  effectiveRoutineDurationType === 'until'
                    ? 'accent-bg border-transparent'
                    : 'bg-surface border-subtle text-secondary'
                }`}
              >
                {t.routines.durationUntil}
              </button>

              <button
                type="button"
                onClick={() => {
                  setRoutineDurationTypeOverride('forever');
                  setRoutineDurationDaysOverride(null);
                  setActiveEditor(null);
                }}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-semibold border ${
                  effectiveRoutineDurationType === 'forever'
                    ? 'accent-bg border-transparent'
                    : 'bg-surface border-subtle text-secondary'
                }`}
              >
                {t.routines.durationForever}
              </button>
            </div>

            {effectiveRoutineDurationType === 'until' && (
              <input
                type="date"
                value={routineEndDateOverride || addDaysISO(routineStartDate, 29)}
                min={routineStartDate}
                onChange={(e) => setRoutineEndDateOverride(e.target.value || null)}
                className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs"
              />
            )}
          </div>
        )}

        {activeEditor === 'routineStart' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex items-center gap-2">
            <span className="text-xs text-muted">{t.routines.startDate}</span>
            <input
              type="date"
              value={routineStartDate}
              onChange={(e) => setRoutineStartDate(e.target.value || effectiveToday)}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs"
            />
          </div>
        )}

        {activeEditor === 'routineReminder' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            {[
              { label: t.routines.noReminder, offset: null },
              { label: t.reminders.atTime, offset: 0 },
              { label: t.reminders.min10, offset: 10 },
              { label: t.reminders.min30, offset: 30 },
              { label: t.reminders.hour1, offset: 60 },
            ].map((opt) => (
              <button
                key={String(opt.offset)}
                type="button"
                onClick={async () => {
                  if (opt.offset !== null) {
                    await notificationService.requestPermission();
                  }
                  setRoutineReminderOffset(opt.offset);
                  setActiveEditor(null);
                }}
                className={`min-h-[40px] px-3 rounded-lg text-xs font-medium border ${
                  routineReminderOffset === opt.offset
                    ? 'accent-bg border-transparent'
                    : 'bg-surface border-subtle text-secondary'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {/* Inline Mini Editors for Task Chips */}
        {activeEditor === 'date' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDateOverride(today);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
            >
              {language === 'ar' ? 'اليوم' : 'Today'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDateOverride(tomorrow);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
            >
              {language === 'ar' ? 'غداً' : 'Tomorrow'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDateOverride(null);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium text-muted"
            >
              {t.quickAdd.noDate}
            </button>
            <input
              type="date"
              value={effectiveDate || ''}
              onChange={(e) => setDateOverride(e.target.value || null)}
              className="min-h-[40px] px-2.5 rounded-lg bg-surface border border-subtle text-xs"
            />
          </div>
        )}

        {activeEditor === 'time' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle space-y-2">
            <PrayerAnchorPicker
              compact
              timeValue={effectiveTime ?? null}
              anchorValue={effectivePrayerAnchor ?? null}
              dateISO={(isRoutineMode ? routineStartDate : effectiveDate) || effectiveToday}
              onChangeTime={(t24) => {
                setPrayerAnchorOverride(null);
                setTimeOverride(t24);
              }}
              onChangeAnchor={(anc) => {
                setPrayerAnchorOverride(anc);
                if (anc) setTimeOverride(null);
              }}
            />
          </div>
        )}

        {activeEditor === 'project' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setProjectOverride(null);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
            >
              {t.quickAdd.noProject}
            </button>
            {projects
              .filter((p) => !p.archived)
              .map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    setProjectOverride(proj.id);
                    setActiveEditor(null);
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium flex items-center gap-1.5"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: proj.color }}
                  />
                  <span>{proj.name}</span>
                </button>
              ))}
          </div>
        )}

        {activeEditor === 'recurrence' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            {(
              [
                { label: t.recurrence.none, rule: null },
                { label: t.recurrence.daily, rule: { type: 'daily', interval: 1 } },
                { label: t.recurrence.weekly, rule: { type: 'weekly', interval: 1 } },
                { label: t.recurrence.monthly, rule: { type: 'monthly', interval: 1 } },
                {
                  label: t.recurrence.after_completion,
                  rule: { type: 'after_completion', interval: 3, customUnit: 'days' },
                },
              ] as Array<{ label: string; rule: RecurrenceRule | null }>
            ).map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setRecurrenceOverride(opt.rule);
                  setActiveEditor(null);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {activeEditor === 'duration' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            {[10, 15, 30, 45, 60, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => {
                  setDurationOverride(mins);
                  setActiveEditor(null);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium tabular-nums"
              >
                {mins}m
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setDurationOverride(null);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs text-muted"
            >
              ×
            </button>
          </div>
        )}

        {activeEditor === 'labels' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            {labels.map((lbl) => {
              const selected = extraLabelIds.includes(lbl.id);
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() =>
                    setExtraLabelIds(
                      selected
                        ? extraLabelIds.filter((x) => x !== lbl.id)
                        : [...extraLabelIds, lbl.id]
                    )
                  }
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-medium ${
                    selected
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-surface border-subtle text-secondary'
                  }`}
                >
                  @{lbl.name}
                </button>
              );
            })}
          </div>
        )}

        {activeEditor === 'templates' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle space-y-1.5">
            {taskTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplateToQuickAdd(tpl)}
                className="w-full min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-semibold text-start flex items-center justify-between gap-2"
              >
                <span className="truncate text-primary">{tpl.name}</span>
                <span className="text-[11px] text-muted truncate">{tpl.title}</span>
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setQuickAddOpen(false)}
            className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-secondary hover:bg-elevated"
          >
            {t.actions.cancel}
          </button>
          <button
            type="submit"
            disabled={!(parsed.title || input.trim())}
            className="min-h-[44px] px-5 rounded-xl text-sm font-bold accent-bg flex items-center gap-2 disabled:opacity-40 transition-opacity"
          >
            <Send className="w-4 h-4" />
            <span>{isRoutineMode ? t.routines.createRoutine : t.actions.addTask}</span>
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
