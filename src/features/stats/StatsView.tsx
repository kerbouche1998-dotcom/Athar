import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Sparkles,
  Timer,
  TrendingUp,
} from 'lucide-react';
import { getPriorityColor, getPriorityLabel, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { StatsPeriod } from '../../types';
import { formatGregorianDate, getEffectiveTodayISO } from '../../utils/dates';
import { formatDurationHM } from '../../utils/focus';
import { computeMotivationProfile } from '../../utils/motivation';
import { computeProductivityStats, type HeatmapCell, type TimeBucket } from '../../utils/stats';

const HEATMAP_COLORS = [
  'bg-elevated border border-subtle',
  'bg-emerald-500/25 border border-emerald-500/20',
  'bg-emerald-500/50 border border-emerald-500/30',
  'bg-emerald-500/75 border border-emerald-500/40',
  'bg-emerald-600 border border-emerald-700',
];

export function StatsView() {
  const tasks = useTaskStore((s) => s.tasks);
  const history = useTaskStore((s) => s.history);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const focusSessions = useTaskStore((s) => s.focusSessions);
  const projects = useTaskStore((s) => s.projects);

  const language = useSettingsStore((s) => s.language);
  const weekStartDay = useSettingsStore((s) => s.weekStartDay);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const [period, setPeriod] = useState<StatsPeriod>('week');
  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(null);

  const todayISO = getEffectiveTodayISO(dayStartsAt);

  const stats = useMemo(
    () =>
      computeProductivityStats({
        tasks,
        history,
        routines,
        routineCompletions,
        focusSessions,
        projects,
        period,
        todayISO,
        weekStartDay,
        dayStartsAt,
        lang: language,
      }),
    [
      tasks,
      history,
      routines,
      routineCompletions,
      focusSessions,
      projects,
      period,
      todayISO,
      weekStartDay,
      dayStartsAt,
      language,
    ]
  );

  const motivation = useMemo(() => {
    if (!flags.motivation) return null;
    return computeMotivationProfile({
      tasks,
      history,
      routineCompletions,
      focusSessions,
      bestStreak: stats.bestStreak,
    });
  }, [flags.motivation, tasks, history, routineCompletions, focusSessions, stats.bestStreak]);

  const timeBucketLabel = (bucket: TimeBucket | null): string => {
    if (!bucket) return '—';
    switch (bucket) {
      case 'morning':
        return t.stats.timeMorning;
      case 'afternoon':
        return t.stats.timeAfternoon;
      case 'evening':
        return t.stats.timeEvening;
      case 'night':
        return t.stats.timeNight;
    }
  };

  const maxProjectScore = Math.max(
    1,
    ...stats.byProject.map((p) => p.completedTasks * 20 + p.focusMinutes)
  );
  const maxPriorityCount = Math.max(1, ...stats.byPriority.map((p) => p.count));

  return (
    <div className="space-y-6 pb-8">
      {/* Header & Period Selector */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <BarChart3 className="w-6 h-6 accent-text" />
            <span>{t.nav.stats}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.views.statsSubtitle}</p>
        </div>

        <div
          role="tablist"
          aria-label="Stats period"
          className="flex items-center gap-1 p-1 rounded-2xl bg-surface border border-subtle"
        >
          {(
            [
              { id: 'today', label: t.stats.periodToday },
              { id: 'week', label: t.stats.periodWeek },
              { id: 'month', label: t.stats.periodMonth },
              { id: 'year', label: t.stats.periodYear },
            ] as Array<{ id: StatsPeriod; label: string }>
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={period === item.id}
              onClick={() => setPeriod(item.id)}
              className={`min-h-[38px] px-3.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                period === item.id ? 'accent-bg' : 'text-secondary hover:text-primary'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Primary KPI Grid */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-surface border border-subtle space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t.stats.completedTasks}</span>
            <CheckCircle2 className="w-4 h-4 accent-text" />
          </div>
          <p className="text-2xl font-bold tabular-nums text-primary">{stats.completedTasks}</p>
          <p className="text-xs text-muted tabular-nums">
            {t.stats.completionRate}: {stats.completionRate}%
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-subtle space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t.stats.totalFocusTime}</span>
            <Timer className="w-4 h-4 accent-text" />
          </div>
          <p className="text-2xl font-bold tabular-nums text-primary">
            {formatDurationHM(stats.totalFocusMinutes, language)}
          </p>
          <p className="text-xs text-muted tabular-nums">
            {stats.totalFocusMinutes} {t.focus.minutesShort}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-subtle space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t.stats.routineAdherence}</span>
            <Sparkles className="w-4 h-4 accent-text" />
          </div>
          <p className="text-2xl font-bold tabular-nums text-primary">
            {stats.routineCompletionRate}%
          </p>
          <p className="text-xs text-muted tabular-nums">
            {stats.routinesDoneCount}/{stats.routinesScheduledCount}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-subtle space-y-1.5">
          <div className="flex items-center justify-between text-xs text-muted">
            <span>{t.stats.currentStreak}</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-2xl font-bold tabular-nums text-primary">
            {stats.currentStreak}{' '}
            <span className="text-xs font-semibold text-muted">{t.stats.daysUnit}</span>
          </p>
          <p className="text-xs text-muted tabular-nums">
            {t.stats.bestStreak}: {stats.bestStreak} {t.stats.daysUnit}
          </p>
        </div>
      </section>

      {/* Weekly Summary + Insights */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Weekly Summary Card */}
        <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
                <Calendar className="w-4 h-4 accent-text" />
                <span>{t.stats.weeklySummaryTitle}</span>
              </h2>
              <p className="text-xs text-muted mt-0.5">{t.stats.weeklySummarySubtitle}</p>
            </div>
            <span
              className={`text-xs font-bold tabular-nums ${
                stats.weeklySummary.deltaTasks >= 0
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {stats.weeklySummary.deltaTasks >= 0
                ? `+${stats.weeklySummary.deltaTasks}`
                : stats.weeklySummary.deltaTasks}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <div className="p-2.5 rounded-2xl bg-elevated text-center">
              <span className="text-base font-bold tabular-nums text-primary block">
                {stats.weeklySummary.tasksCompleted}
              </span>
              <span className="text-[11px] text-muted">{t.routines.modeTask}</span>
            </div>
            <div className="p-2.5 rounded-2xl bg-elevated text-center">
              <span className="text-base font-bold tabular-nums text-primary block">
                {stats.weeklySummary.routinesDone}
              </span>
              <span className="text-[11px] text-muted">{t.routines.routineLabel}</span>
            </div>
            <div className="p-2.5 rounded-2xl bg-elevated text-center">
              <span className="text-base font-bold tabular-nums text-primary block">
                {formatDurationHM(stats.weeklySummary.focusMinutes, language)}
              </span>
              <span className="text-[11px] text-muted">{t.focus.phaseFocus}</span>
            </div>
            <div className="p-2.5 rounded-2xl bg-elevated text-center">
              <span className="text-base font-bold tabular-nums text-primary block">
                {stats.weeklySummary.activeDays}/7
              </span>
              <span className="text-[11px] text-muted">{t.stats.activeDays}</span>
            </div>
          </div>
        </div>

        {/* Insights Card */}
        <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
          <h2 className="text-sm font-bold text-primary flex items-center gap-1.5">
            <TrendingUp className="w-4 h-4 accent-text" />
            <span>{t.stats.insightsTitle}</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
            <div className="p-3 rounded-2xl bg-elevated space-y-1">
              <span className="text-[11px] text-muted block">{t.stats.bestWeekday}</span>
              <span className="text-sm font-bold text-primary block truncate">
                {stats.insights.bestWeekday !== null
                  ? t.weekdays[stats.insights.bestWeekday]
                  : '—'}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-elevated space-y-1">
              <span className="text-[11px] text-muted flex items-center gap-1">
                <Clock className="w-3 h-3" />
                {t.stats.bestTimeOfDay}
              </span>
              <span className="text-sm font-bold text-primary block truncate">
                {timeBucketLabel(stats.insights.bestTimeOfDay)}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-elevated space-y-1">
              <span className="text-[11px] text-muted block">{t.stats.dailyAvg}</span>
              <span className="text-sm font-bold tabular-nums text-primary block">
                {stats.insights.dailyAverageTasks}{' '}
                <span className="text-[10px] font-normal text-muted">
                  {t.stats.tasksPerDayUnit}
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Recharts: Completed Tasks & Focus Time per Day */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
          <h2 className="text-sm font-bold text-primary">{t.stats.tasksPerDayChart}</h2>
          <div className="h-52 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height={208}>
              <BarChart data={stats.dailySeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '12px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="completedTasks"
                  name={t.stats.completedTasks}
                  fill="var(--accent)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
          <h2 className="text-sm font-bold text-primary">{t.stats.focusPerDayChart}</h2>
          <div className="h-52 w-full" dir="ltr">
            <ResponsiveContainer width="100%" height={208}>
              <AreaChart data={stats.dailySeries} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    borderRadius: '12px',
                    color: 'var(--text-primary)',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="focusMinutes"
                  name={t.stats.totalFocusTime}
                  stroke="var(--accent)"
                  fill="var(--accent-soft)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* GitHub-style Activity Heatmap */}
      <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-primary">{t.stats.heatmapTitle}</h2>
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <span>{t.stats.heatmapLess}</span>
            {HEATMAP_COLORS.map((cls, idx) => (
              <span key={idx} className={`w-3 h-3 rounded-sm ${cls}`} />
            ))}
            <span>{t.stats.heatmapMore}</span>
          </div>
        </div>

        <div className="overflow-x-auto pb-1" dir="ltr">
          <div className="flex justify-between gap-1.5 w-full min-w-[320px]">
            {stats.heatmapWeeks.map((weekCol, wIdx) => (
              <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                {weekCol.map((cell) => (
                  <button
                    key={cell.dateISO}
                    type="button"
                    onClick={() => setSelectedCell(cell)}
                    title={`${cell.dateISO}: ${cell.count} ${t.stats.activityCount}`}
                    aria-label={`${cell.dateISO}: ${cell.count} ${t.stats.activityCount}`}
                    className={`w-4 h-4 sm:w-5 sm:h-5 rounded-sm transition-transform hover:scale-110 ${HEATMAP_COLORS[cell.level]}`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>

        {selectedCell && (
          <p className="text-xs text-muted tabular-nums">
            {formatGregorianDate(selectedCell.dateISO, language)} · {selectedCell.count}{' '}
            {t.stats.activityCount}
          </p>
        )}
      </section>

      {/* Breakdowns by Project & Priority */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
          <h2 className="text-sm font-bold text-primary">{t.stats.byProject}</h2>
          {stats.byProject.length === 0 ? (
            <p className="text-xs text-muted py-4">{t.stats.noDataYet}</p>
          ) : (
            <div className="space-y-2.5">
              {stats.byProject.slice(0, 6).map((item) => {
                const score = item.completedTasks * 20 + item.focusMinutes;
                const pct = Math.max(6, Math.round((score / maxProjectScore) * 100));
                return (
                  <div key={item.projectId ?? 'none'} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-primary truncate">{item.name}</span>
                      <span className="text-muted tabular-nums shrink-0">
                        {item.completedTasks} · {formatDurationHM(item.focusMinutes, language)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-elevated overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-3">
          <h2 className="text-sm font-bold text-primary">{t.stats.byPriority}</h2>
          <div className="space-y-2.5">
            {stats.byPriority.map((item) => {
              const pct = item.count === 0 ? 0 : Math.max(6, Math.round((item.count / maxPriorityCount) * 100));
              return (
                <div key={item.priority} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-primary">
                      {getPriorityLabel(item.priority, language, priorityStyles)}
                    </span>
                    <span className="text-muted tabular-nums">{item.count}</span>
                  </div>
                  <div className="h-2 rounded-full bg-elevated overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: getPriorityColor(item.priority, priorityStyles),
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Motivation: Level & Achievements (completely hidden when Motivation is off in Settings) */}
      {flags.motivation && motivation && (
        <section className="p-4 sm:p-5 rounded-3xl bg-surface border border-subtle space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-base font-bold text-primary flex items-center gap-2">
                <Award className="w-5 h-5 accent-text" />
                <span>
                  {t.motivation.levelLabel} {motivation.level.level} ·{' '}
                  {language === 'ar' ? motivation.level.nameAr : motivation.level.nameEn}
                </span>
              </h2>
              <p className="text-xs text-muted tabular-nums">
                {motivation.nextLevel
                  ? t.motivation.nextLevelIn.replace(
                      '{xp}',
                      String(motivation.xpNeededForNext)
                    )
                  : t.motivation.maxLevel}
              </p>
            </div>
            <span className="text-sm font-bold tabular-nums accent-text">
              {motivation.totalXP} {t.motivation.xpUnit}
            </span>
          </div>

          <div className="h-2.5 rounded-full bg-elevated overflow-hidden">
            <div
              className="h-full rounded-full accent-bg transition-all duration-500"
              style={{ width: `${motivation.levelProgressPct}%` }}
            />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-primary">{t.motivation.badgesTitle}</h3>
              <span className="text-xs font-semibold text-muted tabular-nums">
                {motivation.unlockedCount}/{motivation.badges.length}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {motivation.badges.map((badge) => (
                <div
                  key={badge.id}
                  className={`p-3.5 rounded-2xl border transition-colors space-y-1.5 ${
                    badge.unlocked
                      ? 'bg-elevated/80 border-[var(--accent)]/40'
                      : 'bg-elevated/40 border-subtle opacity-75'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-primary truncate">
                      {language === 'ar' ? badge.titleAr : badge.titleEn}
                    </span>
                    {badge.unlocked ? (
                      <Award className="w-4 h-4 accent-text shrink-0" />
                    ) : (
                      <Lock className="w-3.5 h-3.5 text-muted shrink-0" />
                    )}
                  </div>
                  <p className="text-[11px] text-muted leading-snug">
                    {language === 'ar' ? badge.descAr : badge.descEn}
                  </p>
                  <p className="text-[11px] font-semibold tabular-nums text-secondary">
                    {badge.unlocked
                      ? t.motivation.unlocked
                      : `${badge.progress}/${badge.target}`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
