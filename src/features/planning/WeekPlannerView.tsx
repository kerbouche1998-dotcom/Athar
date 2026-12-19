import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarRange,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Plus,
  Repeat,
} from 'lucide-react';
import { getPriorityColor, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Task } from '../../types';
import {
  addDaysISO,
  formatDisplayDate,
  getEffectiveTodayISO,
  getWeekDatesISO,
  parseDateISO,
} from '../../utils/dates';
import { formatDurationHM } from '../../utils/focus';
import {
  computeDayCapacityStats,
  getTaskEstimatedMinutes,
} from '../../utils/planning';
import { isRoutineDueOnDate } from '../../utils/routines';

export function WeekPlannerView() {
  const tasks = useTaskStore((s) => s.tasks);
  const routines = useTaskStore((s) => s.routines);
  const projects = useTaskStore((s) => s.projects);
  const updateTask = useTaskStore((s) => s.updateTask);
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const weekStartDay = useSettingsStore((s) => s.weekStartDay);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const planning = useSettingsStore((s) => s.planning);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const todayISO = getEffectiveTodayISO(dayStartsAt);
  const [anchorISO, setAnchorISO] = useState(todayISO);
  const [dragOverDay, setDragOverDay] = useState<string | null>(null);

  const weekDays = useMemo(
    () =>
      getWeekDatesISO(anchorISO, weekStartDay).map((iso) => {
        const dt = parseDateISO(iso);
        return {
          iso,
          weekday: t.weekdays[dt.getDay()],
          shortLabel: formatDisplayDate(iso, language, useHijri),
          isToday: iso === todayISO,
        };
      }),
    [anchorISO, weekStartDay, t.weekdays, language, useHijri, todayISO]
  );

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const tasksByDay = useMemo(() => {
    const map = new Map<string, Task[]>();
    for (const d of weekDays) {
      map.set(d.iso, []);
    }
    for (const task of tasks) {
      if (task.status !== 'active' || !task.dueDate) continue;
      const bucket = map.get(task.dueDate);
      if (bucket) bucket.push(task);
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.priority - b.priority || a.order - b.order);
    }
    return map;
  }, [tasks, weekDays]);

  const handleDropOnDay = async (e: React.DragEvent, targetDayISO: string) => {
    e.preventDefault();
    setDragOverDay(null);
    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return;
    await updateTask(taskId, { dueDate: targetDayISO, isEvening: false });
  };

  return (
    <div className="space-y-5 pb-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <CalendarRange className="w-6 h-6 accent-text" />
            <span>{t.nav.planner}</span>
          </h1>
          <p className="text-sm text-secondary">{t.views.plannerSubtitle}</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAnchorISO(addDaysISO(anchorISO, -7))}
            aria-label={language === 'ar' ? 'الأسبوع السابق' : 'Previous week'}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-subtle flex items-center justify-center text-secondary hover:text-primary"
          >
            {language === 'ar' ? (
              <ChevronRight className="w-5 h-5" />
            ) : (
              <ChevronLeft className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setAnchorISO(todayISO)}
            className="min-h-[44px] px-3.5 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary hover:border-[var(--accent)]"
          >
            {t.nav.today}
          </button>
          <button
            type="button"
            onClick={() => setAnchorISO(addDaysISO(anchorISO, 7))}
            aria-label={language === 'ar' ? 'الأسبوع التالي' : 'Next week'}
            className="min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-subtle flex items-center justify-center text-secondary hover:text-primary"
          >
            {language === 'ar' ? (
              <ChevronLeft className="w-5 h-5" />
            ) : (
              <ChevronRight className="w-5 h-5" />
            )}
          </button>
        </div>
      </header>

      <div className="flex gap-3 overflow-x-auto pb-3 snap-x">
        {weekDays.map((day) => {
          const dayTasks = tasksByDay.get(day.iso) ?? [];
          const capacity = computeDayCapacityStats(dayTasks, planning.availableHoursPerDay);
          const pct = Math.min(100, Math.round(capacity.ratio * 100));
          const dueRoutinesCount = flags.dailyRoutines
            ? routines.filter((r) => isRoutineDueOnDate(r, day.iso)).length
            : 0;
          const isDropTarget = dragOverDay === day.iso;

          return (
            <section
              key={day.iso}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverDay(day.iso);
              }}
              onDragLeave={() => {
                if (dragOverDay === day.iso) setDragOverDay(null);
              }}
              onDrop={(e) => void handleDropOnDay(e, day.iso)}
              className={`w-[272px] shrink-0 snap-start rounded-3xl bg-surface border p-3.5 flex flex-col gap-3 transition-all ${
                isDropTarget
                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25'
                  : day.isToday
                    ? 'border-[var(--accent)]'
                    : 'border-subtle'
              }`}
            >
              {/* Day Column Header */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h2 className="text-sm font-bold text-primary truncate">{day.weekday}</h2>
                    {day.isToday && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md accent-bg">
                        {t.nav.today}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-muted truncate">{day.shortLabel}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setQuickAddOpen(true, { dueDate: day.iso })}
                  aria-label={`${t.actions.addTask}: ${day.weekday}`}
                  className="min-w-[36px] min-h-[36px] rounded-xl bg-elevated border border-subtle flex items-center justify-center text-secondary hover:text-primary"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Load Indicator */}
              <div className="p-2.5 rounded-2xl bg-elevated border border-subtle space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold">
                  <span className="text-muted flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{t.planning.dayLoadLabel}</span>
                  </span>
                  <span
                    className={`tabular-nums flex items-center gap-1 ${
                      capacity.isOverbooked ? 'text-rose-500 font-bold' : 'text-primary'
                    }`}
                  >
                    {capacity.isOverbooked && <AlertTriangle className="w-3 h-3" />}
                    <span>
                      {formatDurationHM(capacity.estimatedMinutes, language)} /{' '}
                      {planning.availableHoursPerDay}
                      {t.planning.hoursUnit}
                    </span>
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-surface overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      capacity.isOverbooked ? 'bg-rose-500' : 'accent-bg'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {dueRoutinesCount > 0 && (
                  <div className="text-[10px] text-muted flex items-center gap-1">
                    <Repeat className="w-3 h-3 accent-text" />
                    <span>
                      {dueRoutinesCount} {t.routines.routineLabel}
                    </span>
                  </div>
                )}
              </div>

              {/* Day Tasks */}
              <div className="space-y-2 flex-1">
                {dayTasks.length === 0 ? (
                  <p className="text-xs text-muted text-center py-6 rounded-2xl border border-dashed border-subtle">
                    {t.planning.noTasksWeekDay}
                  </p>
                ) : (
                  dayTasks.map((task) => {
                    const project = task.projectId ? projectMap.get(task.projectId) : null;
                    const priorityColor = getPriorityColor(task.priority, priorityStyles);

                    return (
                      <div
                        key={task.id}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/plain', task.id);
                          e.dataTransfer.effectAllowed = 'move';
                        }}
                        className="p-2.5 rounded-2xl bg-elevated border border-subtle space-y-2 hover:border-[var(--accent)] transition-colors"
                      >
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            onClick={() => toggleTaskCompletion(task.id)}
                            aria-label={`${t.actions.complete}: ${task.title}`}
                            className="mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0"
                            style={{ borderColor: priorityColor }}
                          >
                            <Check className="w-3 h-3 opacity-0 hover:opacity-70" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setActiveTaskDetailId(task.id)}
                            className="flex-1 min-w-0 text-start space-y-0.5"
                          >
                            <p className="text-xs font-semibold text-primary break-words">
                              {task.title}
                            </p>
                            <div className="flex items-center flex-wrap gap-1.5 text-[10px] text-muted tabular-nums">
                              {task.dueTime && <span>{task.dueTime}</span>}
                              <span>{getTaskEstimatedMinutes(task)}m</span>
                              {project && (
                                <span
                                  className="px-1.5 py-0.2 rounded font-medium"
                                  style={{
                                    backgroundColor: `${project.color}20`,
                                    color: project.color,
                                  }}
                                >
                                  {project.name}
                                </span>
                              )}
                            </div>
                          </button>
                        </div>

                        <select
                          aria-label={`${t.planning.moveToDay}: ${task.title}`}
                          value={day.iso}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === '__inbox__') {
                              void updateTask(task.id, { dueDate: null, isEvening: false });
                            } else if (val !== day.iso) {
                              void updateTask(task.id, { dueDate: val, isEvening: false });
                            }
                          }}
                          className="w-full min-h-[34px] px-2 rounded-xl bg-surface border border-subtle text-[11px] font-medium text-secondary"
                        >
                          {weekDays.map((opt) => (
                            <option key={opt.iso} value={opt.iso}>
                              {opt.iso === day.iso
                                ? `${t.planning.moveToDay} (${opt.weekday})`
                                : `${opt.weekday} (${opt.iso.slice(5)})`}
                            </option>
                          ))}
                          <option value="__inbox__">{t.nav.inbox}</option>
                        </select>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
