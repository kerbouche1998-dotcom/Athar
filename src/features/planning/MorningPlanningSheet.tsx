import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Plus,
  Star,
  Sun,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getPriorityColor, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { addDaysISO, formatDisplayDate, getEffectiveTodayISO } from '../../utils/dates';
import { formatDurationHM } from '../../utils/focus';
import {
  computeDayCapacityStats,
  getMorningCandidateTasks,
  getMorningOverdueAndPending,
  getTaskEstimatedMinutes,
} from '../../utils/planning';

export function MorningPlanningSheet() {
  const open = useTaskStore((s) => s.morningPlanningOpen);
  const setOpen = useTaskStore((s) => s.setMorningPlanningOpen);
  const tasks = useTaskStore((s) => s.tasks);
  const projects = useTaskStore((s) => s.projects);
  const dailyLogs = useTaskStore((s) => s.dailyLogs);
  const updateTask = useTaskStore((s) => s.updateTask);
  const archiveTask = useTaskStore((s) => s.archiveTask);
  const upsertDailyLog = useTaskStore((s) => s.upsertDailyLog);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const planning = useSettingsStore((s) => s.planning);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const todayISO = getEffectiveTodayISO(dayStartsAt);
  const tomorrowISO = addDaysISO(todayISO, 1);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [rescheduleTaskId, setRescheduleTaskId] = useState<string | null>(null);
  const [selectedTopIds, setSelectedTopIds] = useState<string[]>([]);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    const justOpened = open && !wasOpenRef.current;
    wasOpenRef.current = open;
    if (!justOpened) return;
    setStep(1);
    setRescheduleTaskId(null);
    const existingLog = dailyLogs.find((d) => d.dateISO === todayISO);
    const activeIds = new Set(tasks.filter((tk) => tk.status === 'active').map((tk) => tk.id));
    setSelectedTopIds(
      (existingLog?.topPriorityTaskIds ?? []).filter((id) => activeIds.has(id)).slice(0, 3)
    );
  }, [open, todayISO, dailyLogs, tasks]);

  const overdueTasks = useMemo(
    () => getMorningOverdueAndPending(tasks, todayISO),
    [tasks, todayISO]
  );

  const candidateTasks = useMemo(
    () => getMorningCandidateTasks(tasks, todayISO),
    [tasks, todayISO]
  );

  const todayActiveTasks = useMemo(
    () =>
      tasks
        .filter((tk) => tk.status === 'active' && tk.dueDate === todayISO)
        .sort((a, b) => a.priority - b.priority || a.order - b.order),
    [tasks, todayISO]
  );

  const capacity = useMemo(
    () => computeDayCapacityStats(todayActiveTasks, planning.availableHoursPerDay),
    [todayActiveTasks, planning.availableHoursPerDay]
  );

  const projectById = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.id, p])),
    [projects]
  );

  const toggleTopPriority = (taskId: string) => {
    setSelectedTopIds((prev) => {
      if (prev.includes(taskId)) {
        return prev.filter((id) => id !== taskId);
      }
      if (prev.length >= 3) return prev;
      return [...prev, taskId];
    });
  };

  const handleFinish = async () => {
    await upsertDailyLog(todayISO, {
      topPriorityTaskIds: selectedTopIds,
      morningPlanCompletedAt: new Date().toISOString(),
    });
    setOpen(false);
  };

  const progressPct = Math.min(100, Math.round(capacity.ratio * 100));

  return (
    <BottomSheet
      open={open}
      onClose={() => setOpen(false)}
      title={t.planning.morningTitle}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5">
        {/* Step Indicator */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-muted">
            <span className="font-semibold">
              {t.planning.stepOf
                .replace('{step}', String(step))
                .replace('{total}', '5')}
            </span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setStep(n as 1 | 2 | 3 | 4 | 5)}
                  aria-label={`Step ${n}`}
                  className={`h-2 rounded-full transition-all ${
                    n === step
                      ? 'w-6 accent-bg'
                      : n < step
                        ? 'w-2.5 bg-[var(--accent)]/60'
                        : 'w-2.5 bg-slate-300 dark:bg-slate-700'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* STEP 1: Unfinished & Overdue */}
        {step === 1 && (
          <div className="space-y-3">
            <h3 className="text-base font-bold text-primary flex items-center gap-2">
              <Calendar className="w-4 h-4 accent-text" />
              <span>{t.planning.step1Title}</span>
            </h3>

            {overdueTasks.length === 0 ? (
              <div className="p-6 rounded-2xl bg-elevated border border-subtle text-center">
                <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-500" />
                <p className="text-sm text-secondary">{t.planning.step1Empty}</p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[48dvh] overflow-y-auto pe-1">
                {overdueTasks.map((task) => {
                  const proj = task.projectId ? projectById[task.projectId] : null;
                  const showPicker = rescheduleTaskId === task.id;
                  return (
                    <div
                      key={task.id}
                      className="p-3 rounded-2xl bg-elevated border border-subtle space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-primary">{task.title}</p>
                          <p className="text-xs text-rose-500 mt-0.5 tabular-nums">
                            {formatDisplayDate(
                              task.dueDate,
                              language,
                              flags.hijriDates && useHijri,
                              todayISO
                            )}
                            {proj ? ` · ${proj.name}` : ''}
                          </p>
                        </div>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0 mt-1.5"
                          style={{ backgroundColor: getPriorityColor(task.priority, priorityStyles) }}
                        />
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            updateTask(task.id, { dueDate: todayISO, isEvening: false })
                          }
                          className="min-h-[38px] px-3 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1"
                        >
                          <Sun className="w-3.5 h-3.5" />
                          <span>{t.planning.moveToToday}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setRescheduleTaskId(showPicker ? null : task.id)
                          }
                          className="min-h-[38px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary flex items-center gap-1"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{t.planning.reschedule}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => archiveTask(task.id)}
                          className="min-h-[38px] px-3 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1"
                        >
                          <Archive className="w-3.5 h-3.5" />
                          <span>{t.planning.dropTask}</span>
                        </button>
                      </div>

                      {showPicker && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-subtle">
                          <button
                            type="button"
                            onClick={async () => {
                              await updateTask(task.id, {
                                dueDate: tomorrowISO,
                                isEvening: false,
                              });
                              setRescheduleTaskId(null);
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-surface border border-subtle text-xs font-medium"
                          >
                            {t.actions.postpone}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await updateTask(task.id, {
                                dueDate: addDaysISO(todayISO, 7),
                                isEvening: false,
                              });
                              setRescheduleTaskId(null);
                            }}
                            className="min-h-[36px] px-2.5 rounded-lg bg-surface border border-subtle text-xs font-medium"
                          >
                            +7 {t.stats.daysUnit}
                          </button>
                          <input
                            type="date"
                            value={task.dueDate ?? todayISO}
                            onChange={async (e) => {
                              if (!e.target.value) return;
                              await updateTask(task.id, {
                                dueDate: e.target.value,
                                isEvening: false,
                              });
                              setRescheduleTaskId(null);
                            }}
                            aria-label={t.planning.reschedule}
                            className="min-h-[36px] px-2 rounded-lg bg-surface border border-subtle text-xs text-primary"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Pick tasks for today */}
        {step === 2 && (
          <div className="space-y-3">
            <div>
              <h3 className="text-base font-bold text-primary">{t.planning.step2Title}</h3>
              <p className="text-xs text-muted mt-0.5">{t.planning.step2Subtitle}</p>
            </div>

            {candidateTasks.length === 0 ? (
              <div className="p-6 rounded-2xl bg-elevated border border-subtle text-center">
                <p className="text-sm text-secondary">{t.planning.step2Empty}</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[48dvh] overflow-y-auto pe-1">
                {candidateTasks.slice(0, 30).map((task) => {
                  const proj = task.projectId ? projectById[task.projectId] : null;
                  return (
                    <div
                      key={task.id}
                      className="p-3 rounded-2xl bg-elevated border border-subtle flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-primary truncate">
                          {task.title}
                        </p>
                        <p className="text-xs text-muted mt-0.5 tabular-nums truncate">
                          {task.dueDate
                            ? formatDisplayDate(
                                task.dueDate,
                                language,
                                flags.hijriDates && useHijri,
                                todayISO
                              )
                            : t.quickAdd.noDate}
                          {proj ? ` · ${proj.name}` : ''} · {getTaskEstimatedMinutes(task)}
                          {t.focus.minutesShort}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateTask(task.id, { dueDate: todayISO, isEvening: false })
                        }
                        className="min-h-[40px] px-3 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{t.planning.addToToday}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 3: Estimated Time vs Available Hours */}
        {step === 3 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-primary flex items-center gap-2">
              <Clock className="w-4 h-4 accent-text" />
              <span>{t.planning.step3Title}</span>
            </h3>

            <div className="p-4 rounded-2xl bg-elevated border border-subtle space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted">{t.planning.estimatedToday}</span>
                <span className="font-bold text-primary tabular-nums">
                  {formatDurationHM(capacity.estimatedMinutes, language)} /{' '}
                  {planning.availableHoursPerDay} {t.planning.hoursUnit}
                </span>
              </div>

              <div className="h-3 w-full rounded-full bg-surface border border-subtle overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    capacity.isOverbooked ? 'bg-rose-500' : 'accent-bg'
                  }`}
                  style={{ width: `${progressPct}%` }}
                />
              </div>

              {capacity.isOverbooked ? (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-700 dark:text-rose-300 flex items-start gap-2 text-xs font-medium">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{t.planning.overbookedWarning}</span>
                </div>
              ) : (
                <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                  {t.planning.balancedLoad}
                </p>
              )}
            </div>

            {todayActiveTasks.length > 0 && (
              <div className="space-y-2 max-h-[34dvh] overflow-y-auto pe-1">
                {todayActiveTasks.map((task) => (
                  <div
                    key={task.id}
                    className="px-3 py-2.5 rounded-xl bg-elevated border border-subtle flex items-center justify-between gap-2"
                  >
                    <span className="text-xs font-semibold text-primary truncate">
                      {task.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-xs text-muted tabular-nums">
                        {getTaskEstimatedMinutes(task)} {t.focus.minutesShort}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          updateTask(task.id, { dueDate: tomorrowISO, isEvening: false })
                        }
                        className="min-h-[34px] px-2.5 rounded-lg bg-surface border border-subtle text-[11px] font-semibold text-secondary"
                      >
                        {t.actions.postpone}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* STEP 4: Top 3 Priorities */}
        {step === 4 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-primary flex items-center gap-2">
                <Star className="w-4 h-4 text-amber-500" />
                <span>{t.planning.step4Title}</span>
              </h3>
              <span className="text-xs font-bold accent-text tabular-nums">
                {t.planning.step4Limit.replace('{count}', String(selectedTopIds.length))}
              </span>
            </div>

            {todayActiveTasks.length === 0 ? (
              <div className="p-6 rounded-2xl bg-elevated border border-subtle text-center">
                <p className="text-sm text-secondary">{t.empty.today}</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[46dvh] overflow-y-auto pe-1">
                {todayActiveTasks.map((task) => {
                  const isPicked = selectedTopIds.includes(task.id);
                  const limitReached = !isPicked && selectedTopIds.length >= 3;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      disabled={limitReached}
                      onClick={() => toggleTopPriority(task.id)}
                      className={`w-full min-h-[48px] px-3.5 py-2.5 rounded-2xl border text-start flex items-center justify-between gap-3 transition-colors ${
                        isPicked
                          ? 'accent-soft-bg border-[var(--accent)]'
                          : 'bg-elevated border-subtle disabled:opacity-45'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                            isPicked
                              ? 'accent-bg border-transparent'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {isPicked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <span className="text-sm font-semibold text-primary truncate">
                          {task.title}
                        </span>
                      </div>
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: getPriorityColor(task.priority, priorityStyles) }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 5: Summary */}
        {step === 5 && (
          <div className="space-y-4">
            <h3 className="text-base font-bold text-primary flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
              <span>{t.planning.stepSummaryTitle}</span>
            </h3>

            <div className="grid grid-cols-3 gap-2">
              <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
                <span className="text-lg font-bold tabular-nums text-primary block">
                  {todayActiveTasks.length}
                </span>
                <span className="text-[11px] text-muted">{t.planning.summaryTasksCount}</span>
              </div>
              <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
                <span className="text-lg font-bold tabular-nums text-primary block">
                  {formatDurationHM(capacity.estimatedMinutes, language)}
                </span>
                <span className="text-[11px] text-muted">{t.planning.estimatedToday}</span>
              </div>
              <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
                <span className="text-lg font-bold tabular-nums text-primary block">
                  {selectedTopIds.length}
                </span>
                <span className="text-[11px] text-muted">{t.planning.summaryTopCount}</span>
              </div>
            </div>

            {selectedTopIds.length > 0 && (
              <div className="p-3.5 rounded-2xl bg-elevated border border-subtle space-y-2">
                <p className="text-xs font-bold text-muted">{t.planning.topPrioritiesTitle}</p>
                <ul className="space-y-1.5">
                  {selectedTopIds.map((id, index) => {
                    const tk = tasks.find((x) => x.id === id);
                    if (!tk) return null;
                    return (
                      <li
                        key={id}
                        className="text-sm font-semibold text-primary flex items-center gap-2"
                      >
                        <span className="w-5 h-5 rounded-full accent-bg text-[11px] flex items-center justify-center shrink-0 tabular-nums">
                          {index + 1}
                        </span>
                        <span className="truncate">{tk.title}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        )}

        {/* Footer Controls */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-subtle">
          <button
            type="button"
            disabled={step === 1}
            onClick={() => setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4 | 5)}
            className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-primary disabled:opacity-40"
          >
            {t.actions.back}
          </button>

          {step < 5 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(5, s + 1) as 1 | 2 | 3 | 4 | 5)}
              className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
            >
              {t.actions.next}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
            >
              {t.planning.finishPlanning}
            </button>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}
