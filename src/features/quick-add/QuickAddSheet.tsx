import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Flag,
  Folder,
  Moon,
  Repeat,
  Send,
  Tag,
  Timer,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { formatRecurrenceLabel, getPriorityColor, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Priority, RecurrenceRule } from '../../types';
import { addDaysISO, formatDisplayDate, formatTimeDisplay, getTodayISO } from '../../utils/dates';
import { parseQuickAddInput } from '../../utils/nlpParser';

export function QuickAddSheet() {
  const open = useTaskStore((s) => s.quickAddOpen);
  const defaults = useTaskStore((s) => s.quickAddDefaults);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);
  const createTask = useTaskStore((s) => s.createTask);
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);
  const ensureProjectByName = useTaskStore((s) => s.ensureProjectByName);
  const ensureLabelByName = useTaskStore((s) => s.ensureLabelByName);

  const language = useSettingsStore((s) => s.language);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const [input, setInput] = useState('');
  const [dateOverride, setDateOverride] = useState<string | null | undefined>(undefined);
  const [timeOverride, setTimeOverride] = useState<string | null | undefined>(undefined);
  const [eveningOverride, setEveningOverride] = useState<boolean | undefined>(undefined);
  const [priorityOverride, setPriorityOverride] = useState<Priority | undefined>(undefined);
  const [projectOverride, setProjectOverride] = useState<string | null | undefined>(undefined);
  const [recurrenceOverride, setRecurrenceOverride] = useState<RecurrenceRule | null | undefined>(
    undefined
  );
  const [durationOverride, setDurationOverride] = useState<number | null | undefined>(undefined);
  const [removedLabels, setRemovedLabels] = useState<string[]>([]);
  const [extraLabelIds, setExtraLabelIds] = useState<string[]>([]);
  const [activeEditor, setActiveEditor] = useState<
    null | 'date' | 'time' | 'project' | 'recurrence' | 'labels' | 'duration'
  >(null);

  useEffect(() => {
    if (open) {
      setInput('');
      setDateOverride(defaults?.dueDate);
      setTimeOverride(defaults?.dueTime);
      setEveningOverride(defaults?.isEvening);
      setPriorityOverride(defaults?.priority);
      setProjectOverride(defaults?.projectId);
      setRecurrenceOverride(defaults?.recurrence);
      setDurationOverride(defaults?.estimatedMinutes);
      setRemovedLabels([]);
      setExtraLabelIds(defaults?.labelIds ?? []);
      setActiveEditor(null);
    }
  }, [open, defaults]);

  const parsed = useMemo(() => {
    if (!flags.quickAddNlp) {
      return {
        raw: input,
        title: input.trim(),
        dueDate: null,
        dueTime: null,
        isEvening: false,
        recurrence: null,
        projectName: null,
        labelNames: [],
        priority: 4 as Priority,
        estimatedMinutes: null,
      };
    }
    return parseQuickAddInput(input);
  }, [input, flags.quickAddNlp]);

  const effectiveDate = dateOverride !== undefined ? dateOverride : parsed.dueDate;
  const effectiveTime = timeOverride !== undefined ? timeOverride : parsed.dueTime;
  const effectiveEvening =
    eveningOverride !== undefined ? eveningOverride : parsed.isEvening;
  const effectivePriority =
    priorityOverride !== undefined ? priorityOverride : parsed.priority;
  const effectiveRecurrence =
    recurrenceOverride !== undefined ? recurrenceOverride : parsed.recurrence;
  const effectiveDuration =
    durationOverride !== undefined ? durationOverride : parsed.estimatedMinutes;

  const matchedProject = useMemo(() => {
    if (projectOverride !== undefined) {
      return projects.find((p) => p.id === projectOverride) ?? null;
    }
    if (parsed.projectName) {
      return (
        projects.find((p) => p.name.toLowerCase() === parsed.projectName!.toLowerCase()) ??
        null
      );
    }
    return null;
  }, [projectOverride, parsed.projectName, projects]);

  const effectiveProjectLabel =
    projectOverride === null
      ? t.quickAdd.noProject
      : matchedProject?.name || parsed.projectName || t.quickAdd.noProject;

  const activeParsedLabels = parsed.labelNames.filter((n) => !removedLabels.includes(n));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = parsed.title || input.trim();
    if (!title) return;

    let finalProjectId: string | null = null;
    if (projectOverride !== undefined) {
      finalProjectId = projectOverride;
    } else if (matchedProject) {
      finalProjectId = matchedProject.id;
    } else if (parsed.projectName) {
      const created = await ensureProjectByName(parsed.projectName);
      finalProjectId = created.id;
    }

    const labelIds = [...extraLabelIds];
    for (const lblName of activeParsedLabels) {
      const lbl = await ensureLabelByName(lblName);
      if (!labelIds.includes(lbl.id)) labelIds.push(lbl.id);
    }

    await createTask({
      title,
      dueDate: effectiveDate ?? null,
      dueTime: effectiveTime ?? null,
      isEvening: Boolean(effectiveEvening),
      priority: effectivePriority,
      projectId: finalProjectId,
      sectionId: defaults?.sectionId ?? null,
      labelIds,
      recurrence: flags.recurrence ? effectiveRecurrence ?? null : null,
      estimatedMinutes: flags.estimatedDuration ? effectiveDuration ?? null : null,
      status: defaults?.status ?? 'active',
    });

    setQuickAddOpen(false);
  };

  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);

  return (
    <BottomSheet open={open} onClose={() => setQuickAddOpen(false)} title={t.actions.quickAdd}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="quick-add-input" className="sr-only">
            {t.actions.quickAdd}
          </label>
          <input
            id="quick-add-input"
            type="text"
            autoFocus
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t.quickAdd.placeholder}
            className="w-full min-h-[48px] px-4 py-3 rounded-xl bg-elevated border border-subtle text-primary placeholder:text-muted text-base focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
          {flags.quickAddNlp && (
            <p className="mt-1.5 text-xs text-muted leading-relaxed">{t.quickAdd.hint}</p>
          )}
        </div>

        {/* Parsed preview title */}
        {parsed.title && parsed.title !== input.trim() && (
          <div className="px-3 py-2 rounded-xl bg-elevated/70 border border-subtle text-sm">
            <span className="text-muted text-xs">{t.quickAdd.parsedTitle}: </span>
            <span className="font-semibold text-primary">{parsed.title}</span>
          </div>
        )}

        {/* Live editable parsed chips */}
        <div className="flex flex-wrap gap-2">
          {/* Date Chip */}
          <button
            type="button"
            onClick={() => setActiveEditor(activeEditor === 'date' ? null : 'date')}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
              effectiveDate
                ? 'accent-soft-bg border-[var(--accent)]/30'
                : 'bg-elevated border-subtle text-secondary'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>
              {effectiveDate
                ? formatDisplayDate(effectiveDate, language, flags.hijriDates && useHijri)
                : t.quickAdd.noDate}
            </span>
          </button>

          {/* Time Chip */}
          <button
            type="button"
            onClick={() => setActiveEditor(activeEditor === 'time' ? null : 'time')}
            className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
              effectiveTime
                ? 'accent-soft-bg border-[var(--accent)]/30'
                : 'bg-elevated border-subtle text-secondary'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>{effectiveTime ? formatTimeDisplay(effectiveTime, language) : t.taskDetail.dueTime}</span>
          </button>

          {/* Evening toggle */}
          {flags.eveningSection && (
            <button
              type="button"
              onClick={() => setEveningOverride(!effectiveEvening)}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border transition-colors ${
                effectiveEvening
                  ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300 border-indigo-500/30'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>{t.quickAdd.evening}</span>
            </button>
          )}

          {/* Priority chip (cycles 1..4) */}
          <button
            type="button"
            onClick={() => {
              const next: Priority =
                effectivePriority === 4 ? 1 : ((effectivePriority + 1) as Priority);
              setPriorityOverride(next);
            }}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-primary transition-colors"
          >
            <Flag className="w-3.5 h-3.5" style={{ color: getPriorityColor(effectivePriority) }} />
            <span>{t.priorities[effectivePriority]}</span>
          </button>

          {/* Project chip */}
          <button
            type="button"
            onClick={() => setActiveEditor(activeEditor === 'project' ? null : 'project')}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-primary"
          >
            <Folder className="w-3.5 h-3.5" style={{ color: matchedProject?.color }} />
            <span>{effectiveProjectLabel}</span>
          </button>

          {/* Recurrence chip */}
          {flags.recurrence && (
            <button
              type="button"
              onClick={() =>
                setActiveEditor(activeEditor === 'recurrence' ? null : 'recurrence')
              }
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                effectiveRecurrence
                  ? 'accent-soft-bg border-[var(--accent)]/30'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>{formatRecurrenceLabel(effectiveRecurrence ?? null, language)}</span>
            </button>
          )}

          {/* Duration chip */}
          {flags.estimatedDuration && (
            <button
              type="button"
              onClick={() => setActiveEditor(activeEditor === 'duration' ? null : 'duration')}
              className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 border ${
                effectiveDuration
                  ? 'accent-soft-bg border-[var(--accent)]/30'
                  : 'bg-elevated border-subtle text-secondary'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              <span className="tabular-nums">
                {effectiveDuration ? `${effectiveDuration}m` : t.taskDetail.duration}
              </span>
            </button>
          )}

          {/* Label editor trigger + parsed label chips */}
          <button
            type="button"
            onClick={() => setActiveEditor(activeEditor === 'labels' ? null : 'labels')}
            className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 bg-elevated border border-subtle text-secondary"
          >
            <Tag className="w-3.5 h-3.5" />
            <span>{t.taskDetail.labels}</span>
          </button>

          {activeParsedLabels.map((lbl) => (
            <button
              key={lbl}
              type="button"
              onClick={() => setRemovedLabels([...removedLabels, lbl])}
              className="min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/20"
            >
              @{lbl} ×
            </button>
          ))}
        </div>

        {/* Inline Mini Editors for Chips */}
        {activeEditor === 'date' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setDateOverride(today);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
            >
              {language === 'ar' ? 'اليوم' : 'Today'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDateOverride(tomorrow);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
            >
              {language === 'ar' ? 'غداً' : 'Tomorrow'}
            </button>
            <button
              type="button"
              onClick={() => {
                setDateOverride(null);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium text-muted"
            >
              {t.quickAdd.noDate}
            </button>
            <input
              type="date"
              value={effectiveDate || ''}
              onChange={(e) => setDateOverride(e.target.value || null)}
              className="min-h-[40px] px-2.5 rounded-lg bg-surface border border-subtle text-xs"
            />
          </div>
        )}

        {activeEditor === 'time' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex items-center gap-2">
            <input
              type="time"
              value={effectiveTime || ''}
              onChange={(e) => setTimeOverride(e.target.value || null)}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-sm"
            />
            <button
              type="button"
              onClick={() => {
                setTimeOverride(null);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs text-muted"
            >
              {t.actions.cancel}
            </button>
          </div>
        )}

        {activeEditor === 'project' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setProjectOverride(null);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
            >
              {t.quickAdd.noProject}
            </button>
            {projects
              .filter((p) => !p.archived)
              .map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => {
                    setProjectOverride(proj.id);
                    setActiveEditor(null);
                  }}
                  className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium flex items-center gap-1.5"
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: proj.color }}
                  />
                  <span>{proj.name}</span>
                </button>
              ))}
          </div>
        )}

        {activeEditor === 'recurrence' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            {(
              [
                { label: t.recurrence.none, rule: null },
                { label: t.recurrence.daily, rule: { type: 'daily', interval: 1 } },
                { label: t.recurrence.weekly, rule: { type: 'weekly', interval: 1 } },
                { label: t.recurrence.monthly, rule: { type: 'monthly', interval: 1 } },
                {
                  label: t.recurrence.after_completion,
                  rule: { type: 'after_completion', interval: 3, customUnit: 'days' },
                },
              ] as Array<{ label: string; rule: RecurrenceRule | null }>
            ).map((opt) => (
              <button
                key={opt.label}
                type="button"
                onClick={() => {
                  setRecurrenceOverride(opt.rule);
                  setActiveEditor(null);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium"
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {activeEditor === 'duration' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            {[10, 15, 30, 45, 60, 90].map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => {
                  setDurationOverride(mins);
                  setActiveEditor(null);
                }}
                className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs font-medium tabular-nums"
              >
                {mins}m
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setDurationOverride(null);
                setActiveEditor(null);
              }}
              className="min-h-[40px] px-3 rounded-lg bg-surface border border-subtle text-xs text-muted"
            >
              ×
            </button>
          </div>
        )}

        {activeEditor === 'labels' && (
          <div className="p-3 rounded-xl bg-elevated border border-subtle flex flex-wrap gap-2">
            {labels.map((lbl) => {
              const selected = extraLabelIds.includes(lbl.id);
              return (
                <button
                  key={lbl.id}
                  type="button"
                  onClick={() =>
                    setExtraLabelIds(
                      selected
                        ? extraLabelIds.filter((x) => x !== lbl.id)
                        : [...extraLabelIds, lbl.id]
                    )
                  }
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-medium ${
                    selected
                      ? 'accent-soft-bg border-[var(--accent)]'
                      : 'bg-surface border-subtle text-secondary'
                  }`}
                >
                  @{lbl.name}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={() => setQuickAddOpen(false)}
            className="min-h-[44px] px-4 rounded-xl text-sm font-medium text-secondary hover:bg-elevated"
          >
            {t.actions.cancel}
          </button>
          <button
            type="submit"
            disabled={!(parsed.title || input.trim())}
            className="min-h-[44px] px-5 rounded-xl text-sm font-bold accent-bg flex items-center gap-2 disabled:opacity-40 transition-opacity"
          >
            <Send className="w-4 h-4" />
            <span>{t.actions.addTask}</span>
          </button>
        </div>
      </form>
    </BottomSheet>
  );
}
