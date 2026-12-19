import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  Check,
  Columns3,
  List,
  Plus,
  Settings2,
  Trash2,
} from 'lucide-react';
import { ProjectIcon } from '../../components/ui/ProjectIcon';
import { getPriorityLabel, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { FilterGroupBy, FilterSortBy, Priority } from '../../types';
import { getFieldsForProject } from '../../utils/customFields';
import { groupTasksForList, sortSavedFilterTasks } from '../../utils/savedFilters';
import { sortTasks } from '../../utils/taskFilters';
import { TaskRow } from '../tasks/TaskRow';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

const COLUMN_COLORS = [
  '#64748b',
  '#2563eb',
  '#0f766e',
  '#059669',
  '#d97706',
  '#dc2626',
  '#7c3aed',
];

export function ProjectDetailView() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();

  const project = useTaskStore((s) => s.projects.find((p) => p.id === projectId));
  const tasks = useTaskStore((s) => s.tasks);
  const allSections = useTaskStore((s) => s.sections);
  const labels = useTaskStore((s) => s.labels);
  const projects = useTaskStore((s) => s.projects);
  const customFields = useTaskStore((s) => s.customFields);

  const updateProject = useTaskStore((s) => s.updateProject);
  const deleteProject = useTaskStore((s) => s.deleteProject);
  const createSection = useTaskStore((s) => s.createSection);
  const deleteSection = useTaskStore((s) => s.deleteSection);
  const updateTask = useTaskStore((s) => s.updateTask);
  const moveTaskToBoardColumn = useTaskStore((s) => s.moveTaskToBoardColumn);
  const ensureProjectBoardColumns = useTaskStore((s) => s.ensureProjectBoardColumns);
  const addBoardColumn = useTaskStore((s) => s.addBoardColumn);
  const updateBoardColumn = useTaskStore((s) => s.updateBoardColumn);
  const moveBoardColumn = useTaskStore((s) => s.moveBoardColumn);
  const deleteBoardColumn = useTaskStore((s) => s.deleteBoardColumn);
  const saveProjectAsTemplate = useTaskStore((s) => s.saveProjectAsTemplate);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);

  const language = useSettingsStore((s) => s.language);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [templateSaved, setTemplateSaved] = useState(false);

  // List Sort & Group
  const [sortBy, setSortBy] = useState<FilterSortBy>('order');
  const [sortFieldId, setSortFieldId] = useState<string>('');
  const [groupBy, setGroupBy] = useState<FilterGroupBy>('none');
  const [groupFieldId, setGroupFieldId] = useState<string>('');

  // Custom Board Columns Manager
  const [manageColsOpen, setManageColsOpen] = useState(false);
  const [newColTitle, setNewColTitle] = useState('');
  const [newColColor, setNewColColor] = useState(COLUMN_COLORS[1]);
  const [newColIsDone, setNewColIsDone] = useState(false);

  const sections = useMemo(
    () =>
      allSections
        .filter((sec) => sec.projectId === projectId)
        .sort((a, b) => a.order - b.order),
    [allSections, projectId]
  );

  const projectFields = useMemo(
    () => getFieldsForProject(customFields, projectId),
    [customFields, projectId]
  );

  const effectiveMode =
    flags.kanbanView && project?.viewMode === 'kanban' ? 'kanban' : 'list';

  useEffect(() => {
    if (
      project &&
      effectiveMode === 'kanban' &&
      flags.customBoardColumns &&
      (!project.boardColumns || project.boardColumns.length === 0)
    ) {
      ensureProjectBoardColumns(project.id);
    }
  }, [project, effectiveMode, flags.customBoardColumns, ensureProjectBoardColumns]);

  const activeProjectTasks = useMemo(() => {
    const raw = sortTasks(
      tasks.filter((tk) => tk.projectId === projectId && tk.status === 'active')
    );
    if (sortBy === 'order') return raw;
    return sortSavedFilterTasks(
      raw,
      {
        sortBy,
        sortFieldId: sortBy === 'customField' ? sortFieldId || projectFields[0]?.id : null,
        sortDir: 'asc',
      },
      customFields
    );
  }, [tasks, projectId, sortBy, sortFieldId, projectFields, customFields]);

  const boardColumns = useMemo(() => {
    if (!project?.boardColumns?.length) return [];
    return [...project.boardColumns].sort((a, b) => a.order - b.order);
  }, [project?.boardColumns]);

  const priorityLabels = useMemo(
    () => ({
      1: getPriorityLabel(1 as Priority, language, priorityStyles),
      2: getPriorityLabel(2 as Priority, language, priorityStyles),
      3: getPriorityLabel(3 as Priority, language, priorityStyles),
      4: getPriorityLabel(4 as Priority, language, priorityStyles),
    }),
    [language, priorityStyles]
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

  const unsectionedTasks = activeProjectTasks.filter((tk) => !tk.sectionId);

  const handleAddSection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitle.trim()) return;
    await createSection(project.id, newSectionTitle.trim());
    setNewSectionTitle('');
  };

  const handleAddColumn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColTitle.trim()) return;
    await addBoardColumn(project.id, newColTitle.trim(), newColColor, newColIsDone);
    setNewColTitle('');
    setNewColIsDone(false);
  };

  const handleSaveAsTemplate = async () => {
    const created = await saveProjectAsTemplate(project.id, project.name);
    if (created) {
      setTemplateSaved(true);
      window.setTimeout(() => setTemplateSaved(false), 2000);
    }
  };

  const colIdSet = new Set(boardColumns.map((c) => c.id));
  const doneColumnTasksById = new Map<string, typeof tasks>();
  for (const col of boardColumns) {
    const matching = tasks.filter((tk) => {
      if (tk.projectId !== project.id) return false;
      const effectiveColId = tk.boardColumnId ?? tk.sectionId ?? null;
      if (effectiveColId !== col.id) return false;
      if (col.isDone) return tk.status === 'active' || tk.status === 'completed';
      return tk.status === 'active';
    });
    doneColumnTasksById.set(col.id, sortTasks(matching));
  }

  const unassignedBoardTasks = activeProjectTasks.filter((tk) => {
    const effectiveColId = tk.boardColumnId ?? tk.sectionId ?? null;
    return !effectiveColId || !colIdSet.has(effectiveColId);
  });

  const PrevColIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const NextColIcon = language === 'ar' ? ArrowLeft : ArrowRight;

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
              {activeProjectTasks.length} {language === 'ar' ? 'مهام نشطة' : 'active tasks'}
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

          {flags.templates && (
            <button
              type="button"
              onClick={handleSaveAsTemplate}
              className="min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary flex items-center gap-1.5 hover:border-[var(--accent)]"
            >
              {templateSaved ? (
                <Check className="w-4 h-4 text-emerald-500" />
              ) : (
                <BookmarkPlus className="w-4 h-4 accent-text" />
              )}
              <span className="hidden sm:inline">
                {templateSaved ? t.templates.savedToast : t.templates.saveProjectTemplate}
              </span>
            </button>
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

      {/* LIST MODE */}
      {effectiveMode === 'list' && (
        <div className="space-y-5">
          {/* Add section & List Sort/Group controls */}
          <div className="space-y-2.5">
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

            <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-2xl bg-surface border border-subtle">
              <label className="flex items-center gap-1.5 text-xs text-muted">
                <span>{t.customFields.sortBy}:</span>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as FilterSortBy)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
                >
                  <option value="order">
                    {language === 'ar' ? 'الترتيب الافتراضي' : 'Manual'}
                  </option>
                  <option value="dueDate">{t.taskDetail.dueDate}</option>
                  <option value="priority">{t.taskDetail.priority}</option>
                  <option value="title">{language === 'ar' ? 'العنوان' : 'Title'}</option>
                  {flags.customFields && projectFields.length > 0 && (
                    <option value="customField">{t.savedFilters.fields.customField}</option>
                  )}
                </select>
              </label>

              {sortBy === 'customField' && projectFields.length > 0 && (
                <select
                  value={sortFieldId || projectFields[0].id}
                  onChange={(e) => setSortFieldId(e.target.value)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
                >
                  {projectFields.map((cf) => (
                    <option key={cf.id} value={cf.id}>
                      {cf.name}
                    </option>
                  ))}
                </select>
              )}

              <label className="flex items-center gap-1.5 text-xs text-muted">
                <span>{t.customFields.groupBy}:</span>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as FilterGroupBy)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
                >
                  <option value="none">
                    {language === 'ar' ? 'حسب الأقسام' : 'By Sections'}
                  </option>
                  <option value="dueDate">{t.taskDetail.dueDate}</option>
                  <option value="priority">{t.taskDetail.priority}</option>
                  <option value="label">{t.taskDetail.labels}</option>
                  {flags.customFields && projectFields.length > 0 && (
                    <option value="customField">{t.savedFilters.fields.customField}</option>
                  )}
                </select>
              </label>

              {groupBy === 'customField' && projectFields.length > 0 && (
                <select
                  value={groupFieldId || projectFields[0].id}
                  onChange={(e) => setGroupFieldId(e.target.value)}
                  className="min-h-[36px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
                >
                  {projectFields.map((cf) => (
                    <option key={cf.id} value={cf.id}>
                      {cf.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {groupBy !== 'none' ? (
            <div className="space-y-5">
              {groupTasksForList(activeProjectTasks, groupBy, {
                groupFieldId: groupFieldId || projectFields[0]?.id,
                projects,
                labels,
                customFields,
                lang: language,
                priorityLabels,
              }).map((grp) => (
                <section key={grp.key} className="space-y-2">
                  <h2 className="text-xs font-bold text-muted flex items-center gap-1.5">
                    <span>{grp.label}</span>
                    <span className="tabular-nums">({grp.tasks.length})</span>
                  </h2>
                  <VirtualizedTaskList tasks={grp.tasks} />
                </section>
              ))}
            </div>
          ) : (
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
                const secTasks = activeProjectTasks.filter((tk) => tk.sectionId === sec.id);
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
        </div>
      )}

      {/* KANBAN MODE WITH CUSTOM BOARD COLUMNS */}
      {effectiveMode === 'kanban' && flags.customBoardColumns && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted">{t.boardColumns.moveColumnHint}</p>
            <button
              type="button"
              onClick={() => setManageColsOpen((v) => !v)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 ${
                manageColsOpen
                  ? 'accent-bg border-transparent'
                  : 'bg-surface border-subtle text-primary'
              }`}
            >
              <Settings2 className="w-4 h-4" />
              <span>{t.boardColumns.manageColumns}</span>
            </button>
          </div>

          {manageColsOpen && (
            <div className="p-4 rounded-2xl bg-surface border border-[var(--accent)]/40 space-y-3">
              <form onSubmit={handleAddColumn} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={newColTitle}
                  onChange={(e) => setNewColTitle(e.target.value)}
                  placeholder={t.boardColumns.columnTitle}
                  className="flex-1 min-w-[160px] min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary"
                />
                <input
                  type="color"
                  value={newColColor}
                  onChange={(e) => setNewColColor(e.target.value)}
                  aria-label="New column color"
                  className="w-10 h-10 rounded-xl border border-subtle bg-elevated cursor-pointer p-1"
                />
                <label className="flex items-center gap-1.5 text-xs font-semibold text-primary cursor-pointer min-h-[40px] px-2.5 rounded-xl bg-elevated border border-subtle">
                  <input
                    type="checkbox"
                    checked={newColIsDone}
                    onChange={(e) => setNewColIsDone(e.target.checked)}
                    className="w-4 h-4 accent-[var(--accent)]"
                  />
                  <span>{t.boardColumns.doneBadge}</span>
                </label>
                <button
                  type="submit"
                  className="min-h-[42px] px-4 rounded-xl accent-bg text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.boardColumns.addColumn}</span>
                </button>
              </form>

              <div className="space-y-2">
                {boardColumns.map((col, idx) => (
                  <div
                    key={col.id}
                    className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-elevated border border-subtle"
                  >
                    <input
                      type="color"
                      value={col.color}
                      onChange={(e) =>
                        updateBoardColumn(project.id, col.id, { color: e.target.value })
                      }
                      aria-label={`${col.title} color`}
                      className="w-8 h-8 rounded-lg border border-subtle bg-surface cursor-pointer p-0.5 shrink-0"
                    />
                    <input
                      type="text"
                      value={col.title}
                      onChange={(e) =>
                        updateBoardColumn(project.id, col.id, { title: e.target.value })
                      }
                      aria-label={col.title}
                      className="flex-1 min-w-[120px] min-h-[36px] px-2.5 rounded-lg bg-surface border border-subtle text-xs font-semibold text-primary"
                    />
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-secondary cursor-pointer px-2 py-1 rounded-lg bg-surface border border-subtle">
                      <input
                        type="checkbox"
                        checked={col.isDone}
                        onChange={(e) =>
                          updateBoardColumn(project.id, col.id, { isDone: e.target.checked })
                        }
                        className="w-3.5 h-3.5 accent-[var(--accent)]"
                      />
                      <span>{t.boardColumns.doneBadge}</span>
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveBoardColumn(project.id, col.id, -1)}
                        disabled={idx === 0}
                        aria-label={`Move ${col.title} backward`}
                        className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-muted hover:text-primary disabled:opacity-30"
                      >
                        <PrevColIcon className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveBoardColumn(project.id, col.id, 1)}
                        disabled={idx === boardColumns.length - 1}
                        aria-label={`Move ${col.title} forward`}
                        className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-muted hover:text-primary disabled:opacity-30"
                      >
                        <NextColIcon className="w-4 h-4" />
                      </button>
                      {boardColumns.length > 1 && (
                        <button
                          type="button"
                          onClick={() => deleteBoardColumn(project.id, col.id)}
                          aria-label={`${t.actions.delete} ${col.title}`}
                          className="min-w-[34px] min-h-[34px] rounded-lg flex items-center justify-center text-muted hover:text-rose-500"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
            {unassignedBoardTasks.length > 0 && (
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={async () => {
                  if (!draggedTaskId) return;
                  await moveTaskToBoardColumn(draggedTaskId, null, false);
                  setDraggedTaskId(null);
                }}
                className="w-[280px] sm:w-[300px] shrink-0 snap-start rounded-2xl bg-elevated/70 border border-subtle p-3 flex flex-col gap-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-muted truncate">
                    {t.boardColumns.unassignedCol}{' '}
                    <span className="text-xs font-normal tabular-nums">
                      ({unassignedBoardTasks.length})
                    </span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => setQuickAddOpen(true, { projectId: project.id })}
                    aria-label={t.actions.addTask}
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-surface border border-subtle text-primary"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2 min-h-[120px]">
                  {unassignedBoardTasks.map((tk) => (
                    <div
                      key={tk.id}
                      draggable
                      onDragStart={() => setDraggedTaskId(tk.id)}
                      className="space-y-1"
                    >
                      <TaskRow task={tk} hideQuickActions />
                      <div className="flex items-center justify-end gap-1 px-1">
                        {boardColumns.map((targetCol) => (
                          <button
                            key={targetCol.id}
                            type="button"
                            onClick={() =>
                              moveTaskToBoardColumn(tk.id, targetCol.id, targetCol.isDone)
                            }
                            className="px-2 py-0.5 rounded-md bg-surface border border-subtle text-[10px] font-semibold text-secondary hover:text-primary"
                          >
                            → {targetCol.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {boardColumns.map((col) => {
              const items = doneColumnTasksById.get(col.id) ?? [];
              return (
                <div
                  key={col.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={async () => {
                    if (!draggedTaskId) return;
                    await moveTaskToBoardColumn(draggedTaskId, col.id, col.isDone);
                    setDraggedTaskId(null);
                  }}
                  className="w-[280px] sm:w-[300px] shrink-0 snap-start rounded-2xl bg-elevated/70 border border-subtle p-3 flex flex-col gap-3"
                  style={{ borderTopWidth: '3px', borderTopColor: col.color }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: col.color }}
                      />
                      <h2 className="text-sm font-bold text-primary truncate">
                        {col.title}{' '}
                        <span className="text-xs font-normal text-muted tabular-nums">
                          ({items.length})
                        </span>
                      </h2>
                      {col.isDone && (
                        <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold shrink-0">
                          {t.boardColumns.doneBadge}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setQuickAddOpen(true, {
                          projectId: project.id,
                          boardColumnId: col.id,
                        })
                      }
                      aria-label={`${t.actions.addTask} ${col.title}`}
                      className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-surface border border-subtle text-primary shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2 min-h-[120px]">
                    {items.map((tk) => (
                      <div
                        key={tk.id}
                        draggable
                        onDragStart={() => setDraggedTaskId(tk.id)}
                        className="space-y-1"
                      >
                        <TaskRow task={tk} hideQuickActions />
                        {boardColumns.length > 1 && (
                          <div className="flex flex-wrap items-center justify-end gap-1 px-1">
                            {boardColumns
                              .filter((c) => c.id !== col.id)
                              .map((targetCol) => (
                                <button
                                  key={targetCol.id}
                                  type="button"
                                  onClick={() =>
                                    moveTaskToBoardColumn(
                                      tk.id,
                                      targetCol.id,
                                      targetCol.isDone
                                    )
                                  }
                                  className="px-2 py-0.5 rounded-md bg-surface border border-subtle text-[10px] font-semibold text-secondary hover:text-primary"
                                >
                                  → {targetCol.title}
                                </button>
                              ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* KANBAN MODE FALLBACK (when customBoardColumns flag is off) */}
      {effectiveMode === 'kanban' && !flags.customBoardColumns && (
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
          {[
            { id: null as string | null, title: t.projects.noSection, items: unsectionedTasks },
            ...sections.map((sec) => ({
              id: sec.id as string | null,
              title: sec.title,
              items: activeProjectTasks.filter((tk) => tk.sectionId === sec.id),
            })),
          ].map((col) => (
            <div
              key={col.id ?? 'general'}
              onDragOver={(e) => e.preventDefault()}
              onDrop={async () => {
                if (!draggedTaskId) return;
                await updateTask(draggedTaskId, { sectionId: col.id });
                setDraggedTaskId(null);
              }}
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
                    <TaskRow task={tk} hideQuickActions />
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
