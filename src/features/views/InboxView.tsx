import React, { useMemo, useState } from 'react';
import { Inbox, Plus } from 'lucide-react';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { getInboxTasks } from '../../utils/taskFilters';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

export function InboxView() {
  const tasks = useTaskStore((s) => s.tasks);
  const createTask = useTaskStore((s) => s.createTask);
  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  const [inlineTitle, setInlineTitle] = useState('');
  const inboxTasks = useMemo(() => getInboxTasks(tasks), [tasks]);

  const handleQuickCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inlineTitle.trim()) return;
    await createTask({ title: inlineTitle.trim() });
    setInlineTitle('');
  };

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Inbox className="w-6 h-6 accent-text" />
            <span>{t.nav.inbox}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.views.inboxSubtitle}</p>
        </div>
        <span className="text-sm font-semibold text-muted tabular-nums">
          {inboxTasks.length}
        </span>
      </header>

      <form onSubmit={handleQuickCapture} className="flex items-center gap-2">
        <label htmlFor="inbox-inline-input" className="sr-only">
          {t.actions.addTask}
        </label>
        <input
          id="inbox-inline-input"
          type="text"
          value={inlineTitle}
          onChange={(e) => setInlineTitle(e.target.value)}
          placeholder={t.actions.addTask}
          className="flex-1 min-h-[46px] px-4 rounded-2xl bg-surface border border-subtle text-sm text-primary placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        />
        <button
          type="submit"
          aria-label={t.actions.addTask}
          className="min-w-[46px] min-h-[46px] px-4 rounded-2xl accent-bg font-bold flex items-center justify-center gap-1.5"
        >
          <Plus className="w-5 h-5" />
        </button>
      </form>

      <VirtualizedTaskList
        tasks={inboxTasks}
        enableReorder
        emptyMessage={t.empty.inbox}
      />
    </div>
  );
}
