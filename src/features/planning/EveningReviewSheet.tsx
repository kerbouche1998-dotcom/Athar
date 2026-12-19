import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  Calendar,
  Check,
  CheckCircle2,
  Moon,
  Sparkles,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { MoodEmoji } from '../../types';
import { addDaysISO, getEffectiveTodayISO } from '../../utils/dates';
import { formatDurationHM } from '../../utils/focus';
import { getEveningUnfinishedTasks } from '../../utils/planning';
import {
  buildCompletionSet,
  isRoutineDoneOnDate,
  isRoutineDueOnDate,
} from '../../utils/routines';

const MOOD_EMOJIS: MoodEmoji[] = ['😄', '🙂', '😐', '😔', '😫'];

export function EveningReviewSheet() {
  const open = useTaskStore((s) => s.eveningReviewOpen);
  const setOpen = useTaskStore((s) => s.setEveningReviewOpen);
  const tasks = useTaskStore((s) => s.tasks);
  const history = useTaskStore((s) => s.history);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const focusSessions = useTaskStore((s) => s.focusSessions);
  const dailyLogs = useTaskStore((s) => s.dailyLogs);
  const updateTask = useTaskStore((s) => s.updateTask);
  const archiveTask = useTaskStore((s) => s.archiveTask);
  const toggleRoutineCompletion = useTaskStore((s) => s.toggleRoutineCompletion);
  const upsertDailyLog = useTaskStore((s) => s.upsertDailyLog);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const todayISO = getEffectiveTodayISO(dayStartsAt);
  const tomorrowISO = addDaysISO(todayISO, 1);

  const [note, setNote] = useState('');
  const [mood, setMood] = useState<MoodEmoji | null>(null);
  const [rescheduleId, setRescheduleId] = useState<string | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;
    const existingLog = dailyLogs.find((d) => d.dateISO === todayISO);
    setNote(existingLog?.note ?? '');
    setMood(existingLog?.mood ?? null);
    setRescheduleId(null);
  }, [open, todayISO, dailyLogs]);

  const completionSet = useMemo(
    () => buildCompletionSet(routineCompletions),
    [routineCompletions]
  );

  const dueRoutinesToday = useMemo(() => {
    if (!flags.dailyRoutines) return [];
    return routines.filter((r) => isRoutineDueOnDate(r, todayISO));
  }, [routines, todayISO, flags.dailyRoutines]);

  const uncheckedRoutines = useMemo(
    () =>
      dueRoutinesToday.filter(
        (r) => !isRoutineDoneOnDate(r.id, todayISO, completionSet)
      ),
    [dueRoutinesToday, todayISO, completionSet]
  );

  const routinesDoneCount = dueRoutinesToday.length - uncheckedRoutines.length;

  const finishedTodayTasksCount = useMemo(() => {
    let count = 0;
    for (const h of history) {
      const dt = new Date(h.completedAt);
      if (!Number.isNaN(dt.getTime()) && getEffectiveTodayISO(dayStartsAt, dt) === todayISO) {
        count += 1;
      }
    }
    return count;
  }, [history, dayStartsAt, todayISO]);

  const focusMinutesToday = useMemo(() => {
    let total = 0;
    for (const s of focusSessions) {
      if (s.phase !== 'focus') continue;
      const dt = new Date(s.startedAt);
      if (!Number.isNaN(dt.getTime()) && getEffectiveTodayISO(dayStartsAt, dt) === todayISO) {
        total += s.durationMinutes;
      }
    }
    return total;
  }, [focusSessions, dayStartsAt, todayISO]);

  const unfinishedTasks = useMemo(
    () => getEveningUnfinishedTasks(tasks, todayISO),
    [tasks, todayISO]
  );

  const handleSave = async () => {
    await upsertDailyLog(todayISO, {
      note: note.trim(),
      mood,
      eveningReviewCompletedAt: new Date().toISOString(),
    });
    setOpen(false);
  };

  return (
    <BottomSheet
      open={open}
      onClose={() => setOpen(false)}
      title={t.planning.eveningTitle}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5">
        {/* Finished Today Summary */}
        <section className="space-y-2">
          <h3 className="text-xs font-bold text-muted flex items-center gap-1.5">
            <Moon className="w-3.5 h-3.5 text-indigo-500" />
            <span>{t.planning.finishedTodayLabel}</span>
          </h3>
          <div className="grid grid-cols-3 gap-2">
            <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
              <span className="text-lg font-bold tabular-nums text-primary block">
                {finishedTodayTasksCount}
              </span>
              <span className="text-[11px] text-muted">{t.planning.tasksCountLabel}</span>
            </div>
            <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
              <span className="text-lg font-bold tabular-nums text-primary block">
                {formatDurationHM(focusMinutesToday, language)}
              </span>
              <span className="text-[11px] text-muted">{t.planning.focusMinutesLabel}</span>
            </div>
            <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
              <span className="text-lg font-bold tabular-nums text-primary block">
                {routinesDoneCount}/{dueRoutinesToday.length}
              </span>
              <span className="text-[11px] text-muted">{t.planning.routinesDoneLabel}</span>
            </div>
          </div>
        </section>

        {/* Unfinished Tasks */}
        <section className="space-y-2.5">
          <h3 className="text-sm font-bold text-primary">
            {t.planning.unfinishedTitle} ({unfinishedTasks.length})
          </h3>
          {unfinishedTasks.length === 0 ? (
            <div className="p-4 rounded-2xl bg-elevated border border-subtle flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{t.planning.unfinishedEmpty}</span>
            </div>
          ) : (
            <div className="space-y-2 max-h-[28dvh] overflow-y-auto pe-1">
              {unfinishedTasks.map((task) => {
                const showPicker = rescheduleId === task.id;
                return (
                  <div
                    key={task.id}
                    className="p-3 rounded-2xl bg-elevated border border-subtle space-y-2"
                  >
                    <p className="text-sm font-semibold text-primary">{task.title}</p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          updateTask(task.id, { dueDate: tomorrowISO, isEvening: false })
                        }
                        className="min-h-[36px] px-3 rounded-xl accent-soft-bg text-xs font-bold"
                      >
                        {t.planning.moveToTomorrow}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRescheduleId(showPicker ? null : task.id)
                        }
                        className="min-h-[36px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary flex items-center gap-1"
                      >
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{t.planning.reschedule}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => archiveTask(task.id)}
                        className="min-h-[36px] px-3 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1"
                      >
                        <Archive className="w-3.5 h-3.5" />
                        <span>{t.planning.dropTask}</span>
                      </button>
                    </div>
                    {showPicker && (
                      <div className="flex items-center gap-2 pt-1 border-t border-subtle">
                        <input
                          type="date"
                          value={task.dueDate ?? todayISO}
                          onChange={async (e) => {
                            if (!e.target.value) return;
                            await updateTask(task.id, {
                              dueDate: e.target.value,
                              isEvening: false,
                            });
                            setRescheduleId(null);
                          }}
                          aria-label={t.planning.reschedule}
                          className="min-h-[36px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Unchecked Routines */}
        {uncheckedRoutines.length > 0 && (
          <section className="space-y-2">
            <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 accent-text" />
              <span>{t.planning.uncheckedRoutinesTitle}</span>
            </h3>
            <div className="space-y-1.5">
              {uncheckedRoutines.map((routine) => (
                <div
                  key={routine.id}
                  className="px-3 py-2 rounded-xl bg-elevated border border-subtle flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-semibold text-primary truncate">
                    {routine.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleRoutineCompletion(routine.id, todayISO)}
                    className="min-h-[36px] px-3 rounded-lg accent-soft-bg text-xs font-bold flex items-center gap-1 shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{t.planning.quickCheckIn}</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Mood & Daily Note */}
        <section className="space-y-3 pt-1 border-t border-subtle">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-muted block">
              {t.planning.moodLabel}
            </span>
            <div className="flex items-center gap-2">
              {MOOD_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setMood(mood === emoji ? null : emoji)}
                  aria-label={`Mood ${emoji}`}
                  aria-pressed={mood === emoji}
                  className={`min-w-[46px] min-h-[46px] rounded-2xl text-xl flex items-center justify-center border transition-transform ${
                    mood === emoji
                      ? 'accent-soft-bg border-[var(--accent)] scale-105'
                      : 'bg-elevated border-subtle hover:scale-105'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-semibold text-muted">{t.planning.noteLabel}</span>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t.planning.notePlaceholder}
              className="w-full p-3 rounded-2xl bg-elevated border border-subtle text-sm text-primary resize-none"
            />
          </label>
        </section>

        {/* Save Button */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-subtle">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-primary"
          >
            {t.actions.cancel}
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
          >
            {t.planning.saveEveningReview}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
