import { useMemo, useState } from 'react';
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Plus, Sparkles } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { CalendarMode } from '../../types';
import {
  addDaysISO,
  formatDisplayDate,
  formatHijriDate,
  formatMonthTitle,
  formatWeekdayHeader,
  getEffectiveTodayISO,
  getMonthGridISO,
  getWeekDatesISO,
  parseDateISO,
} from '../../utils/dates';
import { buildCompletionSet, isRoutineDueOnDate } from '../../utils/routines';
import { sortTasks } from '../../utils/taskFilters';
import { RoutineRow } from '../routines/RoutineRow';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';
import { TimeBlockingDayView } from './TimeBlockingDayView';

export function CalendarView() {
  const tasks = useTaskStore((s) => s.tasks);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);

  const language = useSettingsStore((s) => s.language);
  const weekStartDay = useSettingsStore((s) => s.weekStartDay);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const todayISO = getEffectiveTodayISO(dayStartsAt);
  const [mode, setMode] = useState<CalendarMode>('month');
  const [selectedDate, setSelectedDate] = useState(todayISO);

  const selectedDateObj = parseDateISO(selectedDate);
  const viewYear = selectedDateObj.getFullYear();
  const viewMonth0 = selectedDateObj.getMonth();

  const completionSet = useMemo(
    () => buildCompletionSet(routineCompletions),
    [routineCompletions]
  );

  const tasksByDate = useMemo(() => {
    const map = new Map<string, typeof tasks>();
    for (const task of tasks) {
      if (task.status !== 'active' || !task.dueDate) continue;
      const arr = map.get(task.dueDate) ?? [];
      arr.push(task);
      map.set(task.dueDate, arr);
    }
    return map;
  }, [tasks]);

  const orderedWeekdays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const idx = (weekStartDay + i) % 7;
      return t.weekdaysShort[idx];
    });
  }, [weekStartDay, t.weekdaysShort]);

  const weekDates = useMemo(
    () => getWeekDatesISO(selectedDate, weekStartDay),
    [selectedDate, weekStartDay]
  );

  const monthGrid = useMemo(
    () => getMonthGridISO(viewYear, viewMonth0, weekStartDay),
    [viewYear, viewMonth0, weekStartDay]
  );

  const shiftPeriod = (dir: -1 | 1) => {
    if (mode === 'day') {
      setSelectedDate(addDaysISO(selectedDate, dir));
    } else if (mode === 'week') {
      setSelectedDate(addDaysISO(selectedDate, dir * 7));
    } else {
      const d = parseDateISO(selectedDate);
      d.setDate(1);
      d.setMonth(d.getMonth() + dir);
      setSelectedDate(
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const selectedDayTasks = sortTasks(tasksByDate.get(selectedDate) ?? []);
  const selectedDayRoutines = useMemo(() => {
    if (!flags.dailyRoutines) return [];
    return routines.filter((r) => isRoutineDueOnDate(r, selectedDate));
  }, [routines, selectedDate, flags.dailyRoutines]);
  const showHijri = flags.hijriDates && useHijri;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <CalendarIcon className="w-6 h-6 accent-text" />
            <span>{t.nav.calendar}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.views.calendarSubtitle}</p>
        </div>

        {/* Mode selector */}
        <div className="inline-flex p-1 rounded-2xl bg-elevated border border-subtle">
          {(['day', 'week', 'month'] as CalendarMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold transition-colors ${
                mode === m ? 'bg-surface text-primary shadow-sm' : 'text-muted'
              }`}
            >
              {t.calendar[m]}
            </button>
          ))}
        </div>
      </header>

      {/* Navigation bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-2xl bg-surface border border-subtle">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shiftPeriod(-1)}
            aria-label="Previous"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-elevated text-primary"
          >
            {language === 'ar' ? (
              <ChevronRight className="w-5 h-5" />
            ) : (
              <ChevronLeft className="w-5 h-5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => shiftPeriod(1)}
            aria-label="Next"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl hover:bg-elevated text-primary"
          >
            {language === 'ar' ? (
              <ChevronLeft className="w-5 h-5" />
            ) : (
              <ChevronRight className="w-5 h-5" />
            )}
          </button>
        </div>

        <span className="text-sm font-bold text-primary text-center truncate px-2">
          {formatMonthTitle(viewYear, viewMonth0, language, showHijri)}
        </span>

        <button
          type="button"
          onClick={() => setSelectedDate(todayISO)}
          className="min-h-[40px] px-3 rounded-xl text-xs font-semibold accent-soft-bg shrink-0"
        >
          {t.calendar.todayBtn}
        </button>
      </div>

      {/* MONTH MODE */}
      {mode === 'month' && (
        <div className="p-3 rounded-2xl bg-surface border border-subtle">
          <div className="grid grid-cols-7 gap-1 mb-2">
            {orderedWeekdays.map((wd) => (
              <div
                key={wd}
                className="text-center text-[11px] font-semibold text-muted py-1 truncate"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthGrid.map((iso) => {
              const dt = parseDateISO(iso);
              const inMonth = dt.getMonth() === viewMonth0;
              const isToday = iso === todayISO;
              const isSelected = iso === selectedDate;
              const dayTasks = tasksByDate.get(iso) ?? [];
              const dayRoutineCount = flags.dailyRoutines
                ? routines.filter((r) => isRoutineDueOnDate(r, iso)).length
                : 0;
              const totalCount = dayTasks.length + dayRoutineCount;

              return (
                <button
                  key={iso}
                  type="button"
                  onClick={() => setSelectedDate(iso)}
                  className={`min-h-[48px] sm:min-h-[58px] p-1 rounded-xl flex flex-col items-center justify-center transition-colors border ${
                    isSelected
                      ? 'accent-bg border-transparent'
                      : isToday
                        ? 'accent-soft-bg border-[var(--accent)]/40'
                        : 'border-transparent hover:bg-elevated'
                  } ${!inMonth && !isSelected ? 'opacity-40' : ''}`}
                >
                  <span className="text-xs font-bold tabular-nums">{dt.getDate()}</span>
                  {showHijri && (
                    <span
                      className={`text-[9px] leading-none mt-0.5 tabular-nums truncate max-w-full ${
                        isSelected ? 'opacity-90' : 'text-muted'
                      }`}
                    >
                      {formatHijriDate(iso, language).split(' ')[0]}
                    </span>
                  )}
                  {totalCount > 0 && (
                    <span
                      className={`mt-1 text-[10px] font-bold tabular-nums leading-none ${
                        isSelected ? 'text-white' : 'accent-text'
                      }`}
                    >
                      •{totalCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* WEEK MODE */}
      {mode === 'week' && (
        <div className="grid grid-cols-7 gap-1.5 p-2 rounded-2xl bg-surface border border-subtle">
          {weekDates.map((iso) => {
            const dt = parseDateISO(iso);
            const isSelected = iso === selectedDate;
            const isToday = iso === todayISO;
            const dayRoutineCount = flags.dailyRoutines
              ? routines.filter((r) => isRoutineDueOnDate(r, iso)).length
              : 0;
            const count = (tasksByDate.get(iso) ?? []).length + dayRoutineCount;

            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDate(iso)}
                className={`min-h-[68px] p-1.5 rounded-xl flex flex-col items-center justify-center gap-1 border transition-colors ${
                  isSelected
                    ? 'accent-bg border-transparent'
                    : isToday
                      ? 'accent-soft-bg border-[var(--accent)]/40'
                      : 'bg-elevated/40 border-transparent hover:bg-elevated'
                }`}
              >
                <span className="text-[10px] font-medium truncate max-w-full">
                  {t.weekdaysShort[dt.getDay()]}
                </span>
                <span className="text-sm font-bold tabular-nums">{dt.getDate()}</span>
                {count > 0 && (
                  <span className="text-[10px] font-semibold tabular-nums">({count})</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Selected Day Agenda or Time-Blocking Timeline */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-primary">
              {formatWeekdayHeader(selectedDate, language)}
            </h2>
            <p className="text-xs text-muted tabular-nums">
              {formatDisplayDate(selectedDate, language, showHijri, todayISO)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQuickAddOpen(true, { dueDate: selectedDate })}
            className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{t.actions.addTask}</span>
          </button>
        </div>

        {mode === 'day' && flags.timeBlocking ? (
          <TimeBlockingDayView
            dateISO={selectedDate}
            todayISO={todayISO}
            completionSet={completionSet}
          />
        ) : (
          <>
            {selectedDayRoutines.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs font-bold text-muted flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 accent-text" />
                  <span>{t.routines.sectionTitle}</span>
                  <span className="tabular-nums">({selectedDayRoutines.length})</span>
                </h3>
                <div className="space-y-2">
                  {selectedDayRoutines.map((routine) => (
                    <RoutineRow
                      key={routine.id}
                      routine={routine}
                      dateISO={selectedDate}
                      effectiveTodayISO={todayISO}
                      completionSet={completionSet}
                      allowToggle={selectedDate <= todayISO}
                    />
                  ))}
                </div>
              </div>
            )}

            <VirtualizedTaskList
              tasks={selectedDayTasks}
              emptyMessage={
                selectedDayRoutines.length === 0 ? t.calendar.noTasksDay : undefined
              }
            />
          </>
        )}
      </section>
    </div>
  );
}
