import React, { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  Columns3,
  List,
  Plus,
  Trash2,
} from 'lucide-react';
import { ProjectIcon } from '../../components/ui/ProjectIcon';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { sortTasks } from '../../utils/taskFilters';
import { TaskRow } from '../tasks/TaskRow';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

export function ProjectDetailView() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const project = useTaskStore((s) => s.projects.find((p) => p.id === projectId));
  const tasks = useTaskStore((s) => s.tasks);
  const allSections = useTaskStore((s) => s.sections);
  const sections = useMemo(
    () =>
      allSections
        .filter((sec) => sec.projectId === projectId)
        .sort((a, b) => a.order - b.order),
    [allSections, projectId]
  );
  const updateProject = useTaskStore((s) => s.updateProject);
  const deleteProject = useTaskStore((s) => s.deleteProject);
  const createSection = useTaskStore((s) => s.createSection);
  const deleteSection = useTaskStore((s) => s.deleteSection);
  const updateTask = useTaskStore((s) => s.updateTask);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);

  const language = useSettingsStore((s) => s.language);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  const projectTasks = useMemo(
    () =>
      sortTasks(
        tasks.filter((tk) => tk.projectId === projectId && tk.status === 'active')
      ),
    [tasks, projectId]
  );

  if (!project) {
    return (
      <div className="py-12 text-center space-y-3">
        <p className="text-sm text-muted">{t.empty.projects}</p>
        <button
          type="button"
          onClick={() => navigate('/projects')}
          className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-sm font-semibold"
        >
          {t.nav.projects}
        </button>
      </div>
    );
  }

  const effectiveMode =
    flags.kanbanView && project.viewMode === 'kanban' ? 'kanban' : 'list';

  const unsectionedTasks = projectTasks.filter((tk) => !tk.sectionId);

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    await createSection(project.id, newSectionTitle.trim());
    setNewSectionTitle('');
  };

  const handleDropTaskInColumn = async (targetSectionId: string | null) => {
    if (!draggedTaskId) return;
    await updateTask(draggedTaskId, { sectionId: targetSectionId });
    setDraggedTaskId(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${project.color}1a`, color: project.color }}
          >
            <ProjectIcon icon={project.icon} className="w-5 h-5" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold text-primary truncate">{project.name}</h1>
            <p className="text-xs text-muted tabular-nums">
              {projectTasks.length} {language === 'ar' ? 'مهام نشطة' : 'active tasks'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {flags.kanbanView && (
            <div className="inline-flex p-1 rounded-xl bg-elevated border border-subtle">
              <button
                type="button"
                onClick={() => updateProject(project.id, { viewMode: 'list' })}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                  effectiveMode === 'list' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>{t.projects.listMode}</span>
              </button>
              <button
                type="button"
                onClick={() => updateProject(project.id, { viewMode: 'kanban' })}
                className={`min-h-[38px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1 ${
                  effectiveMode === 'kanban'
                    ? 'bg-surface text-primary shadow-sm'
                    : 'text-muted'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span>{t.projects.kanbanMode}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => updateProject(project.id, { archived: !project.archived })}
            aria-label={project.archived ? t.actions.unarchive : t.actions.archive}
            className="min-w-[44px] min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-medium text-secondary flex items-center gap-1.5"
          >
            <Archive className="w-4 h-4" />
            <span className="hidden sm:inline">
              {project.archived ? t.actions.unarchive : t.actions.archive}
            </span>
          </button>

          <button
            type="button"
            onClick={async () => {
              await deleteProject(project.id);
              navigate('/projects');
            }}
            aria-label={t.actions.delete}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl bg-elevated border border-subtle text-rose-500 hover:bg-rose-500/10"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Add section bar */}
      <form onSubmit={handleAddSection} className="flex items-center gap-2">
        <input
          type="text"
          value={newSectionTitle}
          onChange={(e) => setNewSectionTitle(e.target.value)}
          placeholder={t.actions.addSection}
          className="flex-1 min-h-[44px] px-4 rounded-xl bg-surface border border-subtle text-sm text-primary"
        />
        <button
          type="submit"
          className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t.actions.addSection}</span>
        </button>
      </form>

      {/* LIST MODE */}
      {effectiveMode === 'list' && (
        <div className="space-y-6">
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold text-muted">{t.projects.noSection}</h2>
              <button
                type="button"
                onClick={() => setQuickAddOpen(true, { projectId: project.id })}
                className="min-h-[38px] px-3 rounded-lg text-xs font-semibold accent-text"
              >
                + {t.actions.addTask}
              </button>
            </div>
            <VirtualizedTaskList tasks={unsectionedTasks} enableReorder />
          </section>

          {sections.map((sec) => {
            const secTasks = projectTasks.filter((tk) => tk.sectionId === sec.id);
            return (
              <section key={sec.id} className="space-y-2">
                <div className="flex items-center justify-between border-b border-subtle pb-1.5">
                  <h2 className="text-sm font-bold text-primary">
                    {sec.title}{' '}
                    <span className="text-xs font-normal text-muted tabular-nums">
                      ({secTasks.length})
                    </span>
                  </h2>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setQuickAddOpen(true, {
                          projectId: project.id,
                          sectionId: sec.id,
                        })
                      }
                      aria-label={`${t.actions.addTask} ${sec.title}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-muted hover:text-primary"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSection(sec.id)}
                      aria-label={`${t.actions.delete} ${sec.title}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-muted hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <VirtualizedTaskList tasks={secTasks} enableReorder />
              </section>
            );
          })}
        </div>
      )}

      {/* KANBAN MODE */}
      {effectiveMode === 'kanban' && (
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
          {[
            { id: null as string | null, title: t.projects.noSection, items: unsectionedTasks },
            ...sections.map((sec) => ({
              id: sec.id as string | null,
              title: sec.title,
              items: projectTasks.filter((tk) => tk.sectionId === sec.id),
            })),
          ].map((col) => (
            <div
              key={col.id ?? 'general'}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleDropTaskInColumn(col.id)}
              className="w-[290px] sm:w-[320px] shrink-0 snap-start rounded-2xl bg-elevated/70 border border-subtle p-3 flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-primary truncate">
                  {col.title}{' '}
                  <span className="text-xs font-normal text-muted tabular-nums">
                    ({col.items.length})
                  </span>
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setQuickAddOpen(true, {
                      projectId: project.id,
                      sectionId: col.id,
                    })
                  }
                  aria-label={`${t.actions.addTask} ${col.title}`}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-surface border border-subtle text-primary"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2 min-h-[120px]">
                {col.items.map((tk) => (
                  <div
                    key={tk.id}
                    draggable
                    onDragStart={() => setDraggedTaskId(tk.id)}
                  >
                    <TaskRow task={tk} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
