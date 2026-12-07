import { useMemo, useState } from 'react';
import { Search as SearchIcon } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Priority } from '../../types';
import { filterTasks } from '../../utils/taskFilters';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

export function SearchView() {
  const tasks = useTaskStore((s) => s.tasks);
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);
  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState<Priority | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [labelId, setLabelId] = useState<string | null>(null);
  const [includeCompleted, setIncludeCompleted] = useState(true);

  const labelMap = useMemo(() => {
    const map: Record<string, string> = {};
    labels.forEach((l) => {
      map[l.id] = l.name;
    });
    return map;
  }, [labels]);

  const results = useMemo(
    () =>
      filterTasks(
        tasks,
        { query, priority, projectId, labelId, includeCompleted },
        labelMap
      ),
    [tasks, query, priority, projectId, labelId, includeCompleted, labelMap]
  );

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <SearchIcon className="w-6 h-6 accent-text" />
          <span>{t.nav.search}</span>
        </h1>
        <p className="text-sm text-muted mt-0.5">{t.views.searchSubtitle}</p>
      </header>

      <div className="space-y-3 p-4 rounded-2xl bg-surface border border-subtle">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            className="w-full min-h-[46px] ps-10 pe-4 rounded-xl bg-elevated border border-subtle text-sm text-primary focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={priority ?? ''}
            onChange={(e) => setPriority(e.target.value ? (Number(e.target.value) as Priority) : null)}
            aria-label={t.taskDetail.priority}
            className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
          >
            <option value="">{t.search.allPriorities}</option>
            {([1, 2, 3, 4] as Priority[]).map((p) => (
              <option key={p} value={p}>
                {t.priorities[p]}
              </option>
            ))}
          </select>

          <select
            value={projectId ?? ''}
            onChange={(e) => setProjectId(e.target.value || null)}
            aria-label={t.taskDetail.project}
            className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
          >
            <option value="">{t.search.allProjects}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={labelId ?? ''}
            onChange={(e) => setLabelId(e.target.value || null)}
            aria-label={t.taskDetail.labels}
            className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
          >
            <option value="">{t.taskDetail.labels}</option>
            {labels.map((l) => (
              <option key={l.id} value={l.id}>
                @{l.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer min-h-[36px]">
            <input
              type="checkbox"
              checked={includeCompleted}
              onChange={(e) => setIncludeCompleted(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{t.search.includeCompleted}</span>
          </label>
          <span className="text-xs text-muted tabular-nums">
            {results.length} {t.search.resultsCount}
          </span>
        </div>
      </div>

      <VirtualizedTaskList tasks={results} emptyMessage={t.empty.search} />
    </div>
  );
}
