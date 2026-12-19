import React, { useState } from 'react';
import {
  Bell,
  Calendar,
  Check,
  Clock,
  CopyPlus,
  Flag,
  Folder,
  Moon,
  Pin,
  Play,
  Plus,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Star,
  Tag,
  Timer,
  Trash2,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { MarkdownView } from '../../components/ui/MarkdownView';
import { createId, db } from '../../db/database';
import { getPriorityColor, getPriorityLabel, getT } from '../../i18n/translations';
import { notificationService } from '../../services/notificationService';
import { useFocusStore } from '../../store/useFocusStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { getFieldsForProject } from '../../utils/customFields';
import { formatDurationHM, getTaskTotalFocusMinutes } from '../../utils/focus';
import type {
  CustomFieldValue,
  CustomUnit,
  Priority,
  RecurrenceRule,
  RecurrenceType,
  RoutineDurationType,
  RoutineRepeatType,
  SubtaskNode,
} from '../../types';
import { addDaysISO, getEffectiveTodayISO } from '../../utils/dates';
import {
  addSubtaskInTree,
  deleteSubtaskInTree,
  toggleSubtaskInTree,
} from '../../utils/taskFilters';
import { PrayerAnchorPicker } from '../prayers/PrayerAnchorPicker';

function NestedSubtaskTree({
  nodes,
  depth = 0,
  onToggle,
  onAddChild,
  onDelete,
  placeholder,
}: {
  nodes: SubtaskNode[];
  depth?: number;
  onToggle: (id: string) => void;
  onAddChild: (parentId: string, title: string) => void;
  onDelete: (id: string) => void;
  placeholder: string;
}) {
  const [addingFor, setAddingFor] = useState<string | null>(null);
  const [childTitle, setChildTitle] = useState('');

  return (
    <div className={depth > 0 ? 'ms-5 ps-3 border-s border-subtle space-y-1.5 mt-1.5' : 'space-y-1.5'}>
      {nodes.map((node) => (
        <div key={node.id}>
          <div className="flex items-center gap-2 py-1">
            <button
              type="button"
              onClick={() => onToggle(node.id)}
              aria-label={node.title}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg"
            >
              <span
                className={`w-4 h-4 rounded border flex items-center justify-center ${
                  node.completed
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-400'
                }`}
              >
                {node.completed && <Check className="w-3 h-3 stroke-[3]" />}
              </span>
            </button>
            <span
              className={`flex-1 text-sm ${
                node.completed ? 'line-through text-muted' : 'text-primary'
              }`}
            >
              {node.title}
            </span>
            <button
              type="button"
              onClick={() => setAddingFor(addingFor === node.id ? null : node.id)}
              aria-label={`Add nested subtask under ${node.title}`}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-muted hover:text-primary hover:bg-elevated"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(node.id)}
              aria-label={`Delete subtask ${node.title}`}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-muted hover:text-rose-500 hover:bg-elevated"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {addingFor === node.id && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!childTitle.trim()) return;
                onAddChild(node.id, childTitle.trim());
                setChildTitle('');
                setAddingFor(null);
              }}
              className="ms-8 flex items-center gap-2 my-1"
            >
              <input
                type="text"
                autoFocus
                value={childTitle}
                onChange={(e) => setChildTitle(e.target.value)}
                placeholder={placeholder}
                className="flex-1 min-h-[38px] px-3 rounded-lg bg-elevated border border-subtle text-xs"
              />
              <button
                type="submit"
                className="min-h-[38px] px-3 rounded-lg accent-bg text-xs font-semibold"
              >
                +
              </button>
            </form>
          )}

          {node.children.length > 0 && (
            <NestedSubtaskTree
              nodes={node.children}
              depth={depth + 1}
              onToggle={onToggle}
              onAddChild={onAddChild}
              onDelete={onDelete}
              placeholder={placeholder}
            />
          )}
        </div>
      ))}
    </div>
  );
}

export function TaskDetailSheet() {
  const activeTaskId = useTaskStore((s) => s.activeTaskDetailId);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);
  const task = useTaskStore((s) => s.tasks.find((t) => t.id === activeTaskId));
  const updateTask = useTaskStore((s) => s.updateTask);
  const deleteTask = useTaskStore((s) => s.deleteTask);
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);
  const createRoutine = useTaskStore((s) => s.createRoutine);
  const setActiveRoutineDetailId = useTaskStore((s) => s.setActiveRoutineDetailId);
  const hydrate = useTaskStore((s) => s.hydrate);
  const projects = useTaskStore((s) => s.projects);
  const sections = useTaskStore((s) => s.sections);
  const labels = useTaskStore((s) => s.labels);
  const createLabel = useTaskStore((s) => s.createLabel);
  const customFields = useTaskStore((s) => s.customFields);
  const saveTaskAsTemplate = useTaskStore((s) => s.saveTaskAsTemplate);
  const toggleTaskPin = useTaskStore((s) => s.toggleTaskPin);
  const focusSessions = useTaskStore((s) => s.focusSessions);
  const openFocus = useFocusStore((s) => s.openFocus);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const flags = useSettingsStore((s) => s.featureFlags);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const t = getT(language);

  const effectiveToday = getEffectiveTodayISO(dayStartsAt);

  const [notesMode, setNotesMode] = useState<'edit' | 'preview'>('edit');
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [newCheckTitle, setNewCheckTitle] = useState('');
  const [newLabelName, setNewLabelName] = useState('');
  const [templatePromptOpen, setTemplatePromptOpen] = useState(false);
  const [templateName, setTemplateName] = useState('');
  const [templateSavedMsg, setTemplateSavedMsg] = useState(false);

  // Convert-to-routine configurator state
  const [showRoutineBuilder, setShowRoutineBuilder] = useState(false);
  const [routineRepeat, setRoutineRepeat] = useState<RoutineRepeatType>('daily');
  const [routineWeekdays, setRoutineWeekdays] = useState<number[]>([]);
  const [routineInterval, setRoutineInterval] = useState(2);
  const [routineDurationType, setRoutineDurationType] = useState<RoutineDurationType>('days');
  const [routineDurationDays, setRoutineDurationDays] = useState(30);
  const [routineEndDate, setRoutineEndDate] = useState('');
  const [routineStartDate, setRoutineStartDate] = useState('');
  const [routineReminder, setRoutineReminder] = useState<number | null>(null);

  if (!task) {
    return (
      <BottomSheet open={false} onClose={() => setActiveTaskDetailId(null)}>
        <div />
      </BottomSheet>
    );
  }

  const applicableCustomFields = flags.customFields
    ? getFieldsForProject(customFields, task.projectId)
    : [];

  const updateCustomFieldValue = (fieldId: string, val: CustomFieldValue) => {
    updateTask(task.id, {
      customFields: {
        ...(task.customFields ?? {}),
        [fieldId]: val,
      },
    });
  };

  const projectSections = sections.filter((s) => s.projectId === task.projectId);

  const updateRecurrenceType = (type: RecurrenceType | 'none') => {
    if (type === 'none') {
      updateTask(task.id, { recurrence: null });
      return;
    }
    const base: RecurrenceRule = task.recurrence ?? { type: 'daily', interval: 1 };
    updateTask(task.id, {
      recurrence: {
        ...base,
        type,
        interval: base.interval || 1,
        customUnit: base.customUnit || 'days',
      },
    });
  };

  return (
    <BottomSheet
      open={Boolean(task)}
      onClose={() => setActiveTaskDetailId(null)}
      title={t.actions.edit}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5 pb-4">
        {/* Title & completion */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => toggleTaskCompletion(task.id)}
            aria-label={t.actions.complete}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl"
          >
            <span
              className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                task.status === 'completed'
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : 'bg-transparent'
              }`}
              style={
                task.status !== 'completed'
                  ? { borderColor: getPriorityColor(task.priority, priorityStyles) }
                  : undefined
              }
            >
              {task.status === 'completed' && <Check className="w-4 h-4 stroke-[3]" />}
            </span>
          </button>

          <input
            type="text"
            value={task.title}
            onChange={(e) => updateTask(task.id, { title: e.target.value })}
            placeholder={t.taskDetail.titlePlaceholder}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl bg-elevated border border-subtle text-base font-bold text-primary focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>

        {/* Focus Time & Start Focus */}
        {flags.focusMode && (
          <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-elevated/70 border border-subtle">
            <div className="flex items-center gap-2 min-w-0">
              <Timer className="w-4 h-4 accent-text shrink-0" />
              <span className="text-xs text-muted">{t.focus.totalFocusOnTask}:</span>
              <span className="text-xs font-bold text-primary tabular-nums">
                {formatDurationHM(getTaskTotalFocusMinutes(focusSessions, task.id), language)}
              </span>
            </div>
            {task.status !== 'completed' && (
              <button
                type="button"
                onClick={() => {
                  setActiveTaskDetailId(null);
                  openFocus(task, true);
                }}
                className="min-h-[40px] px-3.5 rounded-xl accent-soft-bg text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t.focus.startFocus}</span>
              </button>
            )}
          </div>
        )}

        {/* Markdown Notes */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted">{t.taskDetail.notesPlaceholder.split('(')[0]}</span>
            <div className="flex items-center gap-1 p-0.5 rounded-lg bg-elevated border border-subtle">
              <button
                type="button"
                onClick={() => setNotesMode('edit')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                  notesMode === 'edit' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                }`}
              >
                {t.taskDetail.editNotes}
              </button>
              <button
                type="button"
                onClick={() => setNotesMode('preview')}
                className={`px-2.5 py-1 rounded-md text-xs font-medium ${
                  notesMode === 'preview' ? 'bg-surface text-primary shadow-sm' : 'text-muted'
                }`}
              >
                {t.taskDetail.previewNotes}
              </button>
            </div>
          </div>

          {notesMode === 'edit' ? (
            <textarea
              rows={3}
              value={task.notes}
              onChange={(e) => updateTask(task.id, { notes: e.target.value })}
              placeholder={t.taskDetail.notesPlaceholder}
              className="w-full p-3 rounded-xl bg-elevated border border-subtle text-sm text-primary focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          ) : (
            <div className="p-3 rounded-xl bg-elevated border border-subtle min-h-[80px]">
              {task.notes.trim() ? (
                <MarkdownView content={task.notes} />
              ) : (
                <p className="text-xs text-muted">{t.taskDetail.notesPlaceholder}</p>
              )}
            </div>
          )}
        </div>

        {/* Schedule Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              {t.taskDetail.dueDate}
            </span>
            <input
              type="date"
              value={task.dueDate || ''}
              onChange={(e) => updateTask(task.id, { dueDate: e.target.value || null })}
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            />
          </label>

          <div className="space-y-1">
            <span className="text-xs font-medium text-muted flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              {t.taskDetail.dueTime}
            </span>
            <PrayerAnchorPicker
              compact
              timeValue={task.dueTime}
              anchorValue={task.prayerAnchor ?? null}
              dateISO={task.dueDate || effectiveToday}
              onChangeTime={(t24) => updateTask(task.id, { dueTime: t24, prayerAnchor: null })}
              onChangeAnchor={(anc) =>
                updateTask(task.id, {
                  prayerAnchor: anc,
                  dueTime: anc ? null : task.dueTime,
                })
              }
            />
          </div>
        </div>

        {/* Evening & Status & Duration */}
        <div className="flex flex-wrap items-center gap-2">
          {flags.eveningSection && (
            <button
              type="button"
              onClick={() => updateTask(task.id, { isEvening: !task.isEvening })}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border flex items-center gap-2 ${
                task.isEvening
                  ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>{t.taskDetail.eveningToggle}</span>
            </button>
          )}

          {flags.somedayView && task.status !== 'completed' && (
            <button
              type="button"
              onClick={() =>
                updateTask(task.id, {
                  status: task.status === 'someday' ? 'active' : 'someday',
                })
              }
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border ${
                task.status === 'someday'
                  ? 'accent-soft-bg border-[var(--accent)]'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              {task.status === 'someday' ? t.taskDetail.somedayStatus : t.actions.moveToSomeday}
            </button>
          )}

          <button
            type="button"
            onClick={() => toggleTaskPin(task.id)}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold border flex items-center gap-1.5 ${
              task.pinned
                ? 'accent-soft-bg border-[var(--accent)]'
                : 'bg-elevated border-subtle text-secondary'
            }`}
          >
            <Pin className="w-3.5 h-3.5" />
            <span>{t.customization.pinnedBadge}</span>
          </button>

          {flags.estimatedDuration && (
            <label className="flex items-center gap-2 bg-elevated border border-subtle rounded-xl px-3 min-h-[44px]">
              <Timer className="w-4 h-4 text-muted" />
              <input
                type="number"
                min={0}
                step={5}
                value={task.estimatedMinutes ?? ''}
                onChange={(e) =>
                  updateTask(task.id, {
                    estimatedMinutes: e.target.value ? Number(e.target.value) : null,
                  })
                }
                placeholder={t.taskDetail.duration}
                className="w-24 bg-transparent text-xs text-primary focus:outline-none tabular-nums"
              />
            </label>
          )}
        </div>

        {/* Priority */}
        <div className="space-y-1.5">
          <span className="text-xs font-medium text-muted flex items-center gap-1.5">
            <Flag className="w-3.5 h-3.5" />
            {t.taskDetail.priority}
          </span>
          <div className="grid grid-cols-4 gap-2">
            {([1, 2, 3, 4] as Priority[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => updateTask(task.id, { priority: p })}
                className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold border transition-colors truncate ${
                  task.priority === p
                    ? 'accent-soft-bg border-[var(--accent)] text-primary'
                    : 'bg-elevated border-subtle text-secondary'
                }`}
              >
                <span style={{ color: getPriorityColor(p, priorityStyles) }}>● </span>
                {getPriorityLabel(p, language, priorityStyles).split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        {/* Project & Section */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-muted flex items-center gap-1.5">
              <Folder className="w-3.5 h-3.5" />
              {t.taskDetail.project}
            </span>
            <select
              value={task.projectId || ''}
              onChange={(e) =>
                updateTask(task.id, {
                  projectId: e.target.value || null,
                  sectionId: null,
                })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
            >
              <option value="">{t.quickAdd.noProject}</option>
              {projects
                .filter((p) => !p.archived)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>

          {task.projectId && (
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">{t.taskDetail.section}</span>
              <select
                value={task.sectionId || ''}
                onChange={(e) => updateTask(task.id, { sectionId: e.target.value || null })}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              >
                <option value="">{t.projects.noSection}</option>
                {projectSections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {/* Labels */}
        <div className="space-y-2">
          <span className="text-xs font-medium text-muted flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5" />
            {t.taskDetail.labels}
          </span>
          <div className="flex flex-wrap gap-2">
            {labels.map((lbl) => {
              const active = task.labelIds.includes(lbl.id);
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() =>
                    updateTask(task.id, {
                      labelIds: active
                        ? task.labelIds.filter((id) => id !== lbl.id)
                        : [...task.labelIds, lbl.id],
                    })
                  }
                  className={`min-h-[40px] px-3 rounded-xl text-xs font-medium border ${
                    active
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-elevated border-subtle text-secondary'
                  }`}
                >
                  @{lbl.name}
                </button>
              );
            })}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newLabelName.trim()) return;
                const lbl = await createLabel(newLabelName.trim(), '#0f766e');
                await updateTask(task.id, { labelIds: [...task.labelIds, lbl.id] });
                setNewLabelName('');
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder={t.actions.addLabel}
                className="min-h-[40px] w-28 px-2.5 rounded-xl bg-elevated border border-subtle text-xs"
              />
              <button
                type="submit"
                aria-label={t.actions.addLabel}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-elevated border border-subtle flex items-center justify-center text-primary"
              >
                <Plus className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Recurrence */}
        {flags.recurrence && (
          <div className="space-y-2 p-3.5 rounded-2xl bg-elevated/60 border border-subtle">
            <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
              <Repeat className="w-3.5 h-3.5" />
              {t.taskDetail.recurrence}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {(
                ['none', 'daily', 'weekly', 'monthly', 'custom', 'after_completion'] as const
              ).map((typeKey) => {
                const isActive =
                  typeKey === 'none'
                    ? !task.recurrence
                    : task.recurrence?.type === typeKey;
                return (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => updateRecurrenceType(typeKey)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                      isActive
                        ? 'accent-bg border-transparent'
                        : 'bg-surface border-subtle text-secondary'
                    }`}
                  >
                    {t.recurrence[typeKey]}
                  </button>
                );
              })}
            </div>

            {task.recurrence && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs text-muted">{t.recurrence.intervalLabel}</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={task.recurrence.interval}
                  onChange={(e) =>
                    updateTask(task.id, {
                      recurrence: {
                        ...task.recurrence!,
                        interval: Math.max(1, Number(e.target.value) || 1),
                      },
                    })
                  }
                  className="w-16 min-h-[38px] px-2 rounded-lg bg-surface border border-subtle text-xs text-center tabular-nums"
                />
                {(task.recurrence.type === 'custom' ||
                  task.recurrence.type === 'after_completion') && (
                  <select
                    value={task.recurrence.customUnit || 'days'}
                    onChange={(e) =>
                      updateTask(task.id, {
                        recurrence: {
                          ...task.recurrence!,
                          customUnit: e.target.value as CustomUnit,
                        },
                      })
                    }
                    className="min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs"
                  >
                    <option value="days">{t.recurrence.days}</option>
                    <option value="weeks">{t.recurrence.weeks}</option>
                    <option value="months">{t.recurrence.months}</option>
                  </select>
                )}

                {task.recurrence.type === 'weekly' && (
                  <div className="flex flex-wrap gap-1 pt-1 w-full">
                    {t.weekdaysShort.map((label, dayIdx) => {
                      const active = task.recurrence?.weekdays?.includes(dayIdx);
                      return (
                        <button
                          key={dayIdx}
                          type="button"
                          onClick={() => {
                            const cur = task.recurrence?.weekdays ?? [];
                            const next = active
                              ? cur.filter((d) => d !== dayIdx)
                              : [...cur, dayIdx];
                            updateTask(task.id, {
                              recurrence: { ...task.recurrence!, weekdays: next },
                            });
                          }}
                          className={`min-h-[36px] px-2.5 rounded-lg text-xs border ${
                            active
                              ? 'accent-soft-bg border-[var(--accent)] font-semibold'
                              : 'bg-surface border-subtle text-muted'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Convert to Daily Routine */}
        {flags.dailyRoutines && task.status !== 'completed' && (
          <div className="space-y-3 p-3.5 rounded-2xl bg-elevated/60 border border-subtle">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 accent-text" />
                {t.routines.modeRoutine}
              </span>
              <button
                type="button"
                onClick={() => {
                  setShowRoutineBuilder(!showRoutineBuilder);
                  if (!routineStartDate) setRoutineStartDate(effectiveToday);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary"
              >
                {showRoutineBuilder ? t.actions.cancel : t.routines.convertToRoutine}
              </button>
            </div>

            {showRoutineBuilder && (
              <div className="space-y-3 pt-1">
                <div className="space-y-1.5">
                  <span className="text-[11px] text-muted block">{t.routines.repeatLabel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: 'daily', label: t.routines.repeatDaily },
                        { id: 'weekdays', label: t.routines.repeatWeekdays },
                        { id: 'interval', label: t.routines.repeatInterval },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setRoutineRepeat(opt.id)}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                          routineRepeat === opt.id
                            ? 'accent-bg border-transparent'
                            : 'bg-surface border-subtle text-secondary'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {routineRepeat === 'weekdays' && (
                  <div className="flex flex-wrap gap-1">
                    {t.weekdaysShort.map((label, dayIdx) => {
                      const active = routineWeekdays.includes(dayIdx);
                      return (
                        <button
                          key={dayIdx}
                          type="button"
                          onClick={() =>
                            setRoutineWeekdays(
                              active
                                ? routineWeekdays.filter((d) => d !== dayIdx)
                                : [...routineWeekdays, dayIdx]
                            )
                          }
                          className={`min-h-[36px] px-2.5 rounded-lg text-xs border ${
                            active
                              ? 'accent-soft-bg border-[var(--accent)] font-semibold'
                              : 'bg-surface border-subtle text-muted'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {routineRepeat === 'interval' && (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted">{t.routines.everyNDays}</span>
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={routineInterval}
                      onChange={(e) => setRoutineInterval(Math.max(1, Number(e.target.value) || 1))}
                      className="w-20 min-h-[38px] px-2 rounded-lg bg-surface border border-subtle text-xs text-center tabular-nums"
                    />
                  </div>
                )}

                <div className="space-y-1.5">
                  <span className="text-[11px] text-muted block">{t.routines.durationLabel}</span>
                  <div className="flex flex-wrap gap-1.5">
                    {([7, 14, 30, 90] as const).map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => {
                          setRoutineDurationType('days');
                          setRoutineDurationDays(days);
                        }}
                        className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border tabular-nums ${
                          routineDurationType === 'days' && routineDurationDays === days
                            ? 'accent-bg border-transparent'
                            : 'bg-surface border-subtle text-secondary'
                        }`}
                      >
                        {days} {t.routines.daysWord}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setRoutineDurationType('until')}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                        routineDurationType === 'until'
                          ? 'accent-bg border-transparent'
                          : 'bg-surface border-subtle text-secondary'
                      }`}
                    >
                      {t.routines.durationUntil}
                    </button>
                    <button
                      type="button"
                      onClick={() => setRoutineDurationType('forever')}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                        routineDurationType === 'forever'
                          ? 'accent-bg border-transparent'
                          : 'bg-surface border-subtle text-secondary'
                      }`}
                    >
                      {t.routines.durationForever}
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-muted">{t.routines.startDate}</span>
                    <input
                      type="date"
                      value={routineStartDate || effectiveToday}
                      onChange={(e) => setRoutineStartDate(e.target.value || effectiveToday)}
                      className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs"
                    />
                  </label>

                  {routineDurationType === 'until' && (
                    <label className="block space-y-1">
                      <span className="text-[11px] text-muted">{t.routines.durationUntil}</span>
                      <input
                        type="date"
                        value={
                          routineEndDate ||
                          addDaysISO(routineStartDate || effectiveToday, 29)
                        }
                        min={routineStartDate || effectiveToday}
                        onChange={(e) => setRoutineEndDate(e.target.value)}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs"
                      />
                    </label>
                  )}

                  {flags.reminders && (
                    <label className="block space-y-1">
                      <span className="text-[11px] text-muted">{t.routines.dailyReminder}</span>
                      <select
                        value={routineReminder === null ? '' : String(routineReminder)}
                        onChange={async (e) => {
                          const val = e.target.value === '' ? null : Number(e.target.value);
                          if (val !== null) await notificationService.requestPermission();
                          setRoutineReminder(val);
                        }}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs"
                      >
                        <option value="">{t.routines.noReminder}</option>
                        <option value="0">{t.reminders.atTime}</option>
                        <option value="10">{t.reminders.min10}</option>
                        <option value="30">{t.reminders.min30}</option>
                        <option value="60">{t.reminders.hour1}</option>
                      </select>
                    </label>
                  )}
                </div>

                <button
                  type="button"
                  onClick={async () => {
                    const startISO = routineStartDate || effectiveToday;
                    const created = await createRoutine({
                      title: task.title,
                      notes: task.notes,
                      repeatType: routineRepeat,
                      weekdays:
                        routineRepeat === 'weekdays'
                          ? routineWeekdays.length > 0
                            ? routineWeekdays
                            : [new Date().getDay()]
                          : [],
                      intervalDays: routineInterval,
                      startDate: startISO,
                      durationType: routineDurationType,
                      durationDays: routineDurationType === 'days' ? routineDurationDays : null,
                      endDate:
                        routineDurationType === 'until'
                          ? routineEndDate || addDaysISO(startISO, 29)
                          : null,
                      timeOfDay: task.dueTime,
                      reminderOffsetMinutes: routineReminder,
                      projectId: task.projectId,
                      labelIds: task.labelIds,
                      priority: task.priority,
                    });
                    await db.tasks.delete(task.id);
                    notificationService.cancelAllForTask(task.id);
                    await hydrate();
                    setShowRoutineBuilder(false);
                    setActiveTaskDetailId(null);
                    setActiveRoutineDetailId(created.id);
                  }}
                  className="w-full min-h-[44px] rounded-xl accent-bg text-xs font-bold flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{t.routines.createRoutine}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {/* Reminders */}
        {flags.reminders && (
          <div className="space-y-2 p-3.5 rounded-2xl bg-elevated/60 border border-subtle">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5" />
                {t.taskDetail.reminders}
              </span>
              <button
                type="button"
                onClick={async () => {
                  await notificationService.requestPermission();
                  const rem = { id: createId('rem'), offsetMinutes: 10 };
                  updateTask(task.id, { reminders: [...task.reminders, rem] });
                }}
                className="min-h-[36px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                {t.actions.addReminder}
              </button>
            </div>

            {task.reminders.map((rem) => (
              <div key={rem.id} className="flex items-center justify-between gap-2">
                <select
                  value={rem.offsetMinutes}
                  onChange={(e) => {
                    const offset = Number(e.target.value);
                    updateTask(task.id, {
                      reminders: task.reminders.map((r) =>
                        r.id === rem.id ? { ...r, offsetMinutes: offset } : r
                      ),
                    });
                  }}
                  className="flex-1 min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs"
                >
                  <option value={0}>{t.reminders.atTime}</option>
                  <option value={10}>{t.reminders.min10}</option>
                  <option value={30}>{t.reminders.min30}</option>
                  <option value={60}>{t.reminders.hour1}</option>
                  <option value={1440}>{t.reminders.day1}</option>
                </select>
                <button
                  type="button"
                  onClick={() =>
                    updateTask(task.id, {
                      reminders: task.reminders.filter((r) => r.id !== rem.id),
                    })
                  }
                  aria-label="Remove reminder"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-muted hover:text-rose-500"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Nested Subtasks */}
        {flags.subtasks && (
          <div className="space-y-2 p-3.5 rounded-2xl bg-elevated/60 border border-subtle">
            <span className="text-xs font-semibold text-primary block">
              {t.taskDetail.subtasks}
            </span>
            <NestedSubtaskTree
              nodes={task.subtasks}
              onToggle={(subId) =>
                updateTask(task.id, {
                  subtasks: toggleSubtaskInTree(task.subtasks, subId),
                })
              }
              onAddChild={(parentId, title) =>
                updateTask(task.id, {
                  subtasks: addSubtaskInTree(task.subtasks, parentId, {
                    id: createId('sub'),
                    title,
                    completed: false,
                    children: [],
                  }),
                })
              }
              onDelete={(subId) =>
                updateTask(task.id, {
                  subtasks: deleteSubtaskInTree(task.subtasks, subId),
                })
              }
              placeholder={t.actions.addSubtask}
            />
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newSubtaskTitle.trim()) return;
                updateTask(task.id, {
                  subtasks: addSubtaskInTree(task.subtasks, null, {
                    id: createId('sub'),
                    title: newSubtaskTitle.trim(),
                    completed: false,
                    children: [],
                  }),
                });
                setNewSubtaskTitle('');
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                placeholder={t.actions.addSubtask}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-xs"
              />
              <button
                type="submit"
                className="min-h-[42px] px-3.5 rounded-xl accent-bg text-xs font-semibold"
              >
                +
              </button>
            </form>
          </div>
        )}

        {/* Checklist */}
        {flags.checklist && (
          <div className="space-y-2 p-3.5 rounded-2xl bg-elevated/60 border border-subtle">
            <span className="text-xs font-semibold text-primary block">
              {t.taskDetail.checklist}
            </span>
            <div className="space-y-1">
              {task.checklist.map((item) => (
                <div key={item.id} className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateTask(task.id, {
                        checklist: task.checklist.map((c) =>
                          c.id === item.id ? { ...c, completed: !c.completed } : c
                        ),
                      })
                    }
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center"
                  >
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center ${
                        item.completed
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'border-slate-400'
                      }`}
                    >
                      {item.completed && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                  <span
                    className={`flex-1 text-sm ${
                      item.completed ? 'line-through text-muted' : 'text-primary'
                    }`}
                  >
                    {item.title}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateTask(task.id, {
                        checklist: task.checklist.filter((c) => c.id !== item.id),
                      })
                    }
                    aria-label="Delete checklist item"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center text-muted hover:text-rose-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newCheckTitle.trim()) return;
                updateTask(task.id, {
                  checklist: [
                    ...task.checklist,
                    { id: createId('chk'), title: newCheckTitle.trim(), completed: false },
                  ],
                });
                setNewCheckTitle('');
              }}
              className="flex items-center gap-2 pt-1"
            >
              <input
                type="text"
                value={newCheckTitle}
                onChange={(e) => setNewCheckTitle(e.target.value)}
                placeholder={t.actions.addChecklist}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-surface border border-subtle text-xs"
              />
              <button
                type="submit"
                className="min-h-[42px] px-3.5 rounded-xl accent-bg text-xs font-semibold"
              >
                +
              </button>
            </form>
          </div>
        )}

        {/* Custom Fields */}
        {applicableCustomFields.length > 0 && (
          <div className="space-y-3 p-3.5 rounded-2xl bg-elevated/60 border border-subtle">
            <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 accent-text" />
              {t.customFields.settingsTitle}
            </span>

            <div className="space-y-3">
              {applicableCustomFields.map((field) => {
                const val = task.customFields?.[field.id];
                return (
                  <div key={field.id} className="space-y-1">
                    <span className="text-[11px] font-medium text-muted block">{field.name}</span>

                    {(field.type === 'text' || field.type === 'url') && (
                      <input
                        type={field.type === 'url' ? 'url' : 'text'}
                        value={typeof val === 'string' ? val : ''}
                        onChange={(e) =>
                          updateCustomFieldValue(field.id, e.target.value || null)
                        }
                        placeholder={field.type === 'url' ? 'https://...' : field.name}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs text-primary"
                      />
                    )}

                    {field.type === 'number' && (
                      <input
                        type="number"
                        value={typeof val === 'number' ? val : ''}
                        onChange={(e) =>
                          updateCustomFieldValue(
                            field.id,
                            e.target.value === '' ? null : Number(e.target.value)
                          )
                        }
                        className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs text-primary tabular-nums"
                      />
                    )}

                    {field.type === 'date' && (
                      <input
                        type="date"
                        value={typeof val === 'string' ? val : ''}
                        onChange={(e) => updateCustomFieldValue(field.id, e.target.value || null)}
                        className="w-full min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs text-primary"
                      />
                    )}

                    {field.type === 'checkbox' && (
                      <label className="flex items-center gap-2 min-h-[38px] text-xs text-primary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={val === true}
                          onChange={(e) => updateCustomFieldValue(field.id, e.target.checked)}
                          className="w-4 h-4 accent-[var(--accent)]"
                        />
                        <span>{field.name}</span>
                      </label>
                    )}

                    {field.type === 'rating' && (
                      <div className="flex items-center gap-1">
                        {[1, 2, 3, 4, 5].map((star) => {
                          const active = typeof val === 'number' && val >= star;
                          return (
                            <button
                              key={star}
                              type="button"
                              onClick={() =>
                                updateCustomFieldValue(field.id, val === star ? null : star)
                              }
                              aria-label={`${field.name} ${star}`}
                              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-lg bg-surface border border-subtle"
                            >
                              <Star
                                className={`w-4 h-4 ${
                                  active ? 'text-amber-500 fill-amber-500' : 'text-muted'
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {field.type === 'single_select' && (
                      <div className="flex flex-wrap gap-1.5">
                        {field.options.map((opt) => {
                          const active = val === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateCustomFieldValue(field.id, active ? null : opt.id)
                              }
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border flex items-center gap-1.5 ${
                                active
                                  ? 'border-[var(--accent)] bg-surface font-bold'
                                  : 'bg-surface border-subtle text-secondary'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: opt.color }}
                              />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {field.type === 'multi_select' && (
                      <div className="flex flex-wrap gap-1.5">
                        {field.options.map((opt) => {
                          const arr = Array.isArray(val) ? val : [];
                          const active = arr.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => {
                                const next = active
                                  ? arr.filter((x) => x !== opt.id)
                                  : [...arr, opt.id];
                                updateCustomFieldValue(field.id, next);
                              }}
                              className={`min-h-[36px] px-3 rounded-xl text-xs font-medium border flex items-center gap-1.5 ${
                                active
                                  ? 'border-[var(--accent)] bg-surface font-bold'
                                  : 'bg-surface border-subtle text-secondary'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: opt.color }}
                              />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Save as Template */}
        {flags.templates && (
          <div className="p-3.5 rounded-2xl bg-elevated/60 border border-subtle space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-primary flex items-center gap-1.5">
                <CopyPlus className="w-3.5 h-3.5 accent-text" />
                <span>{t.templates.saveAsTemplate}</span>
              </span>
              {templateSavedMsg ? (
                <span className="text-xs font-bold text-emerald-600">{t.templates.savedToast}</span>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setTemplateName(task.title);
                    setTemplatePromptOpen(!templatePromptOpen);
                  }}
                  className="min-h-[36px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold"
                >
                  {templatePromptOpen ? t.actions.cancel : t.templates.saveAsTemplate}
                </button>
              )}
            </div>
            {templatePromptOpen && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                  placeholder={t.templates.templateName}
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await saveTaskAsTemplate(task.id, templateName.trim() || task.title);
                    setTemplatePromptOpen(false);
                    setTemplateSavedMsg(true);
                    setTimeout(() => setTemplateSavedMsg(false), 2500);
                  }}
                  className="min-h-[40px] px-4 rounded-xl accent-bg text-xs font-bold"
                >
                  {t.actions.save}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Footer actions */}
        <div className="flex items-center justify-between pt-3 border-t border-subtle">
          <button
            type="button"
            onClick={() => deleteTask(task.id)}
            className="min-h-[44px] px-4 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-500/10 flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.actions.delete}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTaskDetailId(null)}
            className="min-h-[44px] px-5 rounded-xl text-sm font-bold accent-bg"
          >
            {t.actions.save}
          </button>
        </div>
      </div>
    </BottomSheet>
  );
}
