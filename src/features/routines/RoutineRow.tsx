import { Check, Clock, Flame, Sparkles } from 'lucide-react';
import { getPriorityColor, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Routine } from '../../types';
import { formatTimeDisplay } from '../../utils/dates';
import {
  formatPrayerAnchorLabel,
  resolveRoutineEffectiveTime24,
} from '../../utils/prayerTimes';
import { computeRoutineStats, isRoutineDoneOnDate } from '../../utils/routines';

interface RoutineRowProps {
  routine: Routine;
  dateISO: string;
  effectiveTodayISO: string;
  completionSet: Set<string>;
  allowToggle?: boolean;
}

export function RoutineRow({
  routine,
  dateISO,
  effectiveTodayISO,
  completionSet,
  allowToggle = true,
}: RoutineRowProps) {
  const projects = useTaskStore((s) => s.projects);
  const toggleRoutineCompletion = useTaskStore((s) => s.toggleRoutineCompletion);
  const setActiveRoutineDetailId = useTaskStore((s) => s.setActiveRoutineDetailId);

  const language = useSettingsStore((s) => s.language);
  const density = useSettingsStore((s) => s.density);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const prayer = useSettingsStore((s) => s.prayer);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const isDone = isRoutineDoneOnDate(routine.id, dateISO, completionSet);
  const stats = computeRoutineStats(routine, completionSet, effectiveTodayISO);
  const resolvedTime24 = resolveRoutineEffectiveTime24(
    routine,
    dateISO,
    prayer,
    flags.prayerTimes
  );
  const timeDisplayLabel =
    flags.prayerTimes && routine.prayerAnchor
      ? resolvedTime24
        ? `${formatPrayerAnchorLabel(routine.prayerAnchor, language)} · ${formatTimeDisplay(resolvedTime24, language)}`
        : formatPrayerAnchorLabel(routine.prayerAnchor, language)
      : resolvedTime24
        ? formatTimeDisplay(resolvedTime24, language)
        : null;
  const project = routine.projectId
    ? projects.find((p) => p.id === routine.projectId)
    : null;

  const padClass =
    density === 'compact'
      ? 'py-2 px-3'
      : density === 'spacious'
        ? 'py-3.5 px-4'
        : 'py-2.5 px-3.5';

  const dayText =
    stats.totalDays !== null
      ? t.routines.dayOf
          .replace('{x}', String(stats.dayIndex))
          .replace('{y}', String(stats.totalDays))
      : t.routines.dayOngoing.replace('{x}', String(stats.dayIndex));

  const metaParts: string[] = [dayText];
  if (stats.currentStreak > 0) {
    metaParts.push(`${stats.currentStreak} ${t.routines.daysWord}`);
  }
  if (routine.timeOfDay) {
    metaParts.push(formatTimeDisplay(routine.timeOfDay, language));
  }
  if (project) {
    metaParts.push(`#${project.name}`);
  }

  return (
    <div
      className={`group flex items-center gap-2.5 rounded-2xl bg-surface border border-subtle transition-colors ${padClass} ${
        isDone ? 'opacity-75' : ''
      }`}
    >
      <button
        type="button"
        disabled={!allowToggle}
        onClick={() => toggleRoutineCompletion(routine.id, dateISO)}
        aria-label={isDone ? `${t.actions.reopen}: ${routine.title}` : `${t.actions.complete}: ${routine.title}`}
        className="min-w-[44px] min-h-[44px] -ms-1 flex items-center justify-center rounded-xl shrink-0 disabled:opacity-40"
      >
        <span
          className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-all ${
            isDone
              ? 'bg-emerald-600 border-emerald-600 text-white scale-100'
              : 'bg-transparent hover:scale-105'
          }`}
          style={
            !isDone
              ? { borderColor: getPriorityColor(routine.priority, priorityStyles) }
              : undefined
          }
        >
          {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
        </span>
      </button>

      <button
        type="button"
        onClick={() => setActiveRoutineDetailId(routine.id)}
        className="flex-1 min-w-0 text-start py-1"
      >
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 accent-text shrink-0" />
          <span
            className={`text-sm font-semibold truncate ${
              isDone ? 'line-through text-muted' : 'text-primary'
            }`}
          >
            {routine.title}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mt-1 text-xs text-muted tabular-nums">
          {stats.currentStreak > 0 && (
            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
              <Flame className="w-3 h-3" />
              {stats.currentStreak}
            </span>
          )}
          {timeDisplayLabel && stats.currentStreak > 0 && <span>·</span>}
          {timeDisplayLabel && (
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {timeDisplayLabel}
            </span>
          )}
          {(stats.currentStreak > 0 || Boolean(timeDisplayLabel)) && <span>·</span>}
          <span>{dayText}</span>
          {project && (
            <>
              <span>·</span>
              <span style={{ color: project.color }}>#{project.name}</span>
            </>
          )}
        </div>
      </button>
    </div>
  );
}
