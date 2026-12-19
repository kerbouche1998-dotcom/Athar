import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  Clock,
  GripHorizontal,
  Sparkles,
  Timer,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getT } from '../../i18n/translations';
import { hapticsService } from '../../services/hapticsService';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Task } from '../../types';
import { formatTimeDisplay, pad2 } from '../../utils/dates';
import {
  buildDayTimelineBlocks,
  getTaskEstimatedMinutes,
  minutesToTime24,
  snapTo15Minutes,
  time24ToMinutes,
  type TimelineBlock,
} from '../../utils/planning';
import {
  computeDailyPrayerTimes,
  getPrayerLabel,
  PRAYER_ORDER,
} from '../../utils/prayerTimes';

const HOUR_HEIGHT_PX = 64; // 16px per 15-minute slot

interface TimeBlockingDayViewProps {
  dateISO: string;
  todayISO: string;
  completionSet: Set<string>;
}

export function TimeBlockingDayView({
  dateISO,
  todayISO,
  completionSet,
}: TimeBlockingDayViewProps) {
  const tasks = useTaskStore((s) => s.tasks);
  const routines = useTaskStore((s) => s.routines);
  const focusSessions = useTaskStore((s) => s.focusSessions);
  const projects = useTaskStore((s) => s.projects);
  const updateTask = useTaskStore((s) => s.updateTask);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);
  const setActiveRoutineDetailId = useTaskStore((s) => s.setActiveRoutineDetailId);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const planning = useSettingsStore((s) => s.planning);
  const accentColor = useSettingsStore((s) => s.accentColor);
  const prayer = useSettingsStore((s) => s.prayer);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const dayStartHour = planning.dayStartHour;
  const dayEndHour = planning.dayEndHour;
  const totalHours = Math.max(1, dayEndHour - dayStartHour);
  const timelineHeight = totalHours * HOUR_HEIGHT_PX;
  const minMinute = dayStartHour * 60;
  const maxMinute = dayEndHour * 60;

  const projectColorsById = useMemo(
    () => Object.fromEntries(projects.map((p) => [p.id, p.color])),
    [projects]
  );

  const dailyPrayers = useMemo(
    () => (flags.prayerTimes ? computeDailyPrayerTimes(dateISO, prayer) : null),
    [flags.prayerTimes, dateISO, prayer]
  );

  const prayerMarkers = useMemo(() => {
    if (!dailyPrayers) return [];
    return PRAYER_ORDER.filter((p) => p !== 'sunrise')
      .map((p) => ({
        prayer: p,
        minute: dailyPrayers.minutes[p],
        time24: dailyPrayers.times24[p],
        label: getPrayerLabel(p, language),
      }))
      .filter((m) => m.minute >= minMinute && m.minute <= maxMinute);
  }, [dailyPrayers, language, minMinute, maxMinute]);

  const { blocks, unscheduledTasks } = useMemo(
    () =>
      buildDayTimelineBlocks({
        dateISO,
        tasks,
        routines,
        routineCompletionSet: completionSet,
        focusSessions,
        projectColorsById,
        dayStartsAt,
        dayStartHour,
        dayEndHour,
        defaultColor: accentColor,
        prayerSettings: prayer,
        prayerFeatureEnabled: flags.prayerTimes,
      }),
    [
      dateISO,
      tasks,
      routines,
      completionSet,
      focusSessions,
      projectColorsById,
      dayStartsAt,
      dayStartHour,
      dayEndHour,
      accentColor,
      prayer,
      flags.prayerTimes,
    ]
  );

  // Current time indicator
  const [nowMinutes, setNowMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      const d = new Date();
      setNowMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60000);
    return () => window.clearInterval(id);
  }, []);

  const showNowLine =
    dateISO === todayISO && nowMinutes >= minMinute && nowMinutes <= maxMinute;
  const nowTopPx = ((nowMinutes - minMinute) / 60) * HOUR_HEIGHT_PX;

  // Non-drag Schedule / Edit Time & Duration BottomSheet
  const [pickerTask, setPickerTask] = useState<Task | null>(null);
  const [pickerTime, setPickerTime] = useState('09:00');
  const [pickerDuration, setPickerDuration] = useState(30);

  const openSchedulePicker = (task: Task) => {
    setPickerTask(task);
    setPickerTime(task.dueTime ?? `${pad2(Math.max(dayStartHour, 9))}:00`);
    setPickerDuration(getTaskEstimatedMinutes(task));
  };

  const handleSavePicker = async () => {
    if (!pickerTask) return;
    const snapped = snapTo15Minutes(time24ToMinutes(pickerTime));
    const clamped = Math.max(minMinute, Math.min(maxMinute - 15, snapped));
    await updateTask(pickerTask.id, {
      dueDate: dateISO,
      dueTime: minutesToTime24(clamped),
      estimatedMinutes: Math.max(15, snapTo15Minutes(pickerDuration)),
    });
    setPickerTask(null);
  };

  const handleClearTime = async () => {
    if (!pickerTask) return;
    await updateTask(pickerTask.id, { dueTime: null });
    setPickerTask(null);
  };

  // Drag & Drop onto timeline
  const timelineRef = useRef<HTMLDivElement>(null);
  const lastDropSnapRef = useRef<number | null>(null);
  const lastResizeSnapRef = useRef<number | null>(null);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dropPreviewMinute, setDropPreviewMinute] = useState<number | null>(null);

  const getMinuteFromClientY = (clientY: number): number => {
    const rect = timelineRef.current?.getBoundingClientRect();
    if (!rect) return minMinute;
    const relY = Math.max(0, Math.min(timelineHeight - 16, clientY - rect.top));
    const rawMin = minMinute + (relY / HOUR_HEIGHT_PX) * 60;
    const snapped = snapTo15Minutes(rawMin);
    return Math.max(minMinute, Math.min(maxMinute - 15, snapped));
  };

  const handleTimelineDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const droppedId = e.dataTransfer.getData('text/plain') || dragTaskId;
    setDragTaskId(null);
    setDropPreviewMinute(null);
    lastDropSnapRef.current = null;
    if (!droppedId) return;
    const targetMin = getMinuteFromClientY(e.clientY);
    hapticsService.selection();
    await updateTask(droppedId, {
      dueDate: dateISO,
      dueTime: minutesToTime24(targetMin),
    });
  };

  // Edge Resize via Pointer Events (15-min snap)
  const [resizingState, setResizingState] = useState<{
    taskId: string;
    startY: number;
    initialDuration: number;
    currentDuration: number;
  } | null>(null);

  useEffect(() => {
    if (!resizingState) return;
    const onMove = (e: PointerEvent) => {
      const deltaY = e.clientY - resizingState.startY;
      const deltaMin = (deltaY / HOUR_HEIGHT_PX) * 60;
      const snapped = Math.max(
        15,
        Math.min(360, snapTo15Minutes(resizingState.initialDuration + deltaMin))
      );
      if (lastResizeSnapRef.current !== snapped) {
        lastResizeSnapRef.current = snapped;
        hapticsService.selection();
      }
      setResizingState((prev) => (prev ? { ...prev, currentDuration: snapped } : null));
    };
    const onUp = async () => {
      const finalDur = resizingState.currentDuration;
      const taskId = resizingState.taskId;
      lastResizeSnapRef.current = null;
      setResizingState(null);
      await updateTask(taskId, { estimatedMinutes: finalDur });
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp, { once: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [resizingState, updateTask]);

  const hoursList = useMemo(
    () => Array.from({ length: totalHours }, (_, i) => dayStartHour + i),
    [totalHours, dayStartHour]
  );

  // Assign lane columns for overlapping blocks so they sit side-by-side cleanly
  const layoutBlocks = useMemo(() => {
    const items = blocks.map((b) => ({
      block: b,
      lane: 0,
      laneCount: 1,
    }));
    for (let i = 0; i < items.length; i++) {
      const a = items[i].block;
      const aEnd = a.startMinutes + a.durationMinutes;
      const colliding = items.filter((other, j) => {
        if (i === j) return true;
        const b = other.block;
        const bEnd = b.startMinutes + b.durationMinutes;
        return a.startMinutes < bEnd && b.startMinutes < aEnd;
      });
      if (colliding.length > 1) {
        colliding.forEach((entry, idx) => {
          entry.laneCount = Math.max(entry.laneCount, colliding.length);
          entry.lane = idx;
        });
      }
    }
    return items;
  }, [blocks]);

  const timeOptions = useMemo(() => {
    const opts: string[] = [];
    for (let m = minMinute; m <= maxMinute - 15; m += 15) {
      opts.push(minutesToTime24(m));
    }
    return opts;
  }, [minMinute, maxMinute]);

  return (
    <div className="space-y-4">
      {/* Unscheduled Today Tray */}
      <section className="p-3.5 rounded-2xl bg-surface border border-subtle space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-primary flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 accent-text" />
            <span>{t.planning.unscheduledTray}</span>
            <span className="text-muted tabular-nums">({unscheduledTasks.length})</span>
          </h3>
          <span className="text-[11px] text-muted hidden sm:inline">{t.planning.dragHint}</span>
        </div>

        {unscheduledTasks.length === 0 ? (
          <p className="text-xs text-muted py-1">{t.planning.unscheduledEmpty}</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {unscheduledTasks.map((task) => {
              const color = (task.projectId && projectColorsById[task.projectId]) || accentColor;
              return (
                <div
                  key={task.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', task.id);
                    setDragTaskId(task.id);
                  }}
                  onDragEnd={() => {
                    setDragTaskId(null);
                    setDropPreviewMinute(null);
                    lastDropSnapRef.current = null;
                  }}
                  className="px-3 py-2 rounded-xl bg-elevated border border-subtle flex items-center gap-2 max-w-full cursor-grab active:cursor-grabbing"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: color }}
                  />
                  <button
                    type="button"
                    onClick={() => setActiveTaskDetailId(task.id)}
                    className="text-xs font-semibold text-primary truncate max-w-[160px] text-start"
                  >
                    {task.title}
                  </button>
                  <span className="text-[11px] text-muted tabular-nums shrink-0">
                    {getTaskEstimatedMinutes(task)}
                    {t.focus.minutesShort}
                  </span>
                  <button
                    type="button"
                    onClick={() => openSchedulePicker(task)}
                    aria-label={`${t.planning.scheduleBtn} ${task.title}`}
                    className="min-h-[32px] px-2.5 rounded-lg accent-soft-bg text-[11px] font-bold shrink-0"
                  >
                    {t.planning.scheduleBtn}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Day Timeline Grid */}
      <section className="p-3 sm:p-4 rounded-2xl bg-surface border border-subtle">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-bold text-muted flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 accent-text" />
            <span>{t.planning.timelineHours}</span>
          </h3>
          <span className="text-[11px] text-muted tabular-nums">
            {pad2(dayStartHour)}:00 – {pad2(dayEndHour)}:00
          </span>
        </div>

        <div className="relative flex select-none">
          {/* Hours Column */}
          <div className="w-14 shrink-0 border-e border-subtle">
            {hoursList.map((hr) => (
              <div
                key={hr}
                style={{ height: HOUR_HEIGHT_PX }}
                className="pe-2 flex items-start justify-end"
              >
                <span className="text-[11px] text-muted tabular-nums -mt-1.5">
                  {formatTimeDisplay(`${pad2(hr)}:00`, language)}
                </span>
              </div>
            ))}
          </div>

          {/* Interactive Timeline Canvas */}
          <div
            ref={timelineRef}
            onDragOver={(e) => {
              e.preventDefault();
              const nextSnap = getMinuteFromClientY(e.clientY);
              if (lastDropSnapRef.current !== nextSnap) {
                lastDropSnapRef.current = nextSnap;
                hapticsService.selection();
              }
              setDropPreviewMinute(nextSnap);
            }}
            onDragLeave={() => {
              setDropPreviewMinute(null);
              lastDropSnapRef.current = null;
            }}
            onDrop={handleTimelineDrop}
            style={{ height: timelineHeight }}
            className="relative flex-1 min-w-0"
          >
            {/* Hour Lines */}
            {hoursList.map((hr, idx) => (
              <div
                key={hr}
                style={{ top: idx * HOUR_HEIGHT_PX, height: HOUR_HEIGHT_PX }}
                className="absolute inset-x-0 border-t border-subtle/80"
              >
                <div className="h-1/2 border-b border-dashed border-subtle/40" />
              </div>
            ))}

            {/* Drop Preview Guide */}
            {dropPreviewMinute !== null && (
              <div
                style={{
                  top: ((dropPreviewMinute - minMinute) / 60) * HOUR_HEIGHT_PX,
                  height: 32,
                }}
                className="absolute inset-x-1 rounded-xl border-2 border-dashed border-[var(--accent)] bg-[var(--accent-soft)] z-20 pointer-events-none flex items-center px-2"
              >
                <span className="text-[11px] font-bold accent-text tabular-nums">
                  {formatTimeDisplay(minutesToTime24(dropPreviewMinute), language)}
                </span>
              </div>
            )}

            {/* Prayer Time Markers */}
            {prayerMarkers.map((pm) => {
              const topPx = ((pm.minute - minMinute) / 60) * HOUR_HEIGHT_PX;
              return (
                <div
                  key={pm.prayer}
                  style={{ top: topPx }}
                  className="absolute inset-x-0 z-[5] pointer-events-none flex items-center"
                >
                  <div className="flex-1 border-t border-dotted border-emerald-500/50" />
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-[10px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums shrink-0">
                    {pm.label} · {formatTimeDisplay(pm.time24, language)}
                  </span>
                </div>
              );
            })}

            {/* Current Time Line */}
            {showNowLine && (
              <div
                style={{ top: nowTopPx }}
                className="absolute inset-x-0 z-20 pointer-events-none flex items-center"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 -ms-1.5 shrink-0" />
                <div className="flex-1 h-0.5 bg-rose-500" />
              </div>
            )}

            {/* Scheduled Blocks */}
            {layoutBlocks.map(({ block, lane, laneCount }) => {
              const effectiveDuration =
                resizingState && block.taskId === resizingState.taskId
                  ? resizingState.currentDuration
                  : block.durationMinutes;
              const topPx = ((block.startMinutes - minMinute) / 60) * HOUR_HEIGHT_PX;
              const heightPx = Math.max(28, (effectiveDuration / 60) * HOUR_HEIGHT_PX);
              const widthPct = 100 / laneCount;
              const startPct = lane * widthPct;
              const taskObj = block.taskId ? tasks.find((tk) => tk.id === block.taskId) : null;

              const handleBlockTap = () => {
                if (block.kind === 'routine' && block.routineId) {
                  setActiveRoutineDetailId(block.routineId);
                } else if (block.taskId) {
                  setActiveTaskDetailId(block.taskId);
                }
              };

              return (
                <div
                  key={block.id}
                  draggable={block.kind === 'task' && Boolean(block.taskId)}
                  onDragStart={(e) => {
                    if (!block.taskId) return;
                    e.dataTransfer.setData('text/plain', block.taskId);
                    setDragTaskId(block.taskId);
                  }}
                  onDragEnd={() => {
                    setDragTaskId(null);
                    setDropPreviewMinute(null);
                    lastDropSnapRef.current = null;
                  }}
                  style={{
                    top: topPx + 1,
                    height: heightPx - 2,
                    insetInlineStart: `calc(${startPct}% + 4px)`,
                    width: `calc(${widthPct}% - 8px)`,
                    borderInlineStartWidth: 4,
                    borderInlineStartColor: block.color,
                    backgroundColor:
                      block.kind === 'focus'
                        ? 'color-mix(in srgb, #10b981 12%, var(--bg-surface))'
                        : 'var(--bg-elevated)',
                  }}
                  className={`absolute z-10 rounded-xl border px-2.5 flex flex-col overflow-hidden shadow-sm transition-shadow ${
                    heightPx < 42 ? 'py-0.5 justify-center' : 'py-1.5 justify-between'
                  } ${
                    block.hasOverlap
                      ? 'border-amber-500 ring-1 ring-amber-500/40'
                      : 'border-subtle'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={handleBlockTap}
                      className="min-w-0 flex-1 text-start flex items-center gap-1.5"
                    >
                      {block.kind === 'routine' && (
                        <Sparkles className="w-3.5 h-3.5 text-violet-500 shrink-0" />
                      )}
                      {block.kind === 'focus' && (
                        <Timer className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                      <span
                        className={`text-xs font-bold truncate ${
                          block.kind === 'routine' && block.completed
                            ? 'line-through text-muted'
                            : 'text-primary'
                        }`}
                      >
                        {block.title}
                      </span>
                    </button>

                    <div className="flex items-center gap-1 shrink-0">
                      {block.hasOverlap && (
                        <span
                          title={t.planning.overlapWarning}
                          aria-label={t.planning.overlapWarning}
                          className="text-amber-500"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                        </span>
                      )}
                      {block.kind === 'task' && taskObj && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openSchedulePicker(taskObj);
                          }}
                          aria-label={`${t.planning.scheduleBtn} ${taskObj.title}`}
                          className="p-1 rounded-md text-muted hover:text-primary hover:bg-surface"
                        >
                          <Clock className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {heightPx >= 42 && (
                    <div className="flex items-center justify-between text-[10px] text-muted tabular-nums">
                      <span>
                        {formatTimeDisplay(minutesToTime24(block.startMinutes), language)} ·{' '}
                        {effectiveDuration}
                        {t.focus.minutesShort}
                      </span>
                      {block.kind === 'task' && block.taskId && (
                        <button
                          type="button"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            lastResizeSnapRef.current = block.durationMinutes;
                            setResizingState({
                              taskId: block.taskId!,
                              startY: e.clientY,
                              initialDuration: block.durationMinutes,
                              currentDuration: block.durationMinutes,
                            });
                          }}
                          aria-label={`Resize ${block.title}`}
                          className="cursor-ns-resize p-0.5 text-muted hover:text-primary touch-none"
                        >
                          <GripHorizontal className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Non-drag Schedule Picker BottomSheet */}
      <BottomSheet
        open={Boolean(pickerTask)}
        onClose={() => setPickerTask(null)}
        title={pickerTask?.title || t.planning.scheduleBtn}
      >
        {pickerTask && (
          <div className="space-y-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-muted">
                {t.planning.startTimeLabel}
              </span>
              <select
                value={pickerTime}
                onChange={(e) => setPickerTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              >
                {timeOptions.map((tm) => (
                  <option key={tm} value={tm}>
                    {formatTimeDisplay(tm, language)} ({tm})
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted block">
                {t.planning.durationMinutesLabel}
              </span>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[15, 30, 45, 60, 90, 120].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setPickerDuration(mins)}
                    className={`min-h-[40px] rounded-xl text-xs font-bold border tabular-nums ${
                      pickerDuration === mins
                        ? 'accent-soft-bg border-[var(--accent)]'
                        : 'bg-elevated border-subtle text-secondary'
                    }`}
                  >
                    {mins} {t.focus.minutesShort}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-subtle">
              {pickerTask.dueTime ? (
                <button
                  type="button"
                  onClick={handleClearTime}
                  className="min-h-[44px] px-4 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs font-bold"
                >
                  {t.planning.clearTimeLabel}
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPickerTask(null)}
                  className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-sm font-semibold text-primary"
                >
                  {t.actions.cancel}
                </button>
                <button
                  type="button"
                  onClick={handleSavePicker}
                  className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
                >
                  {t.actions.save}
                </button>
              </div>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
