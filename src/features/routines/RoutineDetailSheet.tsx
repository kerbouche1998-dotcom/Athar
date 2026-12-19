import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Flame,
  Info,
  Sparkles,
  Trash2,
  Trophy,
} from 'lucide-react';
import { BottomSheet } from '../../components/ui/BottomSheet';
import { getPriorityColor, getPriorityLabel, getT } from '../../i18n/translations';
import { notificationService } from '../../services/notificationService';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type {
  PrayerAnchor,
  Priority,
  RoutineDurationType,
  RoutineRepeatType,
} from '../../types';
import {
  addDaysISO,
  formatMonthTitle,
  getEffectiveTodayISO,
  getMonthGridISO,
  parseDateISO,
} from '../../utils/dates';
import {
  buildCompletionSet,
  computeRoutineStats,
  getRoutineDayStatus,
} from '../../utils/routines';
import { PrayerAnchorPicker } from '../prayers/PrayerAnchorPicker';

export function RoutineDetailSheet() {
  const activeRoutineId = useTaskStore((s) => s.activeRoutineDetailId);
  const setActiveRoutineDetailId = useTaskStore((s) => s.setActiveRoutineDetailId);
  const routine = useTaskStore((s) => s.routines.find((r) => r.id === activeRoutineId));
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const projects = useTaskStore((s) => s.projects);
  const toggleRoutineCompletion = useTaskStore((s) => s.toggleRoutineCompletion);
  const updateRoutineFromToday = useTaskStore((s) => s.updateRoutineFromToday);
  const extendRoutine = useTaskStore((s) => s.extendRoutine);
  const archiveRoutine = useTaskStore((s) => s.archiveRoutine);
  const deleteRoutine = useTaskStore((s) => s.deleteRoutine);

  const language = useSettingsStore((s) => s.language);
  const weekStartDay = useSettingsStore((s) => s.weekStartDay);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const effectiveToday = getEffectiveTodayISO(dayStartsAt);

  const [viewYear, setViewYear] = useState(() => parseDateISO(effectiveToday).getFullYear());
  const [viewMonth0, setViewMonth0] = useState(() => parseDateISO(effectiveToday).getMonth());

  // Edit-from-today state
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editRepeat, setEditRepeat] = useState<RoutineRepeatType>('daily');
  const [editWeekdays, setEditWeekdays] = useState<number[]>([]);
  const [editInterval, setEditInterval] = useState(1);
  const [editDurationType, setEditDurationType] = useState<RoutineDurationType>('days');
  const [editDurationDays, setEditDurationDays] = useState(30);
  const [editEndDate, setEditEndDate] = useState('');
  const [editTimeOfDay, setEditTimeOfDay] = useState('');
  const [editPrayerAnchor, setEditPrayerAnchor] = useState<PrayerAnchor | null>(null);
  const [editReminder, setEditReminder] = useState<number | null>(null);
  const [editProjectId, setEditProjectId] = useState<string | null>(null);
  const [editPriority, setEditPriority] = useState<Priority>(4);

  useEffect(() => {
    if (routine) {
      const todayObj = parseDateISO(effectiveToday);
      setViewYear(todayObj.getFullYear());
      setViewMonth0(todayObj.getMonth());
      setEditing(false);
      setEditTitle(routine.title);
      setEditNotes(routine.notes);
      setEditRepeat(routine.repeatType);
      setEditWeekdays(routine.weekdays);
      setEditInterval(routine.intervalDays);
      setEditDurationType(routine.durationType);
      setEditDurationDays(routine.durationDays ?? 30);
      setEditEndDate(routine.endDate ?? '');
      setEditTimeOfDay(routine.timeOfDay ?? '');
      setEditPrayerAnchor(routine.prayerAnchor ?? null);
      setEditReminder(routine.reminderOffsetMinutes);
      setEditProjectId(routine.projectId);
      setEditPriority(routine.priority);
    }
  }, [routine?.id, effectiveToday]);

  const completionSet = useMemo(
    () => buildCompletionSet(routineCompletions),
    [routineCompletions]
  );

  const orderedWeekdays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => t.weekdaysShort[(weekStartDay + i) % 7]);
  }, [weekStartDay, t.weekdaysShort]);

  const monthGrid = useMemo(
    () => getMonthGridISO(viewYear, viewMonth0, weekStartDay),
    [viewYear, viewMonth0, weekStartDay]
  );

  if (!routine) {
    return (
      <BottomSheet open={false} onClose={() => setActiveRoutineDetailId(null)}>
        <div />
      </BottomSheet>
    );
  }

  const stats = computeRoutineStats(routine, completionSet, effectiveToday);
  const showHijri = flags.hijriDates && useHijri;
  const progressPct =
    stats.totalDays && stats.totalDays > 0
      ? Math.min(100, Math.round((stats.dayIndex / stats.totalDays) * 100))
      : stats.completionRate;

  const dayHeader =
    stats.totalDays !== null
      ? t.routines.dayOf
          .replace('{x}', String(stats.dayIndex))
          .replace('{y}', String(stats.totalDays))
      : t.routines.dayOngoing.replace('{x}', String(stats.dayIndex));

  const shiftMonth = (dir: -1 | 1) => {
    const dt = new Date(viewYear, viewMonth0 + dir, 1);
    setViewYear(dt.getFullYear());
    setViewMonth0(dt.getMonth());
  };

  const handleSaveEditFromToday = async () => {
    if (!editTitle.trim()) return;
    await updateRoutineFromToday(routine.id, {
      title: editTitle.trim(),
      notes: editNotes,
      repeatType: editRepeat,
      weekdays:
        editRepeat === 'weekdays'
          ? editWeekdays.length > 0
            ? editWeekdays
            : [parseDateISO(effectiveToday).getDay()]
          : [],
      intervalDays: Math.max(1, editInterval),
      durationType: editDurationType,
      durationDays: editDurationType === 'days' ? Math.max(1, editDurationDays) : null,
      endDate:
        editDurationType === 'until'
          ? editEndDate || addDaysISO(routine.startDate, 29)
          : undefined,
      timeOfDay: editPrayerAnchor ? null : editTimeOfDay || null,
      prayerAnchor: editPrayerAnchor,
      reminderOffsetMinutes: editReminder,
      projectId: editProjectId,
      priority: editPriority,
    });
    setEditing(false);
  };

  return (
    <BottomSheet
      open={Boolean(routine)}
      onClose={() => setActiveRoutineDetailId(null)}
      title={routine.title}
      maxWidthClass="md:max-w-2xl"
    >
      <div className="space-y-5 pb-4">
        {/* Progress Header Card */}
        <div className="p-4 rounded-2xl bg-elevated border border-subtle space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 accent-text shrink-0" />
              <span className="text-sm font-bold text-primary truncate">{dayHeader}</span>
              {routine.archived && (
                <span className="px-2 py-0.5 rounded-md bg-slate-500/15 text-xs font-semibold text-muted">
                  {t.routines.archivedBadge}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setEditing(!editing)}
              className="min-h-[38px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary flex items-center gap-1.5"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{editing ? t.actions.cancel : t.routines.editRoutine}</span>
            </button>
          </div>

          <div className="w-full h-2.5 rounded-full bg-surface overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progressPct}%`,
                backgroundColor: stats.isEnded ? '#059669' : 'var(--accent)',
              }}
            />
          </div>

          {routine.notes && !editing && (
            <p className="text-xs text-secondary leading-relaxed">{routine.notes}</p>
          )}
        </div>

        {/* Ended Routine Summary & Extend / Archive Actions */}
        {stats.isEnded && !routine.archived && (
          <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
            <div className="flex items-start gap-2.5">
              <Trophy className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-primary">{t.routines.endedTitle}</h3>
                <p className="text-xs text-secondary mt-0.5">
                  {t.routines.endedBody
                    .replace('{done}', String(stats.doneCount))
                    .replace('{total}', String(stats.scheduledCount))
                    .replace('{rate}', String(stats.completionRate))}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => extendRoutine(routine.id, 7)}
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary"
              >
                {t.routines.extend7}
              </button>
              <button
                type="button"
                onClick={() => extendRoutine(routine.id, 14)}
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary"
              >
                {t.routines.extend14}
              </button>
              <button
                type="button"
                onClick={() => extendRoutine(routine.id, 30)}
                className="min-h-[40px] px-3 rounded-xl accent-bg text-xs font-bold"
              >
                {t.routines.extend30}
              </button>
              <button
                type="button"
                onClick={() => extendRoutine(routine.id, 'forever')}
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary"
              >
                {t.routines.extendForever}
              </button>
              <button
                type="button"
                onClick={() => archiveRoutine(routine.id, true)}
                className="min-h-[40px] px-3 rounded-xl bg-slate-500/15 text-xs font-semibold text-secondary flex items-center gap-1.5"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>{t.routines.archiveRoutine}</span>
              </button>
            </div>
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-3 gap-2.5">
          <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
            <div className="flex items-center justify-center gap-1 text-amber-600 dark:text-amber-400">
              <Flame className="w-4 h-4" />
              <span className="text-lg font-bold tabular-nums">{stats.currentStreak}</span>
            </div>
            <span className="text-[11px] text-muted block mt-0.5">{t.routines.currentStreak}</span>
          </div>

          <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
            <div className="flex items-center justify-center gap-1 text-emerald-600 dark:text-emerald-400">
              <Trophy className="w-4 h-4" />
              <span className="text-lg font-bold tabular-nums">{stats.bestStreak}</span>
            </div>
            <span className="text-[11px] text-muted block mt-0.5">{t.routines.bestStreak}</span>
          </div>

          <div className="p-3 rounded-2xl bg-elevated border border-subtle text-center">
            <span className="text-lg font-bold tabular-nums accent-text">
              {stats.completionRate}%
            </span>
            <span className="text-[11px] text-muted block mt-0.5">{t.routines.completionRate}</span>
          </div>
        </div>

        {/* History-Preserving Edit Form */}
        {editing && (
          <div className="p-4 rounded-2xl bg-elevated border border-subtle space-y-3.5">
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-2 text-amber-800 dark:text-amber-300">
              <Info className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="text-xs font-medium leading-relaxed">
                {t.routines.editFromTodayNotice}
              </p>
            </div>

            <input
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder={t.routines.titlePlaceholder}
              className="w-full min-h-[44px] px-3 rounded-xl bg-surface border border-subtle text-sm font-bold text-primary"
            />

            <textarea
              rows={2}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder={t.taskDetail.notesPlaceholder}
              className="w-full p-3 rounded-xl bg-surface border border-subtle text-xs text-primary"
            />

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted block">
                {t.routines.repeatLabel}
              </span>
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
                    onClick={() => setEditRepeat(opt.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                      editRepeat === opt.id
                        ? 'accent-bg border-transparent'
                        : 'bg-surface border-subtle text-secondary'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {editRepeat === 'weekdays' && (
              <div className="flex flex-wrap gap-1">
                {t.weekdaysShort.map((label, dayIdx) => {
                  const active = editWeekdays.includes(dayIdx);
                  return (
                    <button
                      key={dayIdx}
                      type="button"
                      onClick={() =>
                        setEditWeekdays(
                          active
                            ? editWeekdays.filter((d) => d !== dayIdx)
                            : [...editWeekdays, dayIdx]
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

            {editRepeat === 'interval' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-muted">{t.routines.everyNDays}</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={editInterval}
                  onChange={(e) => setEditInterval(Math.max(1, Number(e.target.value) || 1))}
                  className="w-20 min-h-[38px] px-2 rounded-lg bg-surface border border-subtle text-xs text-center tabular-nums"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-muted block">
                {t.routines.durationLabel}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {([7, 14, 30, 90] as const).map((days) => (
                  <button
                    key={days}
                    type="button"
                    onClick={() => {
                      setEditDurationType('days');
                      setEditDurationDays(days);
                    }}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border tabular-nums ${
                      editDurationType === 'days' && editDurationDays === days
                        ? 'accent-bg border-transparent'
                        : 'bg-surface border-subtle text-secondary'
                    }`}
                  >
                    {days} {t.routines.daysWord}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setEditDurationType('until')}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                    editDurationType === 'until'
                      ? 'accent-bg border-transparent'
                      : 'bg-surface border-subtle text-secondary'
                  }`}
                >
                  {t.routines.durationUntil}
                </button>
                <button
                  type="button"
                  onClick={() => setEditDurationType('forever')}
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-medium border ${
                    editDurationType === 'forever'
                      ? 'accent-bg border-transparent'
                      : 'bg-surface border-subtle text-secondary'
                  }`}
                >
                  {t.routines.durationForever}
                </button>
              </div>
            </div>

            {editDurationType === 'until' && (
              <input
                type="date"
                value={editEndDate || addDaysISO(routine.startDate, 29)}
                min={routine.startDate}
                onChange={(e) => setEditEndDate(e.target.value)}
                className="min-h-[40px] px-3 rounded-xl bg-surface border border-subtle text-xs"
              />
            )}

            <div className="space-y-1.5">
              <span className="text-[11px] text-muted block">{t.routines.timeOfDay}</span>
              <PrayerAnchorPicker
                compact
                timeValue={editTimeOfDay || null}
                anchorValue={editPrayerAnchor}
                dateISO={effectiveToday}
                onChangeTime={(t24) => {
                  setEditPrayerAnchor(null);
                  setEditTimeOfDay(t24 ?? '');
                }}
                onChangeAnchor={(anc) => {
                  setEditPrayerAnchor(anc);
                  if (anc) setEditTimeOfDay('');
                }}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">

              {flags.reminders && (
                <label className="block space-y-1">
                  <span className="text-[11px] text-muted">{t.routines.dailyReminder}</span>
                  <select
                    value={editReminder === null ? '' : String(editReminder)}
                    onChange={async (e) => {
                      const val = e.target.value === '' ? null : Number(e.target.value);
                      if (val !== null) await notificationService.requestPermission();
                      setEditReminder(val);
                    }}
                    className="w-full min-h-[40px] px-2.5 rounded-xl bg-surface border border-subtle text-xs"
                  >
                    <option value="">{t.routines.noReminder}</option>
                    <option value="0">{t.reminders.atTime}</option>
                    <option value="10">{t.reminders.min10}</option>
                    <option value="30">{t.reminders.min30}</option>
                    <option value="60">{t.reminders.hour1}</option>
                  </select>
                </label>
              )}

              <label className="block space-y-1">
                <span className="text-[11px] text-muted">{t.taskDetail.project}</span>
                <select
                  value={editProjectId || ''}
                  onChange={(e) => setEditProjectId(e.target.value || null)}
                  className="w-full min-h-[40px] px-2.5 rounded-xl bg-surface border border-subtle text-xs"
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
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {([1, 2, 3, 4] as Priority[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setEditPriority(p)}
                  className={`min-h-[38px] rounded-xl text-xs font-semibold border ${
                    editPriority === p
                      ? 'accent-soft-bg border-[var(--accent)] text-primary'
                      : 'bg-surface border-subtle text-secondary'
                  }`}
                >
                  <span style={{ color: getPriorityColor(p, priorityStyles) }}>● </span>
                  {getPriorityLabel(p, language, priorityStyles).split(' ')[0]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleSaveEditFromToday}
              className="w-full min-h-[44px] rounded-xl accent-bg text-xs font-bold"
            >
              {t.routines.confirmEditFromToday}
            </button>
          </div>
        )}

        {/* Interactive Month Overview Grid */}
        <div className="p-4 rounded-2xl bg-elevated border border-subtle space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <Calendar className="w-4 h-4 accent-text" />
              <span>{t.routines.monthGridTitle}</span>
            </h3>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-surface text-primary"
              >
                {language === 'ar' ? (
                  <ChevronRight className="w-4 h-4" />
                ) : (
                  <ChevronLeft className="w-4 h-4" />
                )}
              </button>
              <span className="text-xs font-semibold text-primary px-1">
                {formatMonthTitle(viewYear, viewMonth0, language, showHijri)}
              </span>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg hover:bg-surface text-primary"
              >
                {language === 'ar' ? (
                  <ChevronLeft className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1">
            {orderedWeekdays.map((wd) => (
              <div
                key={wd}
                className="text-center text-[10px] font-semibold text-muted py-1 truncate"
              >
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {monthGrid.map((iso) => {
              const dt = parseDateISO(iso);
              const inMonth = dt.getMonth() === viewMonth0;
              const status = getRoutineDayStatus(routine, iso, effectiveToday, completionSet);
              const canFix = iso <= effectiveToday && iso >= routine.startDate;
              const isToday = iso === effectiveToday;

              let cellClass = 'bg-surface/40 border-transparent text-muted opacity-40';
              if (status === 'done') {
                cellClass =
                  'bg-emerald-600 border-emerald-600 text-white font-bold shadow-sm';
              } else if (status === 'missed') {
                cellClass =
                  'bg-rose-500/15 border-rose-500/40 text-rose-700 dark:text-rose-300 font-semibold';
              } else if (status === 'not_yet') {
                cellClass =
                  'bg-surface border-subtle text-primary font-semibold';
              }

              return (
                <button
                  key={iso}
                  type="button"
                  disabled={!canFix}
                  onClick={() => canFix && toggleRoutineCompletion(routine.id, iso)}
                  aria-label={`${iso} - ${status}`}
                  className={`min-h-[42px] rounded-xl border flex flex-col items-center justify-center text-xs tabular-nums transition-transform active:scale-95 disabled:cursor-default ${cellClass} ${
                    !inMonth ? 'opacity-35' : ''
                  } ${isToday ? 'ring-2 ring-[var(--accent)] ring-offset-1 ring-offset-transparent' : ''}`}
                >
                  <span>{dt.getDate()}</span>
                  {status === 'done' && <Check className="w-3 h-3 stroke-[3]" />}
                  {status === 'missed' && (
                    <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Legend & Hint */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted">
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" />
                {t.routines.statusDone}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
                {t.routines.statusMissed}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-surface border border-subtle" />
                {t.routines.statusNotYet}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-400/30" />
                {t.routines.statusNotScheduled}
              </span>
            </div>
            <span>{t.routines.tapPastDayHint}</span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-subtle">
          <button
            type="button"
            onClick={() => deleteRoutine(routine.id)}
            className="min-h-[44px] px-4 rounded-xl text-sm font-semibold text-rose-600 hover:bg-rose-500/10 flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.actions.delete}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => archiveRoutine(routine.id, !routine.archived)}
              className="min-h-[44px] px-4 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-secondary flex items-center gap-1.5"
            >
              <Archive className="w-4 h-4" />
              <span>
                {routine.archived ? t.routines.unarchiveRoutine : t.routines.archiveRoutine}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveRoutineDetailId(null)}
              className="min-h-[44px] px-5 rounded-xl text-sm font-bold accent-bg"
            >
              {t.actions.save}
            </button>
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}
