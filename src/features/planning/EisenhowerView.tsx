import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Flame,
  LayoutGrid,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { getPriorityColor, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { EisenhowerQuadrant, Task } from '../../types';
import { formatDisplayDate, getEffectiveTodayISO } from '../../utils/dates';
import { groupTasksByQuadrant } from '../../utils/planning';

interface QuadrantMeta {
  id: EisenhowerQuadrant;
  titleKey: 'quadrantDoTitle' | 'quadrantScheduleTitle' | 'quadrantDelegateTitle' | 'quadrantEliminateTitle';
  subKey: 'quadrantDoSub' | 'quadrantScheduleSub' | 'quadrantDelegateSub' | 'quadrantEliminateSub';
  badgeClass: string;
  borderClass: string;
  dotColor: string;
}

const QUADRANTS: QuadrantMeta[] = [
  {
    id: 'do',
    titleKey: 'quadrantDoTitle',
    subKey: 'quadrantDoSub',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    borderClass: 'border-rose-500/30',
    dotColor: '#e11d48',
  },
  {
    id: 'schedule',
    titleKey: 'quadrantScheduleTitle',
    subKey: 'quadrantScheduleSub',
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    borderClass: 'border-emerald-500/30',
    dotColor: '#059669',
  },
  {
    id: 'delegate',
    titleKey: 'quadrantDelegateTitle',
    subKey: 'quadrantDelegateSub',
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
    borderClass: 'border-amber-500/30',
    dotColor: '#d97706',
  },
  {
    id: 'eliminate',
    titleKey: 'quadrantEliminateTitle',
    subKey: 'quadrantEliminateSub',
    badgeClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
    borderClass: 'border-subtle',
    dotColor: '#64748b',
  },
];

export function EisenhowerView() {
  const tasks = useTaskStore((s) => s.tasks);
  const projects = useTaskStore((s) => s.projects);
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);
  const setTaskEisenhowerOverride = useTaskStore((s) => s.setTaskEisenhowerOverride);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const t = getT(language);

  const todayISO = getEffectiveTodayISO(dayStartsAt);

  const [expanded, setExpanded] = useState<Record<EisenhowerQuadrant, boolean>>({
    do: true,
    schedule: true,
    delegate: true,
    eliminate: true,
  });
  const [dragOverQuadrant, setDragOverQuadrant] = useState<EisenhowerQuadrant | null>(null);

  const projectMap = useMemo(
    () => new Map(projects.map((p) => [p.id, p])),
    [projects]
  );

  const grouped = useMemo(
    () => groupTasksByQuadrant(tasks, todayISO),
    [tasks, todayISO]
  );

  const toggleExpand = (id: EisenhowerQuadrant) => {
    setExpanded((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleDrop = async (e: React.DragEvent, quadrant: EisenhowerQuadrant) => {
    e.preventDefault();
    setDragOverQuadrant(null);
    const taskId = e.dataTransfer.getData('text/plain');
    if (!taskId) return;
    await setTaskEisenhowerOverride(taskId, quadrant);
  };

  const renderTaskRow = (task: Task, currentQuadrant: EisenhowerQuadrant) => {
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
        className="p-3 rounded-2xl bg-elevated border border-subtle space-y-2 transition-colors hover:border-[var(--accent)]"
      >
        <div className="flex items-start gap-2.5">
          <button
            type="button"
            onClick={() => toggleTaskCompletion(task.id)}
            aria-label={`${t.actions.complete}: ${task.title}`}
            className="mt-0.5 w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors hover:bg-emerald-500/10"
            style={{ borderColor: priorityColor }}
          >
            <Check className="w-3.5 h-3.5 opacity-0 hover:opacity-70" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTaskDetailId(task.id)}
            className="flex-1 min-w-0 text-start space-y-1"
          >
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-sm font-semibold text-primary break-words">
                {task.title}
              </span>
              {task.eisenhowerOverride && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md accent-soft-bg">
                  {t.planning.manualOverrideTag}
                </span>
              )}
            </div>

            <div className="flex items-center flex-wrap gap-2 text-[11px] text-muted">
              {task.priority < 4 && (
                <span className="font-bold" style={{ color: priorityColor }}>
                  !{task.priority}
                </span>
              )}
              {task.dueDate && (
                <span className={task.dueDate < todayISO ? 'text-rose-500 font-semibold' : ''}>
                  {formatDisplayDate(task.dueDate, language, useHijri)}
                </span>
              )}
              {project && (
                <span className="inline-flex items-center gap-1">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: project.color }}
                  />
                  <span>{project.name}</span>
                </span>
              )}
            </div>
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1 border-t border-subtle/60">
          <select
            aria-label={`${t.planning.moveToQuadrant}: ${task.title}`}
            value={currentQuadrant}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '__auto__') {
                void setTaskEisenhowerOverride(task.id, null);
              } else {
                void setTaskEisenhowerOverride(task.id, val as EisenhowerQuadrant);
              }
            }}
            className="flex-1 min-h-[38px] px-2.5 rounded-xl bg-surface border border-subtle text-xs font-medium text-primary"
          >
            {QUADRANTS.map((q) => (
              <option key={q.id} value={q.id}>
                {t.planning[q.titleKey]}
              </option>
            ))}
            {task.eisenhowerOverride && (
              <option value="__auto__">{t.planning.resetAutoQuadrant}</option>
            )}
          </select>

          {task.eisenhowerOverride && (
            <button
              type="button"
              onClick={() => void setTaskEisenhowerOverride(task.id, null)}
              title={t.planning.resetAutoQuadrant}
              aria-label={`${t.planning.resetAutoQuadrant}: ${task.title}`}
              className="min-w-[38px] min-h-[38px] px-2 rounded-xl bg-surface border border-subtle text-muted hover:text-primary flex items-center justify-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5 pb-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <LayoutGrid className="w-6 h-6 accent-text" />
          <span>{t.nav.matrix}</span>
        </h1>
        <p className="text-sm text-secondary">{t.views.matrixSubtitle}</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {QUADRANTS.map((q) => {
          const list = grouped[q.id];
          const isOpen = expanded[q.id];
          const isDragOver = dragOverQuadrant === q.id;

          return (
            <section
              key={q.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverQuadrant(q.id);
              }}
              onDragLeave={() => {
                if (dragOverQuadrant === q.id) setDragOverQuadrant(null);
              }}
              onDrop={(e) => void handleDrop(e, q.id)}
              className={`rounded-3xl bg-surface border p-4 flex flex-col gap-3 transition-all ${
                isDragOver
                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]/25'
                  : q.borderClass
              }`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => toggleExpand(q.id)}
                className="w-full min-h-[44px] flex items-center justify-between gap-3 text-start"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full mt-1.5 shrink-0"
                    style={{ backgroundColor: q.dotColor }}
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-primary truncate">
                        {t.planning[q.titleKey]}
                      </h2>
                      {q.id === 'do' && (
                        <Flame className="w-4 h-4 text-rose-500 shrink-0" />
                      )}
                      {q.id === 'schedule' && (
                        <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-muted">{t.planning[q.subKey]}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`min-w-[28px] h-7 px-2 rounded-xl text-xs font-bold tabular-nums flex items-center justify-center ${q.badgeClass}`}
                  >
                    {list.length}
                  </span>
                  {isOpen ? (
                    <ChevronUp className="w-4 h-4 text-muted" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-muted" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="space-y-2">
                  {list.length === 0 ? (
                    <p className="text-xs text-muted py-4 text-center rounded-2xl border border-dashed border-subtle">
                      {t.planning.quadrantEmpty}
                    </p>
                  ) : (
                    list.map((task) => renderTaskRow(task, q.id))
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
