import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Edit3,
  Filter,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { getPriorityLabel, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { FilterGroupBy, FilterSortBy, Priority, SavedFilter } from '../../types';
import { getEffectiveTodayISO } from '../../utils/dates';
import { buildCompletionSet } from '../../utils/routines';
import {
  countSavedFilterMatches,
  filterRoutinesBySavedFilter,
  filterTasksBySavedFilter,
  groupTasksForList,
  sortSavedFilterTasks,
} from '../../utils/savedFilters';
import { RoutineRow } from '../routines/RoutineRow';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';
import { FilterBuilderSheet, FilterIconBadge } from './FilterBuilderSheet';

export function SavedFiltersView() {
  const { filterId } = useParams<{ filterId?: string }>();
  const navigate = useNavigate();

  const savedFilters = useTaskStore((s) => s.savedFilters);
  const tasks = useTaskStore((s) => s.tasks);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);
  const customFields = useTaskStore((s) => s.customFields);
  const deleteSavedFilter = useTaskStore((s) => s.deleteSavedFilter);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const todayISO = getEffectiveTodayISO(dayStartsAt);
  const completionSet = useMemo(
    () => buildCompletionSet(routineCompletions),
    [routineCompletions]
  );

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingFilter, setEditingFilter] = useState<SavedFilter | null>(null);

  const [overrideSortBy, setOverrideSortBy] = useState<FilterSortBy | null>(null);
  const [overrideGroupBy, setOverrideGroupBy] = useState<FilterGroupBy | null>(null);

  const activeFilter = filterId
    ? savedFilters.find((f) => f.id === filterId) ?? null
    : null;

  const evalCtx = useMemo(
    () => ({ todayISO, customFields }),
    [todayISO, customFields]
  );

  const priorityLabels = useMemo(
    () => ({
      1: getPriorityLabel(1 as Priority, language, priorityStyles),
      2: getPriorityLabel(2 as Priority, language, priorityStyles),
      3: getPriorityLabel(3 as Priority, language, priorityStyles),
      4: getPriorityLabel(4 as Priority, language, priorityStyles),
    }),
    [language, priorityStyles]
  );

  const matchingTasks = useMemo(() => {
    if (!activeFilter) return [];
    const base = filterTasksBySavedFilter(tasks, activeFilter, evalCtx);
    if (!overrideSortBy) return base;
    return sortSavedFilterTasks(
      base,
      {
        sortBy: overrideSortBy,
        sortFieldId: activeFilter.sortFieldId,
        sortDir: activeFilter.sortDir,
      },
      customFields
    );
  }, [activeFilter, tasks, evalCtx, overrideSortBy, customFields]);

  const matchingRoutines = useMemo(() => {
    if (!activeFilter || !flags.dailyRoutines) return [];
    return filterRoutinesBySavedFilter(routines, activeFilter, evalCtx);
  }, [activeFilter, routines, flags.dailyRoutines, evalCtx]);

  const effectiveGroupBy = overrideGroupBy ?? activeFilter?.groupBy ?? 'none';

  const groupedTasks = useMemo(() => {
    if (!activeFilter) return [];
    return groupTasksForList(matchingTasks, effectiveGroupBy, {
      groupFieldId: activeFilter.groupFieldId,
      projects,
      labels,
      customFields,
      lang: language,
      priorityLabels,
    });
  }, [
    activeFilter,
    matchingTasks,
    effectiveGroupBy,
    projects,
    labels,
    customFields,
    language,
    priorityLabels,
  ]);

  if (filterId && !activeFilter) {
    return (
      <div className="py-12 text-center space-y-3">
        <p className="text-sm text-muted">{t.savedFilters.emptyResults}</p>
        <Link
          to="/filters"
          className="inline-flex min-h-[44px] items-center px-4 rounded-xl accent-soft-bg text-sm font-semibold"
        >
          {t.savedFilters.title}
        </Link>
      </div>
    );
  }

  // Detail screen for a single Saved Filter
  if (activeFilter) {
    const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
    const totalMatches = matchingTasks.length + matchingRoutines.length;

    return (
      <div className="space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              to="/filters"
              aria-label={t.actions.back}
              className="min-w-[44px] min-h-[44px] rounded-xl bg-surface border border-subtle flex items-center justify-center text-secondary hover:text-primary shrink-0"
            >
              <BackIcon className="w-4 h-4" />
            </Link>
            <span
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: `${activeFilter.color}1f` }}
            >
              <FilterIconBadge
                icon={activeFilter.icon}
                color={activeFilter.color}
                className="w-5 h-5"
              />
            </span>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-primary truncate">
                {activeFilter.name}
              </h1>
              <p className="text-xs text-muted tabular-nums">
                {totalMatches} {t.search.resultsCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingFilter(activeFilter);
                setBuilderOpen(true);
              }}
              className="min-h-[42px] px-3.5 rounded-xl bg-surface border border-subtle text-xs font-semibold text-primary flex items-center gap-1.5"
            >
              <Edit3 className="w-4 h-4 accent-text" />
              <span>{t.actions.edit}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await deleteSavedFilter(activeFilter.id);
                navigate('/filters');
              }}
              aria-label={t.actions.delete}
              className="min-w-[42px] min-h-[42px] rounded-xl bg-surface border border-subtle text-rose-500 flex items-center justify-center"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Quick Sort & Group Bar */}
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-surface border border-subtle">
          <label className="flex items-center gap-1.5 text-xs text-muted">
            <span>{t.customFields.sortBy}:</span>
            <select
              value={overrideSortBy ?? activeFilter.sortBy}
              onChange={(e) => setOverrideSortBy(e.target.value as FilterSortBy)}
              className="min-h-[36px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="order">{language === 'ar' ? 'الترتيب الافتراضي' : 'Manual'}</option>
              <option value="dueDate">{t.taskDetail.dueDate}</option>
              <option value="priority">{t.taskDetail.priority}</option>
              <option value="title">{language === 'ar' ? 'العنوان' : 'Title'}</option>
              <option value="createdAt">{language === 'ar' ? 'تاريخ الإنشاء' : 'Created'}</option>
              {flags.customFields && customFields.length > 0 && (
                <option value="customField">{t.savedFilters.fields.customField}</option>
              )}
            </select>
          </label>

          <label className="flex items-center gap-1.5 text-xs text-muted">
            <span>{t.customFields.groupBy}:</span>
            <select
              value={effectiveGroupBy}
              onChange={(e) => setOverrideGroupBy(e.target.value as FilterGroupBy)}
              className="min-h-[36px] px-2.5 rounded-lg bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="none">{t.savedFilters.groupNone}</option>
              <option value="dueDate">{t.taskDetail.dueDate}</option>
              <option value="priority">{t.taskDetail.priority}</option>
              <option value="project">{t.taskDetail.project}</option>
              <option value="label">{t.taskDetail.labels}</option>
              {flags.customFields && customFields.length > 0 && (
                <option value="customField">{t.savedFilters.fields.customField}</option>
              )}
            </select>
          </label>
        </div>

        {/* Matching Routines */}
        {matchingRoutines.length > 0 && (
          <section className="space-y-2">
            <h2 className="text-xs font-bold text-muted flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 accent-text" />
              <span>{t.savedFilters.matchingRoutines}</span>
              <span className="tabular-nums">({matchingRoutines.length})</span>
            </h2>
            <div className="space-y-2">
              {matchingRoutines.map((routine) => (
                <RoutineRow
                  key={routine.id}
                  routine={routine}
                  dateISO={todayISO}
                  effectiveTodayISO={todayISO}
                  completionSet={completionSet}
                />
              ))}
            </div>
          </section>
        )}

        {/* Matching Tasks */}
        {matchingTasks.length === 0 && matchingRoutines.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-3xl bg-surface border border-subtle text-sm text-muted">
            {t.savedFilters.emptyResults}
          </div>
        ) : (
          <div className="space-y-5">
            {groupedTasks.map((grp) => (
              <section key={grp.key} className="space-y-2">
                {grp.label && (
                  <h2 className="text-xs font-bold text-muted flex items-center gap-1.5">
                    <span>{grp.label}</span>
                    <span className="tabular-nums">({grp.tasks.length})</span>
                  </h2>
                )}
                <VirtualizedTaskList tasks={grp.tasks} />
              </section>
            ))}
          </div>
        )}

        <FilterBuilderSheet
          open={builderOpen}
          onClose={() => setBuilderOpen(false)}
          editingFilter={editingFilter}
        />
      </div>
    );
  }

  // Index screen listing all Saved Filters
  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
            <Filter className="w-6 h-6 accent-text" />
            <span>{t.savedFilters.title}</span>
          </h1>
          <p className="text-sm text-muted mt-0.5">{t.savedFilters.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingFilter(null);
            setBuilderOpen(true);
          }}
          className="min-h-[44px] px-4 rounded-xl accent-bg text-sm font-bold flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>{t.savedFilters.newFilter}</span>
        </button>
      </header>

      {savedFilters.length === 0 ? (
        <div className="py-14 px-6 text-center rounded-3xl bg-surface border border-subtle space-y-3">
          <Filter className="w-10 h-10 mx-auto accent-text opacity-80" />
          <p className="text-sm text-muted">{t.savedFilters.emptyList}</p>
          <button
            type="button"
            onClick={() => {
              setEditingFilter(null);
              setBuilderOpen(true);
            }}
            className="min-h-[44px] px-4 rounded-xl accent-soft-bg text-sm font-semibold"
          >
            + {t.savedFilters.newFilter}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {savedFilters.map((flt) => {
            const count = countSavedFilterMatches(tasks, routines, flt, evalCtx);
            return (
              <div
                key={flt.id}
                className="p-4 rounded-2xl bg-surface border border-subtle flex items-center justify-between gap-3 hover:border-[var(--accent)] transition-colors"
              >
                <Link
                  to={`/filters/${flt.id}`}
                  className="flex items-center gap-3 min-w-0 flex-1"
                >
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: `${flt.color}1a` }}
                  >
                    <FilterIconBadge icon={flt.icon} color={flt.color} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-primary truncate">{flt.name}</span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-elevated text-secondary tabular-nums">
                        {count}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted mt-0.5 truncate">
                      {flt.groups.length} {t.savedFilters.groupLabel} · {flt.rootOperator}
                      {flt.showOnToday ? ` · ${t.nav.today}` : ''}
                    </p>
                  </div>
                </Link>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingFilter(flt);
                      setBuilderOpen(true);
                    }}
                    aria-label={`${t.actions.edit} ${flt.name}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-muted hover:text-primary hover:bg-elevated"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSavedFilter(flt.id)}
                    aria-label={`${t.actions.delete} ${flt.name}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-muted hover:text-rose-500 hover:bg-elevated"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <FilterBuilderSheet
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        editingFilter={editingFilter}
        onSaved={(saved) => {
          if (!editingFilter) {
            navigate(`/filters/${saved.id}`);
          }
        }}
      />
    </div>
  );
}
