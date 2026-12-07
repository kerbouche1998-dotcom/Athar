import React, { useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import type { Task } from '../../types';
import { useTaskStore } from '../../store/useTaskStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { TaskRow } from './TaskRow';

interface VirtualizedTaskListProps {
  tasks: Task[];
  enableReorder?: boolean;
  emptyMessage?: string;
}

export function VirtualizedTaskList({
  tasks,
  enableReorder = false,
  emptyMessage,
}: VirtualizedTaskListProps) {
  const parentRef = useRef<HTMLDivElement>(null);
  const reorderTasks = useTaskStore((s) => s.reorderTasks);
  const density = useSettingsStore((s) => s.density);
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const estimatedRowHeight = density === 'compact' ? 62 : density === 'spacious' ? 88 : 74;

  // Use virtualization automatically when list grows large (>60 items) so small grouped sections stay natural flow
  const shouldVirtualize = tasks.length > 60;

  const virtualizer = useVirtualizer({
    count: tasks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => estimatedRowHeight,
    overscan: 8,
    enabled: shouldVirtualize,
  });

  if (tasks.length === 0) {
    if (!emptyMessage) return null;
    return (
      <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-subtle bg-surface/50">
        <p className="text-sm text-muted">{emptyMessage}</p>
      </div>
    );
  }

  const handleDropOn = async (targetId: string) => {
    if (!draggedId || draggedId === targetId) return;
    const ids = tasks.map((t) => t.id);
    const fromIdx = ids.indexOf(draggedId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, draggedId);
    setDraggedId(null);
    await reorderTasks(ids);
  };

  if (!shouldVirtualize) {
    return (
      <div className="space-y-2">
        {tasks.map((task) => (
          <div
            key={task.id}
            draggable={enableReorder}
            onDragStart={() => setDraggedId(task.id)}
            onDragOver={(e) => {
              if (enableReorder) e.preventDefault();
            }}
            onDrop={() => enableReorder && handleDropOn(task.id)}
          >
            <TaskRow task={task} showDragHandle={enableReorder} />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={parentRef}
      className="h-[70vh] overflow-y-auto pr-0.5"
      data-testid="virtualized-task-list"
    >
      <div
        style={{
          height: `${virtualizer.getTotalSize()}px`,
          width: '100%',
          position: 'relative',
        }}
      >
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const task = tasks[virtualRow.index];
          return (
            <div
              key={task.id}
              data-index={virtualRow.index}
              ref={virtualizer.measureElement}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                transform: `translateY(${virtualRow.start}px)`,
              }}
              className="pb-2"
            >
              <TaskRow task={task} showDragHandle={enableReorder} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
