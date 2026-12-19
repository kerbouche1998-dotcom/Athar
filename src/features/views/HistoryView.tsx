import { useMemo } from 'react';
import { Check, History, RotateCcw, Sparkles, XCircle } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { formatDisplayDate, getEffectiveTodayISO } from '../../utils/dates';
import { buildCompletionSet, getMissedRoutineLogs } from '../../utils/routines';

type HistoryLogItem =
  | {
      kind: 'task';
      id: string;
      dateISO: string;
      sortTime: string;
      taskId: string;
      title: string;
      projectId: string | null;
      completedAt: string;
    }
  | {
      kind: 'routine_done';
      id: string;
      dateISO: string;
      sortTime: string;
      routineId: string;
      title: string;
      projectId: string | null;
      completedAt: string;
    }
  | {
      kind: 'routine_missed';
      id: string;
      dateISO: string;
      sortTime: string;
      routineId: string;
      title: string;
      projectId: string | null;
    };

export function HistoryView() {
  const tasks = useTaskStore((s) => s.tasks);
  const history = useTaskStore((s) => s.history);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const projects = useTaskStore((s) => s.projects);
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);
  const toggleRoutineCompletion = useTaskStore((s) => s.toggleRoutineCompletion);
  const setActiveRoutineDetailId = useTaskStore((s) => s.setActiveRoutineDetailId);

  const language = useSettingsStore((s) => s.language);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);
  const todayISO = getEffectiveTodayISO(dayStartsAt);

  const completionSet = useMemo(
    () => buildCompletionSet(routineCompletions),
    [routineCompletions]
  );

  const missedLogs = useMemo(() => {
    if (!flags.dailyRoutines) return [];
    return getMissedRoutineLogs(routines, completionSet, todayISO, 30);
  }, [routines, completionSet, todayISO, flags.dailyRoutines]);

  const grouped = useMemo(() => {
    const items: HistoryLogItem[] = [];

    for (const entry of history) {
      const dateISO = entry.completedAt.slice(0, 10);
      items.push({
        kind: 'task',
        id: entry.id,
        dateISO,
        sortTime: entry.completedAt,
        taskId: entry.taskId,
        title: entry.title,
        projectId: entry.projectId,
        completedAt: entry.completedAt,
      });
    }

    if (flags.dailyRoutines) {
      const routineMap = new Map(routines.map((r) => [r.id, r]));
      for (const comp of routineCompletions) {
        const routine = routineMap.get(comp.routineId);
        if (!routine) continue;
        items.push({
          kind: 'routine_done',
          id: comp.id,
          dateISO: comp.dateISO,
          sortTime: comp.completedAt,
          routineId: routine.id,
          title: routine.title,
          projectId: routine.projectId,
          completedAt: comp.completedAt,
        });
      }

      for (const m of missedLogs) {
        items.push({
          kind: 'routine_missed',
          id: `missed_${m.routine.id}_${m.dateISO}`,
          dateISO: m.dateISO,
          sortTime: `${m.dateISO}T23:59:59.000Z`,
          routineId: m.routine.id,
          title: m.routine.title,
          projectId: m.routine.projectId,
        });
      }
    }

    const map = new Map<string, HistoryLogItem[]>();
    for (const item of items) {
      const list = map.get(item.dateISO) ?? [];
      list.push(item);
      map.set(item.dateISO, list);
    }

    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(
        ([dateISO, list]) =>
          [dateISO, list.sort((a, b) => b.sortTime.localeCompare(a.sortTime))] as const
      );
  }, [history, flags.dailyRoutines, routines, routineCompletions, missedLogs]);

  const totalCount =
    history.length +
    (flags.dailyRoutines ? routineCompletions.length + missedLogs.length : 0);

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <History className="w-6 h-6 accent-text" />
            <span>{t.nav.history}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.views.historySubtitle}</p>
        </div>
        <span className="text-sm font-semibold text-muted tabular-nums">{totalCount}</span>
      </header>

      {/* Routine & Task Summary Strip */}
      {flags.dailyRoutines && (routineCompletions.length > 0 || missedLogs.length > 0) && (
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-surface border border-subtle text-center">
            <span className="text-lg font-bold tabular-nums text-primary">{history.length}</span>
            <span className="text-[11px] text-muted block">{t.routines.modeTask}</span>
          </div>
          <div className="p-3 rounded-2xl bg-surface border border-subtle text-center">
            <span className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {routineCompletions.length}
            </span>
            <span className="text-[11px] text-muted block">{t.routines.completedInHistory}</span>
          </div>
          <div className="p-3 rounded-2xl bg-surface border border-subtle text-center">
            <span className="text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {missedLogs.length}
            </span>
            <span className="text-[11px] text-muted block">{t.routines.missedInHistory}</span>
          </div>
        </div>
      )}

      {grouped.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-3xl bg-surface border border-subtle">
          <History className="w-10 h-10 mx-auto mb-3 text-muted opacity-60" />
          <p className="text-sm text-muted">{t.empty.history}</p>
        </div>
      ) : (
        <div className="space-y-5">
          {grouped.map(([dateISO, entries]) => (
            <section key={dateISO} className="space-y-2">
              <h2 className="text-xs font-bold text-muted border-b border-subtle pb-1.5 tabular-nums">
                {formatDisplayDate(dateISO, language, flags.hijriDates && useHijri, todayISO)} ·{' '}
                {entries.length}
              </h2>
              <div className="space-y-2">
                {entries.map((entry) => {
                  const project = entry.projectId
                    ? projects.find((p) => p.id === entry.projectId)
                    : null;

                  if (entry.kind === 'task') {
                    const sourceTask = tasks.find((tk) => tk.id === entry.taskId);
                    const canReopen = sourceTask && sourceTask.status === 'completed';

                    return (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-surface border border-subtle"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-primary line-through decoration-slate-400 truncate">
                            {entry.title}
                          </p>
                          <p className="text-xs text-muted mt-0.5 tabular-nums">
                            {new Date(entry.completedAt).toLocaleTimeString(
                              language === 'ar' ? 'ar-EG' : 'en-US',
                              { hour: '2-digit', minute: '2-digit' }
                            )}
                            {project ? ` · ${project.name}` : ''}
                          </p>
                        </div>
                        {canReopen && (
                          <button
                            type="button"
                            onClick={() => toggleTaskCompletion(sourceTask.id)}
                            className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-secondary hover:bg-elevated flex items-center gap-1.5 shrink-0"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>{t.actions.reopen}</span>
                          </button>
                        )}
                      </div>
                    );
                  }

                  if (entry.kind === 'routine_done') {
                    return (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-surface border border-subtle"
                      >
                        <button
                          type="button"
                          onClick={() => setActiveRoutineDetailId(entry.routineId)}
                          className="min-w-0 text-start flex-1"
                        >
                          <p className="text-sm font-semibold text-primary flex items-center gap-1.5 truncate">
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span className="truncate">{entry.title}</span>
                          </p>
                          <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-0.5 tabular-nums">
                            {t.routines.completedInHistory}
                            {project ? ` · ${project.name}` : ''}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleRoutineCompletion(entry.routineId, entry.dateISO)}
                          className="min-h-[40px] px-3 rounded-xl text-xs font-medium text-secondary hover:bg-elevated flex items-center gap-1.5 shrink-0"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>{t.actions.undo}</span>
                        </button>
                      </div>
                    );
                  }

                  // Missed routine log (not overdue, historical log)
                  return (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-rose-500/5 border border-rose-500/20"
                    >
                      <button
                        type="button"
                        onClick={() => setActiveRoutineDetailId(entry.routineId)}
                        className="min-w-0 text-start flex-1"
                      >
                        <p className="text-sm font-semibold text-primary flex items-center gap-1.5 truncate">
                          <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span className="truncate">{entry.title}</span>
                        </p>
                        <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
                          {t.routines.missedInHistory}
                          {project ? ` · ${project.name}` : ''}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleRoutineCompletion(entry.routineId, entry.dateISO)}
                        className="min-h-[40px] px-3 rounded-xl text-xs font-semibold accent-soft-bg flex items-center gap-1.5 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{t.routines.statusDone}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
