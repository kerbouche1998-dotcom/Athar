import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  FolderPlus,
  GripVertical,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { PROJECT_ICON_OPTIONS, ProjectIcon } from '../../components/ui/ProjectIcon';
import { getT } from '../../i18n/translations';
import { ACCENT_PRESETS, useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { ProjectViewMode } from '../../types';

export function ProjectsView() {
  const projects = useTaskStore((s) => s.projects);
  const tasks = useTaskStore((s) => s.tasks);
  const createProject = useTaskStore((s) => s.createProject);
  const reorderProjects = useTaskStore((s) => s.reorderProjects);

  const language = useSettingsStore((s) => s.language);
  const t = getT(language);

  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [color, setColor] = useState(ACCENT_PRESETS[0].value);
  const [icon, setIcon] = useState<string>('briefcase');
  const [viewMode, setViewMode] = useState<ProjectViewMode>('list');
  const [showArchived, setShowArchived] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const activeProjects = useMemo(
    () => projects.filter((p) => !p.archived).sort((a, b) => a.order - b.order),
    [projects]
  );
  const archivedProjects = useMemo(
    () => projects.filter((p) => p.archived).sort((a, b) => a.order - b.order),
    [projects]
  );

  const taskCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const task of tasks) {
      if (task.status === 'active' && task.projectId) {
        map.set(task.projectId, (map.get(task.projectId) ?? 0) + 1);
      }
    }
    return map;
  }, [tasks]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await createProject(name.trim(), color, icon, viewMode);
    setName('');
    setCreateOpen(false);
  };

  const handleDropOn = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ids = activeProjects.map((p) => p.id);
    const from = ids.indexOf(draggedId);
    const to = ids.indexOf(targetId);
    if (from < 0 || to < 0) return;
    ids.splice(from, 1);
    ids.splice(to, 0, draggedId);
    setDraggedId(null);
    await reorderProjects(ids);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary">{t.nav.projects}</h1>
          <p className="text-sm text-muted mt-0.5">{t.views.projectsSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center gap-2"
        >
          <FolderPlus className="w-4 h-4" />
          <span>{t.actions.addProject}</span>
        </button>
      </header>

      {activeProjects.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-3xl bg-surface border border-subtle">
          <p className="text-sm text-muted">{t.empty.projects}</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {activeProjects.map((project) => {
            const count = taskCountMap.get(project.id) ?? 0;
            return (
              <div
                key={project.id}
                draggable
                onDragStart={() => setDraggedId(project.id)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropOn(project.id)}
                className="flex items-center gap-2 bg-surface border border-subtle rounded-2xl p-2 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <span className="min-w-[36px] min-h-[44px] flex items-center justify-center text-muted cursor-grab">
                  <GripVertical className="w-4 h-4" />
                </span>

                <Link
                  to={`/projects/${project.id}`}
                  className="flex-1 min-w-0 flex items-center justify-between gap-3 py-2 pe-2"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${project.color}1a`,
                        color: project.color,
                      }}
                    >
                      <ProjectIcon icon={project.icon} className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-primary truncate">{project.name}</p>
                      <p className="text-xs text-muted tabular-nums">
                        {project.viewMode === 'kanban'
                          ? t.projects.kanbanMode
                          : t.projects.listMode}{' '}
                        · {count}
                      </p>
                    </div>
                  </div>

                  {language === 'ar' ? (
                    <ChevronLeft className="w-4 h-4 text-muted shrink-0" />
                  ) : (
                    <ChevronRight className="w-4 h-4 text-muted shrink-0" />
                  )}
                </Link>
              </div>
            );
          })}
        </div>
      )}

      {archivedProjects.length > 0 && (
        <section className="space-y-2 pt-2">
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            className="min-h-[44px] flex items-center gap-2 text-xs font-bold text-muted hover:text-primary"
          >
            <Archive className="w-4 h-4" />
            <span>
              {t.projects.archivedSection} ({archivedProjects.length})
            </span>
          </button>

          {showArchived && (
            <div className="space-y-2 opacity-80">
              {archivedProjects.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface border border-subtle"
                >
                  <div className="flex items-center gap-3">
                    <ProjectIcon
                      icon={project.icon}
                      className="w-4 h-4"
                      color={project.color}
                    />
                    <span className="text-sm font-semibold text-primary">{project.name}</span>
                  </div>
                  <span className="text-xs text-muted tabular-nums">
                    {taskCountMap.get(project.id) ?? 0}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t.actions.addProject}
      >
        <form onSubmit={handleCreate} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">{t.projects.projectName}</span>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.projects.projectName}
              className="w-full min-h-[46px] px-4 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">{t.projects.projectColor}</span>
            <div className="flex flex-wrap gap-2">
              {ACCENT_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => setColor(preset.value)}
                  aria-label={preset.name}
                  className={`w-10 h-10 rounded-full border-2 transition-transform ${
                    color === preset.value ? 'scale-110 border-primary' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: preset.value }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-muted">{t.projects.projectIcon}</span>
            <div className="flex flex-wrap gap-2">
              {PROJECT_ICON_OPTIONS.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setIcon(ic)}
                  aria-label={ic}
                  className={`min-w-[44px] min-h-[44px] rounded-xl border flex items-center justify-center ${
                    icon === ic
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  <ProjectIcon icon={ic} className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(['list', 'kanban'] as ProjectViewMode[]).map((vm) => (
              <button
                key={vm}
                type="button"
                onClick={() => setViewMode(vm)}
                className={`flex-1 min-h-[42px] rounded-xl text-xs font-semibold border ${
                  viewMode === vm
                    ? 'accent-soft-bg border-[var(--accent)]'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                {vm === 'list' ? t.projects.listMode : t.projects.kanbanMode}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={!name.trim()}
            className="w-full min-h-[46px] rounded-xl accent-bg text-sm font-bold disabled:opacity-40"
          >
            {t.actions.save}
          </button>
        </form>
      </BottomSheet>
    </div>
  );
}
