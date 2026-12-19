import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Clock, Moon, X } from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import { addDaysISO, getEffectiveTodayISO } from '../../utils/dates';

export function SchedulePickerSheet() {
  const schedulePickerTaskId = useTaskStore((s) => s.schedulePickerTaskId);
  const setSchedulePickerTaskId = useTaskStore((s) => s.setSchedulePickerTaskId);
  const task = useTaskStore((s) =>
    s.tasks.find((tk) => tk.id === schedulePickerTaskId)
  );
  const updateTask = useTaskStore((s) => s.updateTask);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('');
  const [isEvening, setIsEvening] = useState(false);

  const lastOpenedIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (task && lastOpenedIdRef.current !== task.id) {
      setDueDate(task.dueDate ?? '');
      setDueTime(task.dueTime ?? '');
      setIsEvening(task.isEvening);
      lastOpenedIdRef.current = task.id;
    } else if (!task) {
      lastOpenedIdRef.current = null;
    }
  }, [task]);

  const todayISO = getEffectiveTodayISO(dayStartsAt);
  const tomorrowISO = addDaysISO(todayISO, 1);
  const nextWeekISO = addDaysISO(todayISO, 7);

  const applyAndClose = async (patch: {
    dueDate: string | null;
    dueTime?: string | null;
    isEvening?: boolean;
  }) => {
    if (!task) return;
    await updateTask(task.id, patch);
    setSchedulePickerTaskId(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await applyAndClose({
      dueDate: dueDate || null,
      dueTime: dueTime || null,
      isEvening,
    });
  };

  return (
    <BottomSheet
      open={Boolean(task)}
      onClose={() => setSchedulePickerTaskId(null)}
      title={t.customization.scheduleTitle}
    >
      {task && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm font-bold text-primary truncate">{task.title}</p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <button
              type="button"
              onClick={() =>
                applyAndClose({ dueDate: todayISO, dueTime: dueTime || null, isEvening: false })
              }
              className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary hover:border-[var(--accent)]"
            >
              {t.nav.today}
            </button>
            <button
              type="button"
              onClick={() =>
                applyAndClose({ dueDate: tomorrowISO, dueTime: dueTime || null, isEvening: false })
              }
              className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary hover:border-[var(--accent)]"
            >
              {t.actions.postpone}
            </button>
            <button
              type="button"
              onClick={() =>
                applyAndClose({ dueDate: nextWeekISO, dueTime: dueTime || null, isEvening: false })
              }
              className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary hover:border-[var(--accent)]"
            >
              {language === 'ar' ? 'الأسبوع القادم' : 'Next week'}
            </button>
            <button
              type="button"
              onClick={() =>
                applyAndClose({ dueDate: null, dueTime: null, isEvening: false })
              }
              className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-muted hover:text-rose-500 flex items-center justify-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.quickAdd.noDate}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                <span>{t.taskDetail.dueDate}</span>
              </span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-semibold text-muted flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                <span>{t.taskDetail.dueTime}</span>
              </span>
              <input
                type="time"
                value={dueTime}
                onChange={(e) => setDueTime(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary tabular-nums"
              />
            </label>
          </div>

          {flags.eveningSection && (
            <label className="flex items-center justify-between p-3 rounded-xl bg-elevated border border-subtle cursor-pointer min-h-[44px]">
              <span className="text-xs font-semibold text-primary flex items-center gap-2">
                <Moon className="w-4 h-4 text-indigo-500" />
                <span>{t.taskDetail.eveningToggle}</span>
              </span>
              <input
                type="checkbox"
                checked={isEvening}
                onChange={(e) => setIsEvening(e.target.checked)}
                className="w-4 h-4 accent-[var(--accent)]"
              />
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSchedulePickerTaskId(null)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated text-sm font-semibold text-secondary"
            >
              {t.actions.cancel}
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl accent-bg text-sm font-bold"
            >
              {t.actions.save}
            </button>
          </div>
        </form>
      )}
    </BottomSheet>
  );
}
