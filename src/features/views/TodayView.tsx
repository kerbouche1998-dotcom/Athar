import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Award,
  CalendarDays,
  Check,
  CheckCircle2,
  Compass,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  Filter,
  Hourglass,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  Pin,
  Play,
  Quote,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  Sunrise,
  Timer,
  X,
} from 'lucide-react';
import { FirstUseTip } from '../../components/ui/FirstUseTip';
import { WidgetErrorBoundary } from '../../components/ui/ErrorBoundary';
import { getPriorityColor, getT } from '../../i18n/translations';
import { exportAtharBackupFile } from '../../services/backupExportService';
import { notificationService } from '../../services/notificationService';
import { useFocusStore } from '../../store/useFocusStore';
import { useNativeUiStore } from '../../store/useNativeUiStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { MoodEmoji, TodaySectionConfig, TodayWidgetSize } from '../../types';
import { computeBackupSafetyStatus } from '../../utils/backupSafety';
import { computeCountdownDelta, sortCountdownsForDisplay } from '../../utils/countdowns';
import {
  addDaysISO,
  formatDisplayDate,
  formatGregorianDate,
  formatHijriDate,
  formatWeekdayHeader,
  getEffectiveTodayISO,
} from '../../utils/dates';
import { computeMotivationProfile } from '../../utils/motivation';
import { isAfterEveningThreshold } from '../../utils/planning';
import {
  formatCountdownDuration,
  getNextPrayerInfo,
  getPrayerLabel,
  PRAYER_ORDER,
} from '../../utils/prayerTimes';
import {
  buildCompletionSet,
  isRoutineDoneOnDate,
  isRoutineDueOnDate,
} from '../../utils/routines';
import {
  countSavedFilterMatches,
  filterTasksBySavedFilter,
} from '../../utils/savedFilters';
import { getTodayBuckets, sortTasks } from '../../utils/taskFilters';
import { CountdownIcon } from '../countdowns/CountdownsView';
import { FilterIconBadge } from '../filters/FilterBuilderSheet';
import { RoutineProgressRing } from '../routines/RoutineProgressRing';
import { RoutineRow } from '../routines/RoutineRow';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

const MOODS: MoodEmoji[] = ['😄', '🙂', '😐', '😔', '😫'];

export function TodayView() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tasks = useTaskStore((s) => s.tasks);
  const history = useTaskStore((s) => s.history);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const focusSessions = useTaskStore((s) => s.focusSessions);
  const dailyLogs = useTaskStore((s) => s.dailyLogs);
  const savedFilters = useTaskStore((s) => s.savedFilters);
  const customFields = useTaskStore((s) => s.customFields);
  const countdowns = useTaskStore((s) => s.countdowns);

  const rescheduleOverdueToToday = useTaskStore((s) => s.rescheduleOverdueToToday);
  const setQuickAddOpen = useTaskStore((s) => s.setQuickAddOpen);
  const toggleTaskCompletion = useTaskStore((s) => s.toggleTaskCompletion);
  const toggleRoutineCompletion = useTaskStore((s) => s.toggleRoutineCompletion);
  const setActiveTaskDetailId = useTaskStore((s) => s.setActiveTaskDetailId);
  const setMorningPlanningOpen = useTaskStore((s) => s.setMorningPlanningOpen);
  const setEveningReviewOpen = useTaskStore((s) => s.setEveningReviewOpen);
  const upsertDailyLog = useTaskStore((s) => s.upsertDailyLog);
  const openFocus = useFocusStore((s) => s.openFocus);

  const language = useSettingsStore((s) => s.language);
  const useHijri = useSettingsStore((s) => s.useHijri);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const dailyGoal = useSettingsStore((s) => s.dailyGoal);
  const planning = useSettingsStore((s) => s.planning);
  const todaySections = useSettingsStore((s) => s.todaySections);
  const personalMottoText = useSettingsStore((s) => s.personalMottoText);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const prayer = useSettingsStore((s) => s.prayer);
  const backupSafety = useSettingsStore((s) => s.backupSafety);
  const flags = useSettingsStore((s) => s.featureFlags);

  const setTodaySectionVisibility = useSettingsStore((s) => s.setTodaySectionVisibility);
  const setTodaySectionSize = useSettingsStore((s) => s.setTodaySectionSize);
  const moveTodaySection = useSettingsStore((s) => s.moveTodaySection);
  const ensureTodayFilterWidget = useSettingsStore((s) => s.ensureTodayFilterWidget);
  const removeTodayFilterWidget = useSettingsStore((s) => s.removeTodayFilterWidget);
  const resetTodayLayout = useSettingsStore((s) => s.resetTodayLayout);
  const setPersonalMottoText = useSettingsStore((s) => s.setPersonalMottoText);
  const setBackupSafety = useSettingsStore((s) => s.setBackupSafety);
  const dayRolloverTick = useNativeUiStore((s) => s.dayRolloverTick);
  const permissionStatus = useNativeUiStore((s) => s.permissionStatus);
  const exactAlarmStatus = useNativeUiStore((s) => s.exactAlarmStatus);

  const t = getT(language);
  const todayISO = useMemo(() => getEffectiveTodayISO(dayStartsAt), [dayStartsAt, dayRolloverTick]);

  const [editLayout, setEditLayout] = useState(false);
  const [editingMotto, setEditingMotto] = useState(false);
  const [mottoDraft, setMottoDraft] = useState(personalMottoText);
  const [focusTaskId, setFocusTaskId] = useState<string>('');
  const [noteDraft, setNoteDraft] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!flags.prayerTimes || !prayer.location) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [flags.prayerTimes, prayer.location]);

  useEffect(() => {
    setMottoDraft(personalMottoText);
  }, [personalMottoText]);

  useEffect(() => {
    const ritual = searchParams.get('ritual');
    if (ritual === 'morning' && flags.morningPlanning) {
      setMorningPlanningOpen(true);
      setSearchParams({}, { replace: true });
    } else if (ritual === 'evening' && flags.eveningReview) {
      setEveningReviewOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [
    searchParams,
    setSearchParams,
    flags.morningPlanning,
    flags.eveningReview,
    setMorningPlanningOpen,
    setEveningReviewOpen,
  ]);

  const todayLog = useMemo(
    () => dailyLogs.find((d) => d.dateISO === todayISO) ?? null,
    [dailyLogs, todayISO]
  );

  useEffect(() => {
    setNoteDraft(todayLog?.note ?? '');
  }, [todayLog?.dateISO, todayLog?.note]);

  const topPriorityTasks = useMemo(() => {
    const byId = new Map(tasks.map((tk) => [tk.id, tk]));
    const pickedIds = new Set<string>();
    const list: typeof tasks = [];

    if (flags.morningPlanning && todayLog?.topPriorityTaskIds?.length) {
      for (const id of todayLog.topPriorityTaskIds) {
        const tk = byId.get(id);
        if (tk && tk.status !== 'archived' && !pickedIds.has(tk.id)) {
          pickedIds.add(tk.id);
          list.push(tk);
        }
      }
    }

    for (const tk of tasks) {
      if (tk.pinned && tk.status === 'active' && !pickedIds.has(tk.id)) {
        pickedIds.add(tk.id);
        list.push(tk);
      }
    }
    return list;
  }, [flags.morningPlanning, todayLog, tasks]);

  const showEveningBanner =
    flags.eveningReview &&
    (isAfterEveningThreshold(planning.eveningReminderTime) ||
      Boolean(todayLog?.eveningReviewCompletedAt));

  const buckets = useMemo(
    () => getTodayBuckets(tasks, todayISO, flags.eveningSection, dayStartsAt),
    [tasks, todayISO, flags.eveningSection, dayStartsAt]
  );

  const next3DaysBuckets = useMemo(() => {
    const days = [1, 2, 3].map((offset) => addDaysISO(todayISO, offset));
    return days.map((dateISO) => ({
      dateISO,
      tasks: sortTasks(
        tasks.filter((tk) => tk.status === 'active' && tk.dueDate === dateISO)
      ),
    }));
  }, [tasks, todayISO]);

  const activeTasksForFocus = useMemo(
    () => sortTasks(tasks.filter((tk) => tk.status === 'active')).slice(0, 30),
    [tasks]
  );

  const completedTodayCount = useMemo(() => {
    let count = 0;
    for (const h of history) {
      const dt = new Date(h.completedAt);
      if (!Number.isNaN(dt.getTime()) && getEffectiveTodayISO(dayStartsAt, dt) === todayISO) {
        count += 1;
      }
    }
    return count;
  }, [history, dayStartsAt, todayISO]);

  const motivation = useMemo(() => {
    if (!flags.motivation) return null;
    return computeMotivationProfile({
      tasks,
      history,
      routineCompletions,
      focusSessions,
      bestStreak: 0,
    });
  }, [flags.motivation, tasks, history, routineCompletions, focusSessions]);

  const completionSet = useMemo(
    () => buildCompletionSet(routineCompletions),
    [routineCompletions]
  );

  const dueRoutinesToday = useMemo(() => {
    if (!flags.dailyRoutines) return [];
    return routines
      .filter((r) => isRoutineDueOnDate(r, todayISO))
      .sort((a, b) => a.order - b.order);
  }, [routines, todayISO, flags.dailyRoutines]);

  const routinesDoneCount = useMemo(
    () =>
      dueRoutinesToday.filter((r) => isRoutineDoneOnDate(r.id, todayISO, completionSet)).length,
    [dueRoutinesToday, todayISO, completionSet]
  );

  const nextPrayerInfo = useMemo(() => {
    if (!flags.prayerTimes || !prayer.location) return null;
    return getNextPrayerInfo(new Date(nowMs), prayer);
  }, [flags.prayerTimes, prayer, nowMs]);

  const sortedCountdowns = useMemo(() => {
    if (!flags.countdowns) return [];
    return sortCountdownsForDisplay(countdowns, todayISO);
  }, [flags.countdowns, countdowns, todayISO]);

  const backupStatus = useMemo(() => {
    if (!flags.backupSafety) return null;
    return computeBackupSafetyStatus(backupSafety, new Date(nowMs), todayISO);
  }, [flags.backupSafety, backupSafety, nowMs, todayISO]);

  const handleQuickExportBackup = async () => {
    try {
      await exportAtharBackupFile();
    } catch {
      // Ignore share sheet cancel
    }
  };

  const getWidgetLabel = (id: TodaySectionConfig['id']): string => {
    if (id.startsWith('filter:')) {
      const fid = id.slice(7);
      const flt = savedFilters.find((f) => f.id === fid);
      return flt ? flt.name : fid;
    }
    return t.todaySections[id as keyof typeof t.todaySections] ?? id;
  };

  const isSectionAllowed = (sec: TodaySectionConfig): boolean => {
    if (sec.id === 'prayerTimes' && !flags.prayerTimes) return false;
    if (sec.id === 'countdowns' && !flags.countdowns) return false;
    if (sec.id === 'evening' && !flags.eveningSection) return false;
    if (sec.id === 'routines' && !flags.dailyRoutines) return false;
    if (sec.id === 'dailyGoal' && !flags.motivation) return false;
    if (sec.id === 'focusQuickStart' && !flags.focusMode) return false;
    if (sec.id.startsWith('filter:')) {
      if (!flags.savedFilters) return false;
      const fid = sec.id.slice(7);
      return savedFilters.some((f) => f.id === fid);
    }
    return true;
  };

  const visibleSections = todaySections.filter((sec) => sec.visible && isSectionAllowed(sec));

  const availableFiltersNotPinned = useMemo(() => {
    if (!flags.savedFilters) return [];
    const existing = new Set(todaySections.map((s) => s.id));
    return savedFilters.filter((f) => !existing.has(`filter:${f.id}`) || !todaySections.find((s) => s.id === `filter:${f.id}`)?.visible);
  }, [flags.savedFilters, savedFilters, todaySections]);

  const gregDate = formatGregorianDate(todayISO, language);
  const hijriDate = flags.hijriDates && useHijri ? formatHijriDate(todayISO, language) : '';

  const renderWidget = (sec: TodaySectionConfig) => {
    const compact = sec.size === 'compact';

    if (sec.id === 'prayerTimes') {
      if (!flags.prayerTimes) return null;
      if (!prayer.location || !nextPrayerInfo) {
        return (
          <section
            key="prayerTimes"
            className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-subtle flex flex-wrap items-center justify-between gap-3`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5 accent-text" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-primary">{t.todaySections.prayerTimes}</h2>
                <p className="text-xs text-muted">{t.prayers.chooseLocationPrompt}</p>
              </div>
            </div>
            <Link
              to="/settings?focus=prayer"
              className="min-h-[40px] px-3.5 rounded-xl accent-soft-bg text-xs font-bold flex items-center shrink-0"
            >
              {t.prayers.setupLocationAction}
            </Link>
          </section>
        );
      }

      const nextName = getPrayerLabel(nextPrayerInfo.prayer, language);
      const remaining = formatCountdownDuration(nextPrayerInfo.remainingMs, language);

      return (
        <section
          key="prayerTimes"
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-subtle space-y-3`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4 accent-text" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-muted truncate">
                  {t.prayers.nextPrayer} · {prayer.location.name}
                </p>
                <p className="text-sm sm:text-base font-bold text-primary tabular-nums">
                  {nextName} · {nextPrayerInfo.time24}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="px-3 py-1.5 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm font-bold accent-text tabular-nums">
                {t.prayers.remainingPrefix} {remaining}
              </span>
            </div>
          </div>

          {!compact && (
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
              {PRAYER_ORDER.map((pName) => {
                const isNext = nextPrayerInfo.prayer === pName;
                return (
                  <div
                    key={pName}
                    className={`px-2 py-1.5 rounded-xl border text-center ${
                      isNext
                        ? 'accent-soft-bg border-[var(--accent)]'
                        : 'bg-elevated border-subtle'
                    }`}
                  >
                    <p className="text-[11px] font-semibold text-muted">
                      {getPrayerLabel(pName, language)}
                    </p>
                    <p className="text-xs font-bold text-primary tabular-nums mt-0.5">
                      {nextPrayerInfo.todayTimes.times24[pName]}
                    </p>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'countdowns') {
      if (!flags.countdowns) return null;
      const shownCountdowns = sortedCountdowns.slice(0, compact ? 2 : 3);
      return (
        <section
          key="countdowns"
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-subtle space-y-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <Hourglass className="w-4 h-4 accent-text" />
              <span>{t.countdowns.title}</span>
            </h2>
            <Link to="/countdowns" className="text-xs font-semibold accent-text">
              {t.countdowns.viewAll}
            </Link>
          </div>
          {shownCountdowns.length === 0 ? (
            <div className="flex items-center justify-between gap-2 text-xs text-muted">
              <span className="truncate">{t.countdowns.empty}</span>
              <Link
                to="/countdowns"
                className="min-h-[36px] px-3 rounded-xl bg-elevated border border-subtle font-semibold text-primary flex items-center shrink-0"
              >
                + {t.countdowns.addNew}
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {shownCountdowns.map((cd) => {
                const delta = computeCountdownDelta(cd, todayISO, language);
                return (
                  <Link
                    key={cd.id}
                    to="/countdowns"
                    className="p-2.5 rounded-xl bg-elevated border border-subtle flex items-center justify-between gap-2 hover:border-[var(--accent)] transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CountdownIcon
                        icon={cd.icon}
                        color={cd.color}
                        className="w-4 h-4 shrink-0"
                      />
                      <span className="text-xs font-bold text-primary truncate">{cd.title}</span>
                    </div>
                    <div className="text-end shrink-0">
                      <span
                        className="text-sm font-extrabold tabular-nums block leading-none"
                        style={{ color: cd.color }}
                      >
                        {delta.numberText}
                      </span>
                      <span className="text-[10px] text-muted block mt-0.5">{delta.caption}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'topPriorities') {
      if (topPriorityTasks.length === 0) return null;
      return (
        <section
          key="topPriorities"
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-[var(--accent)]/35 space-y-2`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <Star className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span>{t.todaySections.topPriorities}</span>
            </h2>
            <span className="text-xs font-semibold text-muted tabular-nums">
              {topPriorityTasks.filter((tk) => tk.status === 'completed').length}/
              {topPriorityTasks.length}
            </span>
          </div>
          <div className={compact ? 'flex flex-wrap gap-1.5' : 'space-y-1.5'}>
            {topPriorityTasks.map((task) => {
              const done = task.status === 'completed';
              if (compact) {
                return (
                  <div
                    key={task.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-elevated border border-subtle max-w-full"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTaskCompletion(task.id)}
                      aria-label={`${t.actions.complete} ${task.title}`}
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        done ? 'accent-bg border-transparent' : ''
                      }`}
                      style={
                        !done
                          ? { borderColor: getPriorityColor(task.priority, priorityStyles) }
                          : undefined
                      }
                    >
                      {done && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTaskDetailId(task.id)}
                      className={`text-xs font-semibold truncate max-w-[180px] ${
                        done ? 'line-through text-muted' : 'text-primary'
                      }`}
                    >
                      {task.title}
                    </button>
                  </div>
                );
              }
              return (
                <div
                  key={task.id}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-elevated border border-subtle"
                >
                  <button
                    type="button"
                    onClick={() => toggleTaskCompletion(task.id)}
                    aria-label={`${t.actions.complete} ${task.title}`}
                    className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                      done ? 'accent-bg border-transparent' : ''
                    }`}
                    style={
                      !done
                        ? { borderColor: getPriorityColor(task.priority, priorityStyles) }
                        : undefined
                    }
                  >
                    {done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTaskDetailId(task.id)}
                    className={`flex-1 min-w-0 text-start text-sm font-semibold truncate flex items-center gap-1.5 ${
                      done ? 'line-through text-muted' : 'text-primary'
                    }`}
                  >
                    {task.pinned && <Pin className="w-3.5 h-3.5 accent-text shrink-0" />}
                    <span className="truncate">{task.title}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      );
    }

    if (sec.id === 'dailyGoal') {
      if (!flags.motivation || !motivation) return null;
      const pct = Math.min(100, Math.round((completedTodayCount / Math.max(1, dailyGoal)) * 100));
      if (compact) {
        return (
          <div
            key="dailyGoal"
            className="px-4 py-2.5 rounded-2xl bg-surface border border-subtle flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <Award className="w-4 h-4 accent-text shrink-0" />
              <span className="text-xs font-bold text-primary truncate">
                {completedTodayCount}/{dailyGoal} {t.motivation.dailyGoalTitle}
              </span>
              <div className="flex-1 max-w-[140px] h-2 rounded-full bg-elevated overflow-hidden">
                <div className="h-full accent-bg" style={{ width: `${pct}%` }} />
              </div>
            </div>
            <span className="text-xs font-semibold text-muted tabular-nums shrink-0">
              {motivation.totalXP} {t.motivation.xpUnit}
            </span>
          </div>
        );
      }
      return (
        <div
          key="dailyGoal"
          className="flex items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-surface border border-subtle"
        >
          <div className="flex items-center gap-3 min-w-0">
            <RoutineProgressRing done={completedTodayCount} total={dailyGoal} />
            <div className="min-w-0">
              <p className="text-sm font-bold text-primary flex items-center gap-1.5">
                <span>
                  {completedTodayCount >= dailyGoal
                    ? t.motivation.dailyGoalDone
                    : t.motivation.dailyGoalTitle}
                </span>
              </p>
              <p className="text-xs text-muted tabular-nums mt-0.5 leading-relaxed">
                {t.motivation.levelLabel} {motivation.level.level} ·{' '}
                {language === 'ar' ? motivation.level.nameAr : motivation.level.nameEn} ·{' '}
                {motivation.totalXP} {t.motivation.xpUnit}
              </p>
            </div>
          </div>
          {flags.statsView && (
            <Link
              to="/stats"
              className="min-h-[40px] px-3 rounded-xl bg-elevated text-xs font-semibold text-secondary hover:text-primary flex items-center gap-1.5 shrink-0"
            >
              <Award className="w-4 h-4 accent-text" />
              <span>{t.nav.stats}</span>
            </Link>
          )}
        </div>
      );
    }

    if (sec.id === 'routines') {
      if (dueRoutinesToday.length === 0) return null;
      return (
        <section key="routines" className="space-y-2.5">
          <div
            className={`flex items-center justify-between gap-3 px-4 ${
              compact ? 'py-2' : 'py-3'
            } rounded-2xl bg-surface border border-subtle`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <RoutineProgressRing
                done={routinesDoneCount}
                total={dueRoutinesToday.length}
              />
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 accent-text shrink-0" />
                  <span>{t.routines.sectionTitle}</span>
                </h2>
                <p className="text-xs text-muted tabular-nums mt-0.5">
                  {routinesDoneCount === dueRoutinesToday.length
                    ? t.routines.allRoutinesDone
                    : `${routinesDoneCount}/${dueRoutinesToday.length} ${t.routines.doneTodaySuffix}`}
                </p>
              </div>
            </div>
          </div>

          {compact ? (
            <div className="flex flex-wrap gap-1.5">
              {dueRoutinesToday.map((r) => {
                const done = isRoutineDoneOnDate(r.id, todayISO, completionSet);
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => toggleRoutineCompletion(r.id, todayISO)}
                    className={`min-h-[38px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 ${
                      done
                        ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300 line-through'
                        : 'bg-surface border-subtle text-primary'
                    }`}
                  >
                    <Check className={`w-3.5 h-3.5 ${done ? 'opacity-100' : 'opacity-30'}`} />
                    <span>{r.title}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2">
              {dueRoutinesToday.map((routine) => (
                <RoutineRow
                  key={routine.id}
                  routine={routine}
                  dateISO={todayISO}
                  effectiveTodayISO={todayISO}
                  completionSet={completionSet}
                />
              ))}
            </div>
          )}
        </section>
      );
    }

    if (sec.id === 'overdue') {
      if (buckets.overdue.length === 0) return null;
      const shownOverdue = compact ? buckets.overdue.slice(0, 3) : buckets.overdue;
      return (
        <section key="overdue" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4" />
              <span>{t.todaySections.overdue}</span>
              <span className="text-xs font-normal tabular-nums">
                ({buckets.overdue.length})
              </span>
            </h2>
            <button
              type="button"
              onClick={rescheduleOverdueToToday}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold accent-soft-bg"
            >
              {t.actions.rescheduleOverdue}
            </button>
          </div>
          <VirtualizedTaskList tasks={shownOverdue} />
        </section>
      );
    }

    if (sec.id === 'today') {
      const shownToday = compact ? buckets.today.slice(0, 5) : buckets.today;
      return (
        <section key="today" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <Sun className="w-4 h-4 accent-text" />
              <span>{t.todaySections.today}</span>
              <span className="text-xs font-normal text-muted tabular-nums">
                ({buckets.today.length})
              </span>
            </h2>
          </div>
          <VirtualizedTaskList
            tasks={shownToday}
            enableReorder={!compact}
            emptyMessage={t.empty.today}
          />
        </section>
      );
    }

    if (sec.id === 'evening') {
      return (
        <section key="evening" className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-indigo-600 dark:text-indigo-300 flex items-center gap-1.5">
              <Moon className="w-4 h-4" />
              <span>{t.todaySections.evening}</span>
              <span className="text-xs font-normal text-muted tabular-nums">
                ({buckets.evening.length})
              </span>
            </h2>
            <button
              type="button"
              onClick={() =>
                setQuickAddOpen(true, { dueDate: todayISO, isEvening: true })
              }
              className="min-h-[38px] px-3 rounded-xl text-xs font-medium text-indigo-600 dark:text-indigo-300 hover:bg-indigo-500/10"
            >
              + {t.quickAdd.evening}
            </button>
          </div>
          {buckets.evening.length > 0 && (
            <VirtualizedTaskList
              tasks={compact ? buckets.evening.slice(0, 4) : buckets.evening}
              enableReorder={!compact}
            />
          )}
        </section>
      );
    }

    if (sec.id === 'completed') {
      if (buckets.completed.length === 0) return null;
      return (
        <section key="completed" className="space-y-2.5 pt-1">
          <h2 className="text-sm font-bold text-muted flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{t.todaySections.completed}</span>
            <span className="text-xs font-normal tabular-nums">
              ({buckets.completed.length})
            </span>
          </h2>
          {!compact && <VirtualizedTaskList tasks={buckets.completed} />}
        </section>
      );
    }

    if (sec.id === 'focusQuickStart') {
      if (!flags.focusMode) return null;
      const selectedTask =
        activeTasksForFocus.find((tk) => tk.id === focusTaskId) ?? null;
      return (
        <section
          key="focusQuickStart"
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-subtle space-y-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <Timer className="w-4 h-4 accent-text" />
              <span>{t.todayLayout.focusQuickTitle}</span>
            </h2>
            {!compact && (
              <span className="text-xs text-muted">{t.todayLayout.focusQuickSubtitle}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={focusTaskId}
              onChange={(e) => setFocusTaskId(e.target.value)}
              aria-label={t.focus.linkTask}
              className="flex-1 min-w-[160px] min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="">{t.focus.standaloneTask}</option>
              {activeTasksForFocus.map((tk) => (
                <option key={tk.id} value={tk.id}>
                  {tk.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => openFocus(selectedTask, true)}
              className="min-h-[42px] px-4 rounded-xl accent-bg text-xs font-bold flex items-center gap-1.5 shrink-0"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>{t.focus.startFocus}</span>
            </button>
          </div>
        </section>
      );
    }

    if (sec.id === 'dailyNote') {
      return (
        <section
          key="dailyNote"
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-subtle space-y-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <FileText className="w-4 h-4 accent-text" />
              <span>{t.todayLayout.dailyNoteTitle}</span>
            </h2>
            <div className="flex items-center gap-1">
              {MOODS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() =>
                    upsertDailyLog(todayISO, {
                      mood: todayLog?.mood === m ? null : m,
                    })
                  }
                  aria-label={`Mood ${m}`}
                  className={`w-8 h-8 rounded-lg text-base flex items-center justify-center transition-transform ${
                    todayLog?.mood === m
                      ? 'accent-soft-bg ring-1 ring-[var(--accent)] scale-105'
                      : 'hover:bg-elevated opacity-70 hover:opacity-100'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <textarea
              rows={compact ? 2 : 3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={() => {
                if (noteDraft !== (todayLog?.note ?? '')) {
                  upsertDailyLog(todayISO, { note: noteDraft });
                }
              }}
              placeholder={t.todayLayout.dailyNotePlaceholder}
              className="flex-1 p-3 rounded-xl bg-elevated border border-subtle text-xs sm:text-sm text-primary resize-none"
            />
          </div>
        </section>
      );
    }

    if (sec.id === 'next3Days') {
      return (
        <section
          key="next3Days"
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-subtle space-y-3`}
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <CalendarDays className="w-4 h-4 accent-text" />
              <span>{t.todayLayout.next3DaysTitle}</span>
            </h2>
            <Link to="/upcoming" className="text-xs font-semibold accent-text">
              {t.nav.upcoming}
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {next3DaysBuckets.map((day) => (
              <div
                key={day.dateISO}
                className="p-2.5 rounded-xl bg-elevated border border-subtle space-y-1.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-primary">
                  <span>{formatDisplayDate(day.dateISO, language, false, todayISO)}</span>
                  <span className="text-muted tabular-nums">{day.tasks.length}</span>
                </div>
                {day.tasks.length === 0 ? (
                  <p className="text-[11px] text-muted">{t.planning.noTasksWeekDay}</p>
                ) : (
                  <div className="space-y-1">
                    {day.tasks.slice(0, compact ? 2 : 4).map((tk) => (
                      <button
                        key={tk.id}
                        type="button"
                        onClick={() => setActiveTaskDetailId(tk.id)}
                        className="w-full text-start text-xs text-secondary hover:text-primary truncate flex items-center gap-1.5"
                      >
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor: getPriorityColor(tk.priority, priorityStyles),
                          }}
                        />
                        <span className="truncate">{tk.title}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      );
    }

    if (sec.id === 'personalMotto') {
      return (
        <section
          key="personalMotto"
          className={`${compact ? 'px-3.5 py-2.5' : 'p-4'} rounded-2xl bg-surface border border-subtle`}
        >
          {editingMotto ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPersonalMottoText(mottoDraft.trim());
                setEditingMotto(false);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                autoFocus
                value={mottoDraft}
                onChange={(e) => setMottoDraft(e.target.value)}
                placeholder={t.todayLayout.mottoPlaceholder}
                className="flex-1 min-h-[40px] px-3 rounded-xl bg-elevated border border-subtle text-sm text-primary"
              />
              <button
                type="submit"
                className="min-h-[40px] px-3.5 rounded-xl accent-bg text-xs font-bold"
              >
                {t.actions.save}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingMotto(true)}
              className="w-full text-start flex items-center justify-between gap-3 group"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Quote className="w-4 h-4 accent-text shrink-0" />
                <p
                  className={`${
                    compact ? 'text-xs' : 'text-sm'
                  } font-semibold italic text-primary truncate`}
                >
                  {personalMottoText.trim() || t.todayLayout.mottoPlaceholder}
                </p>
              </div>
              <span className="text-[11px] text-muted group-hover:text-primary shrink-0 flex items-center gap-1">
                <Edit3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t.todayLayout.mottoEditHint}</span>
              </span>
            </button>
          )}
        </section>
      );
    }

    if (sec.id.startsWith('filter:')) {
      if (!flags.savedFilters) return null;
      const fid = sec.id.slice(7);
      const flt = savedFilters.find((f) => f.id === fid);
      if (!flt) return null;
      const evalCtx = { todayISO, customFields };
      const matchedTasks = filterTasksBySavedFilter(tasks, flt, evalCtx);
      const totalCount = countSavedFilterMatches(tasks, routines, flt, evalCtx);
      const previewTasks = matchedTasks.slice(0, compact ? 2 : 5);

      return (
        <section
          key={sec.id}
          className={`${compact ? 'p-3' : 'p-4'} rounded-2xl bg-surface border border-subtle space-y-2.5`}
        >
          <div className="flex items-center justify-between gap-2">
            <Link to={`/filters/${flt.id}`} className="flex items-center gap-2 min-w-0">
              <FilterIconBadge icon={flt.icon} color={flt.color} className="w-4 h-4 shrink-0" />
              <h2 className="text-sm font-bold text-primary truncate">{flt.name}</h2>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-elevated text-secondary tabular-nums">
                {totalCount}
              </span>
            </Link>
            <Link
              to={`/filters/${flt.id}`}
              className="text-xs font-semibold accent-text shrink-0"
            >
              {t.savedFilters.title.split('&')[0]}
            </Link>
          </div>
          {previewTasks.length === 0 ? (
            <p className="text-xs text-muted">{t.savedFilters.emptyResults}</p>
          ) : (
            <div className="space-y-1.5">
              {previewTasks.map((tk) => {
                const done = tk.status === 'completed';
                return (
                  <div
                    key={tk.id}
                    className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-elevated border border-subtle"
                  >
                    <button
                      type="button"
                      onClick={() => toggleTaskCompletion(tk.id)}
                      aria-label={`${t.actions.complete} ${tk.title}`}
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                        done ? 'accent-bg border-transparent' : ''
                      }`}
                      style={
                        !done
                          ? { borderColor: getPriorityColor(tk.priority, priorityStyles) }
                          : undefined
                      }
                    >
                      {done && <Check className="w-3 h-3 stroke-[3]" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTaskDetailId(tk.id)}
                      className={`flex-1 min-w-0 text-start text-xs font-semibold truncate ${
                        done ? 'line-through text-muted' : 'text-primary'
                      }`}
                    >
                      {tk.title}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      );
    }

    return null;
  };

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary">{t.nav.today}</h1>
          <p className="text-sm text-muted mt-0.5 tabular-nums">
            {formatWeekdayHeader(todayISO, language)} ·{' '}
            {hijriDate ? `${hijriDate} · ${gregDate}` : gregDate}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {flags.customTodayLayout && (
            <button
              type="button"
              onClick={() => setEditLayout((v) => !v)}
              className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-colors ${
                editLayout
                  ? 'accent-bg border-transparent'
                  : 'bg-surface border-subtle text-primary'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span>{editLayout ? t.todayLayout.saveLayout : t.todayLayout.editLayout}</span>
            </button>
          )}
          {flags.focusMode && (
            <button
              type="button"
              onClick={() => openFocus(null, false)}
              className="min-h-[44px] px-3.5 rounded-xl bg-surface border border-subtle text-sm font-semibold text-primary flex items-center gap-1.5"
            >
              <Timer className="w-4 h-4 accent-text" />
              <span>{t.focus.startFocus}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setQuickAddOpen(true, { dueDate: todayISO })}
            className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-sm font-semibold"
          >
            + {t.actions.addTask}
          </button>
        </div>
      </header>

      {/* Edit Layout Panel */}
      {flags.customTodayLayout && editLayout && (
        <section className="p-4 rounded-3xl bg-surface border border-[var(--accent)]/45 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
              <LayoutGrid className="w-4 h-4 accent-text" />
              <span>{t.settings.todayLayout}</span>
            </h2>
            <button
              type="button"
              onClick={resetTodayLayout}
              className="min-h-[38px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-secondary flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.todayLayout.resetDefault}</span>
            </button>
          </div>

          <div className="space-y-1.5">
            {todaySections.map((sec, idx) => {
              if (!isSectionAllowed(sec)) return null;
              const isCompact = sec.size === 'compact';
              return (
                <div
                  key={sec.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-elevated border border-subtle"
                >
                  <span className="text-xs sm:text-sm font-semibold text-primary truncate">
                    {getWidgetLabel(sec.id)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setTodaySectionSize(
                          sec.id,
                          (isCompact ? 'normal' : 'compact') as TodayWidgetSize
                        )
                      }
                      className="min-h-[36px] px-2.5 rounded-lg bg-surface border border-subtle text-[11px] font-semibold text-secondary flex items-center gap-1"
                    >
                      {isCompact ? (
                        <>
                          <Minimize2 className="w-3 h-3" />
                          <span>{t.todayLayout.sizeCompact}</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3 h-3" />
                          <span>{t.todayLayout.sizeNormal}</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTodaySection(sec.id, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${sec.id} up`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                    >
                      <ArrowUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveTodaySection(sec.id, 1)}
                      disabled={idx === todaySections.length - 1}
                      aria-label={`Move ${sec.id} down`}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-muted hover:text-primary disabled:opacity-30"
                    >
                      <ArrowDown className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (sec.id.startsWith('filter:') && sec.visible) {
                          removeTodayFilterWidget(sec.id.slice(7));
                        } else {
                          setTodaySectionVisibility(sec.id, !sec.visible);
                        }
                      }}
                      aria-label={`Toggle ${sec.id}`}
                      aria-pressed={sec.visible}
                      className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg ${
                        sec.visible ? 'accent-text' : 'text-muted'
                      }`}
                    >
                      {sec.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {flags.savedFilters && availableFiltersNotPinned.length > 0 && (
            <div className="pt-2 border-t border-subtle space-y-2">
              <span className="text-xs font-bold text-muted flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 accent-text" />
                <span>{t.todayLayout.addFilterWidget}</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {availableFiltersNotPinned.map((flt) => (
                  <button
                    key={flt.id}
                    type="button"
                    onClick={() => ensureTodayFilterWidget(flt.id, true)}
                    className="min-h-[36px] px-3 rounded-xl bg-elevated border border-subtle text-xs font-semibold text-primary flex items-center gap-1.5 hover:border-[var(--accent)]"
                  >
                    <FilterIconBadge icon={flt.icon} color={flt.color} className="w-3.5 h-3.5" />
                    <span>+ {flt.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Planning Ritual Banners */}
      {(flags.morningPlanning || showEveningBanner) && (
        <div
          className={`grid gap-2.5 ${
            flags.morningPlanning && showEveningBanner
              ? 'grid-cols-1 sm:grid-cols-2'
              : 'grid-cols-1'
          }`}
        >
          {flags.morningPlanning && (
            <button
              type="button"
              onClick={() => setMorningPlanningOpen(true)}
              className="w-full min-h-[56px] px-4 py-3 rounded-2xl bg-surface border border-subtle hover:border-[var(--accent)] text-start flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl accent-soft-bg flex items-center justify-center shrink-0">
                  <Sunrise className="w-5 h-5 accent-text" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-primary truncate">
                    {t.planning.morningBannerTitle}
                  </p>
                  <p className="text-xs text-muted truncate">
                    {todayLog?.morningPlanCompletedAt
                      ? t.planning.morningDoneBanner
                      : t.planning.morningBannerSubtitle}
                  </p>
                </div>
              </div>
            </button>
          )}

          {showEveningBanner && (
            <button
              type="button"
              onClick={() => setEveningReviewOpen(true)}
              className="w-full min-h-[56px] px-4 py-3 rounded-2xl bg-surface border border-subtle hover:border-indigo-400 text-start flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-indigo-500/12 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <Moon className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-primary truncate">
                    {t.planning.eveningBannerTitle}
                  </p>
                  <p className="text-xs text-muted truncate">
                    {todayLog?.eveningReviewCompletedAt
                      ? t.planning.eveningDoneBanner
                      : t.planning.eveningBannerSubtitle}
                  </p>
                </div>
              </div>
            </button>
          )}
        </div>
      )}

      {/* Weekly Backup Safety Reminder Banner */}
      {flags.backupSafety && backupStatus?.shouldShowBanner && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-primary">
                {t.backup.weeklyBannerTitle}
              </p>
              <p className="text-xs text-secondary truncate">
                {backupStatus.isOverdueWarning && backupStatus.daysSinceBackup !== null
                  ? t.backup.warningOld.replace('{n}', String(backupSafety.warnAfterDays))
                  : t.backup.weeklyBannerBody}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleQuickExportBackup}
              className="min-h-[38px] px-3 rounded-xl accent-bg text-xs font-bold flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{t.backup.exportNow}</span>
            </button>
            <button
              type="button"
              onClick={() => setBackupSafety({ dismissedBannerDateISO: todayISO })}
              aria-label={t.actions.cancel}
              className="min-w-[38px] min-h-[38px] rounded-xl text-muted hover:text-primary flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Notification Permission / Exact Alarm Reliability Notice */}
      {flags.reminders && permissionStatus === 'denied' && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-primary">
                {t.reminders.deniedBannerTitle}
              </p>
              <p className="text-xs text-secondary leading-relaxed">
                {t.reminders.deniedBannerBody}
              </p>
            </div>
          </div>
          <Link
            to="/reliability"
            className="min-h-[38px] px-3 rounded-xl bg-surface border border-subtle text-xs font-bold text-primary flex items-center shrink-0"
          >
            {t.reliability.title}
          </Link>
        </div>
      )}

      {flags.reminders && exactAlarmStatus !== 'granted' && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold text-primary">
                {t.reminders.exactAlarmBannerTitle}
              </p>
              <p className="text-xs text-secondary leading-relaxed">
                {t.reminders.exactAlarmBannerBody}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void notificationService.openExactAlarmSettings()}
            className="min-h-[38px] px-3 rounded-xl accent-bg text-xs font-bold shrink-0"
          >
            {t.reminders.exactAlarmAction}
          </button>
        </div>
      )}

      {/* First-use tip linking to Guide */}
      <FirstUseTip
        tipId="today_guide"
        message={t.guide.tips.todayGuide}
        actionTo="/guide"
        actionLabel={t.guide.title}
      />

      {/* Configurable Today Widgets wrapped in per-widget error boundaries */}
      <div className="space-y-5">
        {visibleSections.map((sec) => (
          <WidgetErrorBoundary key={sec.id} widgetId={sec.id}>
            {renderWidget(sec)}
          </WidgetErrorBoundary>
        ))}
      </div>
    </div>
  );
}
