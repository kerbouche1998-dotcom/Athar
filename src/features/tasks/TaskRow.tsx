import React, { useRef, useState } from 'react';
import { motion, type PanInfo } from 'framer-motion';
import {
  CalendarClock,
  CalendarPlus,
  Check,
  GripVertical,
  Moon,
  Pin,
  Play,
  Repeat,
  Trash2,
} from 'lucide-react';
import { getPriorityColor, getT } from '../../i18n/translations';
import { useFocusStore } from '../../store/useFocusStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { SwipeActionType, Task } from '../../types';
import {
  formatCustomFieldDisplay,
  getCustomFieldChipColor,
  hasCustomFieldValue,
  isFieldVisibleForProject,
} from '../../utils/customFields';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { formatDisplayDate, formatTimeDisplay, getEffectiveTodayISO } from '../../utils/dates';
import {
  formatPrayerAnchorLabel,
  resolveTaskEffectiveTime24,
} from '../../utils/prayerTimes';
import { countSubtasks } from '../../utils/taskFilters';

interface TaskRowProps {
  task: Task;
  showDragHandle?: boolean;
  hideQuickActions?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export const TaskRow = React.memo(function TaskRow({
  task,
  showDragHandle = false,
  hideQuickActions = false,
}: TaskRowProps) {
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);
  const toggleTaskPin = useTaskStore((s) => s.toggleTaskPin);
  const postponeTaskToTomorrow = useTaskStore((s) => s.postponeTaskToTomorrow);
  const deleteTask = useTaskStore((s) => s.deleteTask);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);
  const setSchedulePickerTaskId = useTaskStore((s) => s.setSchedulePickerTaskId);
  const isSelected = useTaskStore((s) => s.selectedTaskIds.includes(task.id));
  const selectionMode = useTaskStore((s) => s.selectedTaskIds.length > 0);
  const toggleSelectTask = useTaskStore((s) => s.toggleSelectTask);
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);
  const customFields = useTaskStore((s) => s.customFields);
  const openFocus = useFocusStore((s) => s.openFocus);

  const language = useSettingsStore((s) => s.language);
  const density = useSettingsStore((s) => s.density);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const swipeActions = useSettingsStore((s) => s.swipeActions);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const prayer = useSettingsStore((s) => s.prayer);
  const flags = useSettingsStore((s) => s.featureFlags);
  useNativeUiStore((s) => s.dayRolloverTick);
  const t = getT(language);

  const isCompleted = task.status === 'completed';

  const longPressTimer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const [dragX, setDragX] = useState(0);

  const project = task.projectId ? projects.find((p) => p.id === task.projectId) : null;
  const taskLabels = task.labelIds
    .map((id) => labels.find((l) => l.id === id))
    .filter(Boolean);
  const subCounts = countSubtasks(task.subtasks);
  const todayISO = getEffectiveTodayISO(dayStartsAt);
  const isOverdue = Boolean(task.dueDate && task.dueDate < todayISO && !isCompleted);

  const effectiveSwipe = flags.customGesturesAndDefaults
    ? swipeActions
    : { right: 'complete' as SwipeActionType, left: 'postpone' as SwipeActionType };

  const paddingClass =
    density === 'compact' ? 'py-2 px-3' : density === 'spacious' ? 'py-4 px-4' : 'py-3 px-3.5';

  const visibleCardFields = flags.customFields
    ? customFields.filter(
        (cf) =>
          cf.showOnCard &&
          isFieldVisibleForProject(cf, task.projectId) &&
          hasCustomFieldValue(cf, task.customFields?.[cf.id])
      )
    : [];

  const startLongPress = () => {
    longPressed.current = false;
    longPressTimer.current = window.setTimeout(() => {
      longPressed.current = true;
      toggleSelectTask(task.id);
    }, 450);
  };

  const cancelLongPress = () => {
    if (longPressTimer.current !== null) {
      window.clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  };

  const handleRowClick = () => {
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    if (selectionMode) {
      toggleSelectTask(task.id);
      return;
    }
    setActiveTaskDetailId(task.id);
  };

  const runSwipeAction = async (action: SwipeActionType) => {
    switch (action) {
      case 'complete':
        await toggleTaskCompletion(task.id);
        break;
      case 'postpone':
        await postponeTaskToTomorrow(task.id);
        break;
      case 'schedule':
        setSchedulePickerTaskId(task.id);
        break;
      case 'delete':
        await deleteTask(task.id);
        break;
      case 'pin':
        await toggleTaskPin(task.id);
        break;
      case 'none':
        break;
    }
  };

  const handleDragEnd = async (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setDragX(0);
    if (!flags.swipeActions) return;
    if (info.offset.x > 95 && effectiveSwipe.right !== 'none') {
      await runSwipeAction(effectiveSwipe.right);
    } else if (info.offset.x < -75 && effectiveSwipe.left !== 'none') {
      await runSwipeAction(effectiveSwipe.left);
    }
  };

  const renderSwipeHint = (action: SwipeActionType) => {
    switch (action) {
      case 'complete':
        return (
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <Check className="w-4 h-4" />
            <span>{t.actions.complete}</span>
          </span>
        );
      case 'postpone':
        return (
          <span className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
            <CalendarClock className="w-4 h-4" />
            <span>{t.actions.postpone}</span>
          </span>
        );
      case 'schedule':
        return (
          <span className="flex items-center gap-1.5 text-xs font-bold text-blue-600 dark:text-blue-400">
            <CalendarPlus className="w-4 h-4" />
            <span>{t.planning.scheduleBtn}</span>
          </span>
        );
      case 'delete':
        return (
          <span className="flex items-center gap-1.5 text-xs font-bold text-rose-500">
            <Trash2 className="w-4 h-4" />
            <span>{t.actions.delete}</span>
          </span>
        );
      case 'pin':
        return (
          <span className="flex items-center gap-1.5 text-xs font-bold accent-text">
            <Pin className="w-4 h-4" />
            <span>{t.customization.pinnedBadge}</span>
          </span>
        );
      default:
        return <span />;
    }
  };

  const metaParts: string[] = [];
  if (task.dueDate) {
    metaParts.push(formatDisplayDate(task.dueDate, language, flags.hijriDates && useHijri, todayISO));
  }
  const effectiveTime24 = resolveTaskEffectiveTime24(
    task,
    task.dueDate || todayISO,
    prayer,
    flags.prayerTimes
  );
  if (flags.prayerTimes && task.prayerAnchor) {
    const anchorStr = formatPrayerAnchorLabel(task.prayerAnchor, language);
    metaParts.push(
      effectiveTime24
        ? `${anchorStr} (${formatTimeDisplay(effectiveTime24, language)})`
        : anchorStr
    );
  } else if (effectiveTime24) {
    metaParts.push(formatTimeDisplay(effectiveTime24, language));
  }
  if (project) {
    metaParts.push(project.name);
  }
  if (taskLabels.length > 0) {
    metaParts.push(taskLabels.map((l) => `@${l!.name}`).join(' · '));
  }
  if (flags.subtasks && subCounts.total > 0) {
    metaParts.push(`${subCounts.done}/${subCounts.total}`);
  }
  if (flags.estimatedDuration && task.estimatedMinutes) {
    metaParts.push(`${task.estimatedMinutes}m`);
  }

  return (
    <div className="relative overflow-hidden rounded-2xl">
      {/* Swipe background indicators */}
      {flags.swipeActions && Math.abs(dragX) > 10 && (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-between px-5 rounded-2xl bg-elevated"
        >
          {renderSwipeHint(effectiveSwipe.right)}
          {renderSwipeHint(effectiveSwipe.left)}
        </div>
      )}

      <motion.div
        drag={flags.swipeActions && !selectionMode ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.35}
        onDrag={(_, info) => setDragX(info.offset.x)}
        onDragEnd={handleDragEnd}
        onPointerDown={startLongPress}
        onPointerUp={cancelLongPress}
        onPointerCancel={cancelLongPress}
        onPointerMove={cancelLongPress}
        className={`relative bg-surface border transition-colors rounded-2xl ${paddingClass} ${
          isSelected
            ? 'border-[var(--accent)] ring-1 ring-[var(--accent)] bg-[var(--accent-soft)]'
            : 'border-subtle hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <div className="flex items-start gap-2.5">
          {showDragHandle && (
            <span className="min-h-[44px] flex items-center text-muted cursor-grab active:cursor-grabbing shrink-0">
              <GripVertical className="w-4 h-4" />
            </span>
          )}

          {/* Completion / Selection Checkbox (44px touch target) */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (selectionMode) toggleSelectTask(task.id);
              else toggleTaskCompletion(task.id);
            }}
            aria-label={
              isCompleted
                ? `${t.actions.reopen} ${task.title}`
                : `${t.actions.complete} ${task.title}`
            }
            className="min-w-[44px] min-h-[44px] -m-1.5 flex items-center justify-center shrink-0 rounded-xl"
          >
            <span
              className={`w-[22px] h-[22px] rounded-full border-2 flex items-center justify-center transition-all ${
                isSelected
                  ? 'accent-bg border-[var(--accent)]'
                  : isCompleted
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'bg-transparent'
              }`}
              style={
                !isCompleted && !isSelected
                  ? { borderColor: getPriorityColor(task.priority, priorityStyles) }
                  : undefined
              }
            >
              {(isCompleted || isSelected) && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </span>
          </button>

          {/* Main clickable task body */}
          <button
            type="button"
            onClick={handleRowClick}
            className="flex-1 min-w-0 text-start py-0.5 focus:outline-none"
          >
            <div className="flex items-center gap-1.5">
              {task.pinned && (
                <Pin className="w-3.5 h-3.5 accent-text shrink-0" aria-hidden="true" />
              )}
              <span
                className={`text-sm font-semibold leading-snug break-words ${
                  isCompleted ? 'line-through text-muted' : 'text-primary'
                }`}
              >
                {task.title}
              </span>
              {task.recurrence && flags.recurrence && (
                <Repeat className="w-3.5 h-3.5 text-muted shrink-0" aria-hidden="true" />
              )}
              {task.isEvening && flags.eveningSection && (
                <Moon className="w-3.5 h-3.5 text-indigo-500 shrink-0" aria-hidden="true" />
              )}
            </div>

            {metaParts.length > 0 && (
              <div
                className={`mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs tabular-nums ${
                  isOverdue ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-muted'
                }`}
              >
                {metaParts.map((part, i) => (
                  <React.Fragment key={`${part}_${i}`}>
                    {i > 0 && <span aria-hidden="true">·</span>}
                    <span className="truncate max-w-[160px]">{part}</span>
                  </React.Fragment>
                ))}
              </div>
            )}

            {visibleCardFields.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {visibleCardFields.map((cf) => {
                  const val = task.customFields?.[cf.id];
                  const formatted = formatCustomFieldDisplay(cf, val, language);
                  const chipColor = getCustomFieldChipColor(cf, val);
                  if (!formatted) return null;
                  return (
                    <span
                      key={cf.id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-elevated border border-subtle text-secondary max-w-full"
                      style={
                        chipColor
                          ? {
                              backgroundColor: `${chipColor}18`,
                              borderColor: `${chipColor}45`,
                              color: chipColor,
                            }
                          : undefined
                      }
                    >
                      <span className="opacity-70 shrink-0">{cf.name}:</span>
                      <span className="truncate font-semibold">{formatted}</span>
                    </span>
                  );
                })}
              </div>
            )}
          </button>

          {/* Quick desktop/tablet actions (hidden in selection mode or compact Kanban cards) */}
          {!selectionMode && !isCompleted && !hideQuickActions && (
            <div className="hidden sm:flex items-center gap-0.5 shrink-0">
              {flags.focusMode && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openFocus(task, true);
                  }}
                  aria-label={`${t.focus.startFocus} ${task.title}`}
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-muted hover:text-[var(--accent)] hover:bg-elevated transition-colors"
                >
                  <Play className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  postponeTaskToTomorrow(task.id);
                }}
                aria-label={`${t.actions.postpone} ${task.title}`}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-muted hover:text-primary hover:bg-elevated transition-colors"
              >
                <CalendarClock className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteTask(task.id);
                }}
                aria-label={`${t.actions.delete} ${task.title}`}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-muted hover:text-rose-600 hover:bg-elevated transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
});
