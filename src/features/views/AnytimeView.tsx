import { useMemo, useState } from 'react';
import { Layers, Sparkles } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { sortTasks } from '../../utils/taskFilters';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

export function AnytimeView() {
  const tasks = useTaskStore((s) => s.tasks);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);
  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  const [tab, setTab] = useState<'anytime' | 'someday'>('anytime');

  const anytimeTasks = useMemo(
    () =>
      sortTasks(
        tasks.filter((task) => task.status === 'active' && !task.dueDate)
      ),
    [tasks]
  );

  const somedayTasks = useMemo(
    () => sortTasks(tasks.filter((task) => task.status === 'someday')),
    [tasks]
  );

  const activeList = tab === 'anytime' ? anytimeTasks : somedayTasks;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Layers className="w-6 h-6 accent-text" />
            <span>{t.nav.anytime}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.views.anytimeSubtitle}</p>
        </div>
        <button
          type="button"
          onClick={() =>
            setQuickAddOpen(true, { status: tab === 'someday' ? 'someday' : 'active' })
          }
          className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-sm font-semibold"
        >
          + {t.actions.addTask}
        </button>
      </header>

      <div className="inline-flex p-1 rounded-2xl bg-elevated border border-subtle">
        <button
          type="button"
          onClick={() => setTab('anytime')}
          className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold transition-colors ${
            tab === 'anytime' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
          }`}
        >
          {t.views.anytimeTab} ({anytimeTasks.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('someday')}
          className={`min-h-[40px] px-4 rounded-xl text-sm font-semibold flex items-center gap-1.5 transition-colors ${
            tab === 'someday' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span>
            {t.views.somedayTab} ({somedayTasks.length})
          </span>
        </button>
      </div>

      <VirtualizedTaskList
        tasks={activeList}
        enableReorder
        emptyMessage={t.empty.anytime}
      />
    </div>
  );
}
