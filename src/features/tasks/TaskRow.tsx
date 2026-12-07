import React, { useRef, useState } from 'react';
import { motion, type PanInfo } from 'framer-motion';
import {
  CalendarClock,
  Check,
  GripVertical,
  Moon,
  Repeat,
  Trash2,
} from 'lucide-react';
import { getPriorityColor, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Task } from '../../types';
import { formatDisplayDate, formatTimeDisplay, getTodayISO } from '../../utils/dates';
import { countSubtasks } from '../../utils/taskFilters';

interface TaskRowProps {
  task: Task;
  showDragHandle?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

export const TaskRow = React.memo(function TaskRow({
  task,
  showDragHandle = false,
}: TaskRowProps) {
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);
  const postponeTaskToTomorrow = useTaskStore((s) => s.postponeTaskToTomorrow);
  const deleteTask = useTaskStore((s) => s.deleteTask);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);
  const selectedTaskIds = useTaskStore((s) => s.selectedTaskIds);
  const toggleSelectTask = useTaskStore((s) => s.toggleSelectTask);
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);

  const language = useSettingsStore((s) => s.language);
  const density = useSettingsStore((s) => s.density);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const isSelected = selectedTaskIds.includes(task.id);
  const selectionMode = selectedTaskIds.length > 0;
  const isCompleted = task.status === 'completed';

  const longPressTimer = useRef<number | null>(null);
  const longPressed = useRef(false);
  const [dragX, setDragX] = useState(0);

  const project = task.projectId ? projects.find((p) => p.id === task.projectId) : null;
  const taskLabels = task.labelIds
    .map((id) => labels.find((l) => l.id === id))
    .filter(Boolean);
  const subCounts = countSubtasks(task.subtasks);
  const todayISO = getTodayISO();
  const isOverdue = Boolean(task.dueDate && task.dueDate < todayISO && !isCompleted);

  const paddingClass =
    density === 'compact' ? 'py-2 px-3' : density === 'spacious' ? 'py-4 px-4' : 'py-3 px-3.5';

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

  const handleDragEnd = async (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    setDragX(0);
    if (!flags.swipeActions) return;
    if (info.offset.x > 95) {
      await toggleTaskCompletion(task.id);
    } else if (info.offset.x < -140) {
      await deleteTask(task.id);
    } else if (info.offset.x < -75) {
      await postponeTaskToTomorrow(task.id);
    }
  };

  const metaParts: string[] = [];
  if (task.dueDate) {
    metaParts.push(formatDisplayDate(task.dueDate, language, flags.hijriDates && useHijri, todayISO));
  }
  if (task.dueTime) {
    metaParts.push(formatTimeDisplay(task.dueTime, language));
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
          <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400">
            <Check className="w-4 h-4" />
            {t.actions.complete}
          </span>
          <span className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400">
            {dragX < -130 ? (
              <>
                <Trash2 className="w-4 h-4 text-rose-500" />
                <span className="text-rose-500">{t.actions.delete}</span>
              </>
            ) : (
              <>
                <CalendarClock className="w-4 h-4" />
                <span>{t.actions.postpone}</span>
              </>
            )}
          </span>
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
                  ? { borderColor: getPriorityColor(task.priority) }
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
          </button>

          {/* Quick desktop/tablet actions (hidden in selection mode) */}
          {!selectionMode && !isCompleted && (
            <div className="hidden sm:flex items-center gap-0.5 shrink-0">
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
