import { RotateCcw, Sliders } from 'lucide-react';
import { getPriorityLabel, getT } from '../../i18n/translations';
import { notificationService } from '../../services/notificationService';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { Priority, SwipeActionType } from '../../types';

const SWIPE_OPTIONS: SwipeActionType[] = [
  'complete',
  'postpone',
  'schedule',
  'pin',
  'delete',
  'none',
];

export function GesturesDefaultsSection() {
  const projects = useTaskStore((s) => s.projects);

  const language = useSettingsStore((s) => s.language);
  const swipeActions = useSettingsStore((s) => s.swipeActions);
  const newTaskDefaults = useSettingsStore((s) => s.newTaskDefaults);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const setSwipeActions = useSettingsStore((s) => s.setSwipeActions);
  const setNewTaskDefaults = useSettingsStore((s) => s.setNewTaskDefaults);
  const setPriorityStyle = useSettingsStore((s) => s.setPriorityStyle);
  const resetPriorityStyles = useSettingsStore((s) => s.resetPriorityStyles);

  const t = getT(language);
  const activeProjects = projects.filter((p) => !p.archived);

  return (
    <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-5">
      <h2 className="text-base font-bold text-primary flex items-center gap-2">
        <Sliders className="w-4 h-4 accent-text" />
        <span>{t.customization.gesturesAndDefaults}</span>
      </h2>

      {/* Swipe Gestures */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <label className="block space-y-1">
          <span className="text-xs font-semibold text-muted">
            {t.customization.swipeRightAction}
          </span>
          <select
            value={swipeActions.right}
            onChange={(e) =>
              setSwipeActions({ right: e.target.value as SwipeActionType })
            }
            className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary"
          >
            {SWIPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {t.customization.swipeActions[opt]}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-semibold text-muted">
            {t.customization.swipeLeftAction}
          </span>
          <select
            value={swipeActions.left}
            onChange={(e) =>
              setSwipeActions({ left: e.target.value as SwipeActionType })
            }
            className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary"
          >
            {SWIPE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {t.customization.swipeActions[opt]}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* New Task Defaults */}
      <div className="pt-4 border-t border-subtle space-y-3">
        <h3 className="text-xs font-bold text-muted uppercase tracking-wide">
          {t.customization.defaultsTitle}
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.customization.defaultProject}
            </span>
            <select
              value={newTaskDefaults.projectId ?? ''}
              onChange={(e) =>
                setNewTaskDefaults({ projectId: e.target.value || null })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary"
            >
              <option value="">{t.nav.inbox}</option>
              {activeProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.customization.defaultPriority}
            </span>
            <select
              value={newTaskDefaults.priority}
              onChange={(e) =>
                setNewTaskDefaults({ priority: Number(e.target.value) as Priority })
              }
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary"
            >
              {([1, 2, 3, 4] as Priority[]).map((p) => (
                <option key={p} value={p}>
                  {getPriorityLabel(p, language, priorityStyles)}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.customization.defaultReminder}
            </span>
            <select
              value={
                newTaskDefaults.reminderOffsetMinutes === null
                  ? ''
                  : String(newTaskDefaults.reminderOffsetMinutes)
              }
              onChange={async (e) => {
                const val = e.target.value === '' ? null : Number(e.target.value);
                if (val !== null) {
                  await notificationService.requestPermission();
                }
                setNewTaskDefaults({
                  reminderOffsetMinutes: val,
                });
              }}
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary"
            >
              <option value="">{t.routines.noReminder}</option>
              <option value="0">{t.reminders.atTime}</option>
              <option value="10">{t.reminders.min10}</option>
              <option value="30">{t.reminders.min30}</option>
              <option value="60">{t.reminders.hour1}</option>
              <option value="1440">{t.reminders.day1}</option>
            </select>
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-muted">
              {t.customization.defaultDuration}
            </span>
            <input
              type="number"
              min={5}
              max={480}
              value={newTaskDefaults.estimatedMinutes ?? ''}
              onChange={(e) =>
                setNewTaskDefaults({
                  estimatedMinutes: e.target.value ? Math.max(5, Number(e.target.value)) : null,
                })
              }
              placeholder="--"
              className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary tabular-nums"
            />
          </label>
        </div>
      </div>

      {/* Priority Names & Colors */}
      <div className="pt-4 border-t border-subtle space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-xs font-bold text-muted uppercase tracking-wide">
            {t.customization.priorityCustomTitle}
          </h3>
          <button
            type="button"
            onClick={resetPriorityStyles}
            className="min-h-[34px] px-2.5 rounded-lg bg-elevated border border-subtle text-[11px] font-semibold text-secondary flex items-center gap-1"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{t.customization.resetPriorities}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {([1, 2, 3, 4] as Priority[]).map((p) => (
            <div
              key={p}
              className="flex items-center gap-2 p-2.5 rounded-xl bg-elevated border border-subtle"
            >
              <input
                type="color"
                value={priorityStyles[p].color}
                onChange={(e) => setPriorityStyle(p, { color: e.target.value })}
                aria-label={`Priority ${p} color`}
                className="w-8 h-8 rounded-lg border border-subtle bg-surface cursor-pointer p-0.5 shrink-0"
              />
              <span className="text-xs font-bold text-muted shrink-0">!{p}</span>
              <input
                type="text"
                value={priorityStyles[p].customLabel}
                onChange={(e) => setPriorityStyle(p, { customLabel: e.target.value })}
                placeholder={t.priorities[p]}
                aria-label={`Priority ${p} name`}
                className="flex-1 min-w-0 min-h-[38px] px-2.5 rounded-lg bg-surface border border-subtle text-xs text-primary"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
