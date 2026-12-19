import { useMemo } from 'react';
import { CalendarDays, Plus } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import {
  formatDisplayDate,
  formatWeekdayHeader,
  getEffectiveTodayISO,
} from '../../utils/dates';
import { getUpcomingGroups } from '../../utils/taskFilters';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

export function UpcomingView() {
  const tasks = useTaskStore((s) => s.tasks);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);
  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const flags = useSettingsStore((s) => s.featureFlags);
  const dayRolloverTick = useNativeUiStore((s) => s.dayRolloverTick);
  const t = getT(language);

  const todayISO = useMemo(() => getEffectiveTodayISO(dayStartsAt), [dayStartsAt, dayRolloverTick]);
  const groups = useMemo(() => getUpcomingGroups(tasks, todayISO, 14), [tasks, todayISO]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <CalendarDays className="w-6 h-6 accent-text" />
          <span>{t.nav.upcoming}</span>
        </h1>
        <p className="text-sm text-muted mt-0.5">{t.views.upcomingSubtitle}</p>
      </header>

      <div className="space-y-6">
        {groups.map((group) => (
          <section key={group.dateISO} className="space-y-2">
            <div className="flex items-center justify-between border-b border-subtle pb-1.5">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-bold text-primary">
                  {formatDisplayDate(
                    group.dateISO,
                    language,
                    flags.hijriDates && useHijri,
                    todayISO
                  )}
                </span>
                <span className="text-muted">·</span>
                <span className="text-muted">{formatWeekdayHeader(group.dateISO, language)}</span>
              </div>
              <button
                type="button"
                onClick={() => setQuickAddOpen(true, { dueDate: group.dateISO })}
                aria-label={`${t.actions.addTask} ${group.dateISO}`}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-muted hover:text-primary hover:bg-elevated"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {group.tasks.length > 0 ? (
              <VirtualizedTaskList tasks={group.tasks} />
            ) : (
              <p className="text-xs text-muted py-1.5 px-1">{t.calendar.noTasksDay}</p>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
