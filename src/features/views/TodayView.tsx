import { useMemo } from 'react';
import { AlertCircle, CheckCircle2, Moon, Sun } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import {
  formatGregorianDate,
  formatHijriDate,
  formatWeekdayHeader,
  getTodayISO,
} from '../../utils/dates';
import { getTodayBuckets } from '../../utils/taskFilters';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

export function TodayView() {
  const tasks = useTaskStore((s) => s.tasks);
  const rescheduleOverdueToToday = useTaskStore((s) => s.rescheduleOverdueToToday);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);

  const language = useSettingsStore((s) => s.language);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const todaySections = useSettingsStore((s) => s.todaySections);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const todayISO = getTodayISO();
  const buckets = useMemo(
    () => getTodayBuckets(tasks, todayISO, flags.eveningSection),
    [tasks, todayISO, flags.eveningSection]
  );

  const visibleSections = todaySections.filter((sec) => {
    if (!sec.visible) return false;
    if (sec.id === 'evening' && !flags.eveningSection) return false;
    return true;
  });

  const allTodayEmpty =
    buckets.overdue.length === 0 &&
    buckets.today.length === 0 &&
    buckets.evening.length === 0 &&
    buckets.completed.length === 0;

  const gregDate = formatGregorianDate(todayISO, language);
  const hijriDate = flags.hijriDates && useHijri ? formatHijriDate(todayISO, language) : '';

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary">{t.nav.today}</h1>
          <p className="text-sm text-muted mt-0.5 tabular-nums">
            {formatWeekdayHeader(todayISO, language)} ·{' '}
            {hijriDate ? `${hijriDate} · ${gregDate}` : gregDate}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setQuickAddOpen(true, { dueDate: todayISO })}
          className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-sm font-semibold"
        >
          + {t.actions.addTask}
        </button>
      </header>

      {allTodayEmpty ? (
        <div className="py-14 px-6 text-center rounded-3xl bg-surface border border-subtle">
          <Sun className="w-10 h-10 mx-auto mb-3 accent-text opacity-80" />
          <p className="text-sm font-medium text-secondary">{t.empty.today}</p>
        </div>
      ) : (
        <div className="space-y-6">
          {visibleSections.map((sec) => {
            if (sec.id === 'overdue') {
              if (buckets.overdue.length === 0) return null;
              return (
                <section key="overdue" className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                      <AlertCircle className="w-4 h-4" />
                      <span>{t.todaySections.overdue}</span>
                      <span className="text-xs font-normal tabular-nums">
                        ({buckets.overdue.length})
                      </span>
                    </h2>
                    <button
                      type="button"
                      onClick={rescheduleOverdueToToday}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-semibold accent-soft-bg"
                    >
                      {t.actions.rescheduleOverdue}
                    </button>
                  </div>
                  <VirtualizedTaskList tasks={buckets.overdue} />
                </section>
              );
            }

            if (sec.id === 'today') {
              return (
                <section key="today" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
                      <Sun className="w-4 h-4 accent-text" />
                      <span>{t.todaySections.today}</span>
                      <span className="text-xs font-normal text-muted tabular-nums">
                        ({buckets.today.length})
                      </span>
                    </h2>
                  </div>
                  <VirtualizedTaskList
                    tasks={buckets.today}
                    enableReorder
                    emptyMessage={t.empty.today}
                  />
                </section>
              );
            }

            if (sec.id === 'evening') {
              return (
                <section key="evening" className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-bold text-indigo-600 dark:text-indigo-300 flex items-center gap-1.5">
                      <Moon className="w-4 h-4" />
                      <span>{t.todaySections.evening}</span>
                      <span className="text-xs font-normal text-muted tabular-nums">
                        ({buckets.evening.length})
                      </span>
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setQuickAddOpen(true, { dueDate: todayISO, isEvening: true })
                      }
                      className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10"
                    >
                      + {t.quickAdd.evening}
                    </button>
                  </div>
                  {buckets.evening.length > 0 && (
                    <VirtualizedTaskList tasks={buckets.evening} enableReorder />
                  )}
                </section>
              );
            }

            if (sec.id === 'completed') {
              if (buckets.completed.length === 0) return null;
              return (
                <section key="completed" className="space-y-2.5 pt-2">
                  <h2 className="text-sm font-bold text-muted flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{t.todaySections.completed}</span>
                    <span className="text-xs font-normal tabular-nums">
                      ({buckets.completed.length})
                    </span>
                  </h2>
                  <VirtualizedTaskList tasks={buckets.completed} />
                </section>
              );
            }

            return null;
          })}
        </div>
      )}
    </div>
  );
}
