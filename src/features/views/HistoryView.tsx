import { useMemo } from 'react';
import { History, RotateCcw } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { formatDisplayDate, getTodayISO } from '../../utils/dates';

export function HistoryView() {
  const tasks = useTaskStore((s) => s.tasks);
  const history = useTaskStore((s) => s.history);
  const projects = useTaskStore((s) => s.projects);
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);

  const language = useSettingsStore((s) => s.language);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);
  const todayISO = getTodayISO();

  const grouped = useMemo(() => {
    const map = new Map<string, typeof history>();
    for (const entry of history) {
      const dateISO = entry.completedAt.slice(0, 10);
      const list = map.get(dateISO) ?? [];
      list.push(entry);
      map.set(dateISO, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [history]);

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
        <span className="text-sm font-semibold text-muted tabular-nums">
          {history.length}
        </span>
      </header>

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
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
