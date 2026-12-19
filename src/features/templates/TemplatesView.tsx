import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CopyPlus,
  FileText,
  FolderKanban,
  Pencil,
  Play,
  Plus,
  Trash2,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { ProjectIcon } from '../../components/ui/ProjectIcon';
import { createId } from '../../db/database';
import { getPriorityColor, getPriorityLabel, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Priority, ProjectTemplate, TaskTemplate } from '../../types';
import { getEffectiveTodayISO } from '../../utils/dates';

export function TemplatesView() {
  const navigate = useNavigate();
  const taskTemplates = useTaskStore((s) => s.taskTemplates);
  const projectTemplates = useTaskStore((s) => s.projectTemplates);
  const createTaskTemplate = useTaskStore((s) => s.createTaskTemplate);
  const updateTaskTemplate = useTaskStore((s) => s.updateTaskTemplate);
  const deleteTaskTemplate = useTaskStore((s) => s.deleteTaskTemplate);
  const createTaskFromTemplate = useTaskStore((s) => s.createTaskFromTemplate);
  const updateProjectTemplate = useTaskStore((s) => s.updateProjectTemplate);
  const deleteProjectTemplate = useTaskStore((s) => s.deleteProjectTemplate);
  const createProjectFromTemplate = useTaskStore((s) => s.createProjectFromTemplate);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const t = getT(language);
  const todayISO = getEffectiveTodayISO(dayStartsAt);

  const [tab, setTab] = useState<'tasks' | 'projects'>('tasks');
  const [editingTaskTpl, setEditingTaskTpl] = useState<TaskTemplate | null>(null);
  const [editingProjTpl, setEditingProjTpl] = useState<ProjectTemplate | null>(null);
  const [applyingProjTpl, setApplyingProjTpl] = useState<ProjectTemplate | null>(null);
  const [newProjName, setNewProjName] = useState('');
  const [startDate, setStartDate] = useState(todayISO);

  // Quick create blank task template
  const [createOpen, setCreateOpen] = useState(false);
  const [newTplName, setNewTplName] = useState('');
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplNotes, setNewTplNotes] = useState('');
  const [newTplPriority, setNewTplPriority] = useState<Priority>(4);
  const [newTplMinutes, setNewTplMinutes] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  const handleCreateTaskTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTplName.trim() && !newTplTitle.trim()) return;
    await createTaskTemplate({
      name: (newTplName || newTplTitle).trim(),
      title: (newTplTitle || newTplName).trim(),
      notes: newTplNotes,
      subtasks: [],
      checklist: [],
      labelIds: [],
      priority: newTplPriority,
      estimatedMinutes: newTplMinutes ? Number(newTplMinutes) : null,
      projectId: null,
      customFields: {},
      isSample: false,
    });
    setNewTplName('');
    setNewTplTitle('');
    setNewTplNotes('');
    setNewTplPriority(4);
    setNewTplMinutes('');
    setCreateOpen(false);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <CopyPlus className="w-6 h-6 accent-text" />
            <span>{t.templates.title}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.templates.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center gap-2"
        >
          <Plus className="w-4 h-4" />
          <span>{t.templates.saveAsTemplate}</span>
        </button>
      </header>

      {feedback && (
        <div className="px-4 py-2.5 rounded-2xl accent-soft-bg text-xs font-bold flex items-center justify-between">
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback(null)} className="px-2">
            ×
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-surface border border-subtle">
        <button
          type="button"
          onClick={() => setTab('tasks')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
            tab === 'tasks' ? 'accent-bg' : 'text-secondary'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>
            {t.templates.taskTemplates} ({taskTemplates.length})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('projects')}
          className={`min-h-[40px] px-4 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
            tab === 'projects' ? 'accent-bg' : 'text-secondary'
          }`}
        >
          <FolderKanban className="w-3.5 h-3.5" />
          <span>
            {t.templates.projectTemplates} ({projectTemplates.length})
          </span>
        </button>
      </div>

      {/* Task Templates */}
      {tab === 'tasks' && (
        <div className="space-y-2.5">
          {taskTemplates.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-3xl bg-surface border border-subtle">
              <p className="text-sm text-muted">{t.templates.emptyTasks}</p>
            </div>
          ) : (
            taskTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="p-4 rounded-2xl bg-surface border border-subtle flex flex-wrap items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: getPriorityColor(tpl.priority, priorityStyles) }}
                    />
                    <h2 className="text-sm font-bold text-primary truncate">{tpl.name}</h2>
                  </div>
                  <p className="text-xs text-secondary truncate">{tpl.title}</p>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted tabular-nums">
                    {tpl.estimatedMinutes && <span>{tpl.estimatedMinutes}m</span>}
                    {tpl.subtasks.length > 0 && (
                      <span>
                        {tpl.subtasks.length} {t.taskDetail.subtasks}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={async () => {
                      const created = await createTaskFromTemplate(tpl.id, { dueDate: todayISO });
                      if (created) {
                        setFeedback(`${t.templates.createdToast}: ${created.title}`);
                        setActiveTaskDetailId(created.id);
                      }
                    }}
                    className="min-h-[40px] px-3.5 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1.5"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{t.templates.useTemplate}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingTaskTpl({ ...tpl })}
                    aria-label={`${t.actions.edit} ${tpl.name}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-elevated border border-subtle text-secondary"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteTaskTemplate(tpl.id)}
                    aria-label={`${t.actions.delete} ${tpl.name}`}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-elevated border border-subtle text-muted hover:text-rose-500"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Project Templates */}
      {tab === 'projects' && (
        <div className="space-y-2.5">
          {projectTemplates.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-3xl bg-surface border border-subtle">
              <p className="text-sm text-muted">{t.templates.emptyProjects}</p>
            </div>
          ) : (
            projectTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="p-4 rounded-2xl bg-surface border border-subtle space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${tpl.color}1a`, color: tpl.color }}
                    >
                      <ProjectIcon icon={tpl.icon} className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-primary truncate">{tpl.name}</h2>
                      <p className="text-xs text-muted tabular-nums">
                        {t.templates.sectionsCount.replace('{n}', String(tpl.sections.length))} ·{' '}
                        {t.templates.tasksCount.replace('{n}', String(tpl.tasks.length))}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setApplyingProjTpl(tpl);
                        setNewProjName(tpl.projectName || tpl.name);
                        setStartDate(todayISO);
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{t.templates.useTemplate}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProjTpl({ ...tpl })}
                      aria-label={`${t.actions.edit} ${tpl.name}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-elevated border border-subtle text-secondary"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteProjectTemplate(tpl.id)}
                      aria-label={`${t.actions.delete} ${tpl.name}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-elevated border border-subtle text-muted hover:text-rose-500"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {tpl.tasks.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {tpl.tasks.slice(0, 4).map((tk, i) => (
                      <span
                        key={i}
                        className="px-2.5 py-1 rounded-lg bg-elevated border border-subtle text-[11px] text-secondary"
                      >
                        {tk.title}
                        {tk.offsetDays !== null && (
                          <span className="text-muted ms-1 tabular-nums">
                            (
                            {tk.offsetDays === 0
                              ? t.templates.sameDay
                              : t.templates.relativeDays.replace('{n}', String(tk.offsetDays))}
                            )
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* Create Task Template Sheet */}
      <BottomSheet
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={t.templates.saveAsTemplate}
      >
        <form onSubmit={handleCreateTaskTemplate} className="space-y-4">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">{t.templates.templateName}</span>
            <input
              type="text"
              autoFocus
              value={newTplName}
              onChange={(e) => setNewTplName(e.target.value)}
              placeholder={t.templates.templateName}
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">{t.taskDetail.titlePlaceholder}</span>
            <input
              type="text"
              value={newTplTitle}
              onChange={(e) => setNewTplTitle(e.target.value)}
              placeholder={t.taskDetail.titlePlaceholder}
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.taskDetail.notesPlaceholder.split('(')[0]}
            </span>
            <textarea
              rows={2}
              value={newTplNotes}
              onChange={(e) => setNewTplNotes(e.target.value)}
              className="w-full p-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">{t.taskDetail.priority}</span>
              <select
                value={newTplPriority}
                onChange={(e) => setNewTplPriority(Number(e.target.value) as Priority)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              >
                {([1, 2, 3, 4] as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {getPriorityLabel(p, language, priorityStyles)}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">{t.taskDetail.duration}</span>
              <input
                type="number"
                min={0}
                value={newTplMinutes}
                onChange={(e) => setNewTplMinutes(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={!newTplName.trim() && !newTplTitle.trim()}
            className="w-full min-h-[46px] rounded-xl accent-bg text-sm font-bold disabled:opacity-40"
          >
            {t.actions.save}
          </button>
        </form>
      </BottomSheet>

      {/* Edit Task Template Sheet */}
      <BottomSheet
        open={Boolean(editingTaskTpl)}
        onClose={() => setEditingTaskTpl(null)}
        title={t.actions.edit}
      >
        {editingTaskTpl && (
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">{t.templates.templateName}</span>
              <input
                type="text"
                value={editingTaskTpl.name}
                onChange={(e) => setEditingTaskTpl({ ...editingTaskTpl, name: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">{t.taskDetail.titlePlaceholder}</span>
              <input
                type="text"
                value={editingTaskTpl.title}
                onChange={(e) => setEditingTaskTpl({ ...editingTaskTpl, title: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                {t.taskDetail.notesPlaceholder.split('(')[0]}
              </span>
              <textarea
                rows={3}
                value={editingTaskTpl.notes}
                onChange={(e) => setEditingTaskTpl({ ...editingTaskTpl, notes: e.target.value })}
                className="w-full p-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted">{t.taskDetail.priority}</span>
                <select
                  value={editingTaskTpl.priority}
                  onChange={(e) =>
                    setEditingTaskTpl({
                      ...editingTaskTpl,
                      priority: Number(e.target.value) as Priority,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
                >
                  {([1, 2, 3, 4] as Priority[]).map((p) => (
                    <option key={p} value={p}>
                      {getPriorityLabel(p, language, priorityStyles)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-muted">{t.taskDetail.duration}</span>
                <input
                  type="number"
                  min={0}
                  value={editingTaskTpl.estimatedMinutes ?? ''}
                  onChange={(e) =>
                    setEditingTaskTpl({
                      ...editingTaskTpl,
                      estimatedMinutes: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={async () => {
                await updateTaskTemplate(editingTaskTpl.id, {
                  name: editingTaskTpl.name.trim() || editingTaskTpl.title,
                  title: editingTaskTpl.title.trim(),
                  notes: editingTaskTpl.notes,
                  priority: editingTaskTpl.priority,
                  estimatedMinutes: editingTaskTpl.estimatedMinutes,
                  subtasks: editingTaskTpl.subtasks.map((s) => ({
                    ...s,
                    id: s.id || createId('sub'),
                  })),
                });
                setEditingTaskTpl(null);
              }}
              className="w-full min-h-[46px] rounded-xl accent-bg text-sm font-bold"
            >
              {t.actions.save}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Edit Project Template Sheet */}
      <BottomSheet
        open={Boolean(editingProjTpl)}
        onClose={() => setEditingProjTpl(null)}
        title={t.actions.edit}
      >
        {editingProjTpl && (
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">{t.templates.templateName}</span>
              <input
                type="text"
                value={editingProjTpl.name}
                onChange={(e) => setEditingProjTpl({ ...editingProjTpl, name: e.target.value })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">{t.projects.projectName}</span>
              <input
                type="text"
                value={editingProjTpl.projectName}
                onChange={(e) =>
                  setEditingProjTpl({ ...editingProjTpl, projectName: e.target.value })
                }
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
            </label>
            <div className="space-y-2">
              <span className="text-xs font-semibold text-muted block">
                {t.templates.tasksCount.replace('{n}', String(editingProjTpl.tasks.length))}
              </span>
              {editingProjTpl.tasks.map((tk, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={tk.title}
                    onChange={(e) => {
                      const next = [...editingProjTpl.tasks];
                      next[idx] = { ...tk, title: e.target.value };
                      setEditingProjTpl({ ...editingProjTpl, tasks: next });
                    }}
                    className="flex-1 min-h-[40px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
                  />
                  <input
                    type="number"
                    value={tk.offsetDays ?? ''}
                    placeholder="+d"
                    onChange={(e) => {
                      const next = [...editingProjTpl.tasks];
                      next[idx] = {
                        ...tk,
                        offsetDays: e.target.value === '' ? null : Number(e.target.value),
                      };
                      setEditingProjTpl({ ...editingProjTpl, tasks: next });
                    }}
                    className="w-20 min-h-[40px] px-2 rounded-xl bg-elevated border border-subtle text-xs text-center tabular-nums"
                  />
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={async () => {
                await updateProjectTemplate(editingProjTpl.id, {
                  name: editingProjTpl.name.trim() || editingProjTpl.projectName,
                  projectName: editingProjTpl.projectName.trim(),
                  tasks: editingProjTpl.tasks,
                });
                setEditingProjTpl(null);
              }}
              className="w-full min-h-[46px] rounded-xl accent-bg text-sm font-bold"
            >
              {t.actions.save}
            </button>
          </div>
        )}
      </BottomSheet>

      {/* Instantiate Project from Template Sheet */}
      <BottomSheet
        open={Boolean(applyingProjTpl)}
        onClose={() => setApplyingProjTpl(null)}
        title={t.templates.createFromTemplate}
      >
        {applyingProjTpl && (
          <div className="space-y-4">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted">
                {t.templates.newProjectNameLabel}
              </span>
              <input
                type="text"
                value={newProjName}
                onChange={(e) => setNewProjName(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5" />
                <span>{t.templates.startDateLabel}</span>
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value || todayISO)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                const proj = await createProjectFromTemplate(
                  applyingProjTpl.id,
                  startDate,
                  newProjName.trim() || applyingProjTpl.projectName
                );
                setApplyingProjTpl(null);
                if (proj) {
                  navigate(`/projects/${proj.id}`);
                }
              }}
              className="w-full min-h-[46px] rounded-xl accent-bg text-sm font-bold"
            >
              {t.templates.useTemplate}
            </button>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
