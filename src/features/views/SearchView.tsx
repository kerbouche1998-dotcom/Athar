import { useMemo, useState } from 'react';
import { Search as SearchIcon, Sparkles } from 'lucide-react';
import { getPriorityLabel, getT } from '../../i18n/translations';
import { useSettingsStore } from '../../store/useSettingsStore';
import { useTaskStore } from '../../store/useTaskStore';
import type { FilterGroupBy, FilterSortBy, Priority } from '../../types';
import { matchesCustomFieldCondition } from '../../utils/customFields';
import { getEffectiveTodayISO } from '../../utils/dates';
import { buildCompletionSet } from '../../utils/routines';
import { groupTasksForList, sortSavedFilterTasks } from '../../utils/savedFilters';
import { filterTasks } from '../../utils/taskFilters';
import { RoutineRow } from '../routines/RoutineRow';
import { VirtualizedTaskList } from '../tasks/VirtualizedTaskList';

export function SearchView() {
  const tasks = useTaskStore((s) => s.tasks);
  const routines = useTaskStore((s) => s.routines);
  const routineCompletions = useTaskStore((s) => s.routineCompletions);
  const projects = useTaskStore((s) => s.projects);
  const labels = useTaskStore((s) => s.labels);
  const customFields = useTaskStore((s) => s.customFields);

  const language = useSettingsStore((s) => s.language);
  const dayStartsAt = useSettingsStore((s) => s.dayStartsAt);
  const priorityStyles = useSettingsStore((s) => s.priorityStyles);
  const flags = useSettingsStore((s) => s.featureFlags);
  const t = getT(language);

  const effectiveToday = getEffectiveTodayISO(dayStartsAt);

  const [query, setQuery] = useState('');
  const [priority, setPriority] = useState<Priority | null>(null);
  const [projectId, setProjectId] = useState<string | null>(null);
  const [labelId, setLabelId] = useState<string | null>(null);
  const [includeCompleted, setIncludeCompleted] = useState(true);

  const [cfFilterId, setCfFilterId] = useState<string>('');
  const [cfFilterValue, setCfFilterValue] = useState<string>('');
  const [sortBy, setSortBy] = useState<FilterSortBy>('order');
  const [sortFieldId, setSortFieldId] = useState<string>('');
  const [groupBy, setGroupBy] = useState<FilterGroupBy>('none');
  const [groupFieldId, setGroupFieldId] = useState<string>('');

  const labelMap = useMemo(() => {
    const map: Record<string, string> = {};
    labels.forEach((l) => {
      map[l.id] = l.name;
    });
    return map;
  }, [labels]);

  const completionSet = useMemo(
    () => buildCompletionSet(routineCompletions),
    [routineCompletions]
  );

  const selectedCf = customFields.find((f) => f.id === cfFilterId) ?? null;

  const results = useMemo(() => {
    let list = filterTasks(
      tasks,
      { query, priority, projectId, labelId, includeCompleted },
      labelMap
    );

    if (flags.customFields && selectedCf) {
      list = list.filter((tk) => {
        const val = tk.customFields?.[selectedCf.id];
        if (!cfFilterValue.trim()) {
          return matchesCustomFieldCondition(selectedCf, val, 'is_set', null);
        }
        if (selectedCf.type === 'checkbox') {
          return matchesCustomFieldCondition(selectedCf, val, 'is', cfFilterValue === 'true');
        }
        if (selectedCf.type === 'single_select') {
          return matchesCustomFieldCondition(selectedCf, val, 'is', cfFilterValue);
        }
        if (selectedCf.type === 'multi_select') {
          return matchesCustomFieldCondition(selectedCf, val, 'includes', cfFilterValue);
        }
        if (selectedCf.type === 'number' || selectedCf.type === 'rating') {
          return matchesCustomFieldCondition(selectedCf, val, 'equals', Number(cfFilterValue));
        }
        return matchesCustomFieldCondition(selectedCf, val, 'contains', cfFilterValue);
      });
    }

    if (sortBy !== 'order') {
      list = sortSavedFilterTasks(
        list,
        {
          sortBy,
          sortFieldId: sortBy === 'customField' ? sortFieldId || customFields[0]?.id : null,
          sortDir: 'asc',
        },
        customFields
      );
    }

    return list;
  }, [
    tasks,
    query,
    priority,
    projectId,
    labelId,
    includeCompleted,
    labelMap,
    flags.customFields,
    selectedCf,
    cfFilterValue,
    sortBy,
    sortFieldId,
    customFields,
  ]);

  const priorityLabels = useMemo(
    () => ({
      1: getPriorityLabel(1 as Priority, language, priorityStyles),
      2: getPriorityLabel(2 as Priority, language, priorityStyles),
      3: getPriorityLabel(3 as Priority, language, priorityStyles),
      4: getPriorityLabel(4 as Priority, language, priorityStyles),
    }),
    [language, priorityStyles]
  );

  const groupedResults = useMemo(
    () =>
      groupTasksForList(results, groupBy, {
        groupFieldId: groupFieldId || customFields[0]?.id,
        projects,
        labels,
        customFields,
        lang: language,
        priorityLabels,
      }),
    [results, groupBy, groupFieldId, projects, labels, customFields, language, priorityLabels]
  );

  const matchingRoutines = useMemo(() => {
    if (!flags.dailyRoutines || selectedCf) return [];
    const q = query.trim().toLowerCase();
    return routines.filter((r) => {
      if (priority !== null && r.priority !== priority) return false;
      if (projectId !== null && r.projectId !== projectId) return false;
      if (labelId !== null && !r.labelIds.includes(labelId)) return false;
      if (q) {
        const lblText = r.labelIds
          .map((id) => labelMap[id] ?? '')
          .join(' ')
          .toLowerCase();
        const hay = `${r.title} ${r.notes} ${lblText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [routines, flags.dailyRoutines, selectedCf, query, priority, projectId, labelId, labelMap]);

  const totalResults = results.length + matchingRoutines.length;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-primary flex items-center gap-2">
          <SearchIcon className="w-6 h-6 accent-text" />
          <span>{t.nav.search}</span>
        </h1>
        <p className="text-sm text-muted mt-0.5">{t.views.searchSubtitle}</p>
      </header>

      <div className="space-y-3 p-4 rounded-2xl bg-surface border border-subtle">
        <div className="relative">
          <SearchIcon className="w-4 h-4 text-muted absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.search.placeholder}
            className="w-full min-h-[46px] ps-10 pe-4 rounded-xl bg-elevated border border-subtle text-sm text-primary focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <select
            value={priority ?? ''}
            onChange={(e) => setPriority(e.target.value ? (Number(e.target.value) as Priority) : null)}
            aria-label={t.taskDetail.priority}
            className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
          >
            <option value="">{t.search.allPriorities}</option>
            {([1, 2, 3, 4] as Priority[]).map((p) => (
              <option key={p} value={p}>
                {getPriorityLabel(p, language, priorityStyles)}
              </option>
            ))}
          </select>

          <select
            value={projectId ?? ''}
            onChange={(e) => setProjectId(e.target.value || null)}
            aria-label={t.taskDetail.project}
            className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
          >
            <option value="">{t.search.allProjects}</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={labelId ?? ''}
            onChange={(e) => setLabelId(e.target.value || null)}
            aria-label={t.taskDetail.labels}
            className="min-h-[42px] px-3 rounded-xl bg-elevated border border-subtle text-xs text-primary"
          >
            <option value="">{t.taskDetail.labels}</option>
            {labels.map((l) => (
              <option key={l.id} value={l.id}>
                @{l.name}
              </option>
            ))}
          </select>
        </div>

        {/* Custom Field Filter, Sort & Group */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {flags.customFields && customFields.length > 0 && (
            <div className="flex items-center gap-1.5">
              <select
                value={cfFilterId}
                onChange={(e) => {
                  setCfFilterId(e.target.value);
                  setCfFilterValue('');
                }}
                aria-label={t.customFields.filterByField}
                className="flex-1 min-h-[40px] px-2.5 rounded-xl bg-elevated border border-subtle text-xs text-primary"
              >
                <option value="">{t.customFields.filterByField}</option>
                {customFields.map((cf) => (
                  <option key={cf.id} value={cf.id}>
                    {cf.name}
                  </option>
                ))}
              </select>
              {selectedCf && (selectedCf.type === 'single_select' || selectedCf.type === 'multi_select') && (
                <select
                  value={cfFilterValue}
                  onChange={(e) => setCfFilterValue(e.target.value)}
                  className="w-28 min-h-[40px] px-2 rounded-xl bg-elevated border border-subtle text-xs text-primary"
                >
                  <option value="">{language === 'ar' ? 'الكل' : 'Any'}</option>
                  {selectedCf.options.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </select>
              )}
              {selectedCf && selectedCf.type === 'checkbox' && (
                <select
                  value={cfFilterValue}
                  onChange={(e) => setCfFilterValue(e.target.value)}
                  className="w-24 min-h-[40px] px-2 rounded-xl bg-elevated border border-subtle text-xs text-primary"
                >
                  <option value="">{language === 'ar' ? 'الكل' : 'Any'}</option>
                  <option value="true">{language === 'ar' ? 'نعم' : 'Yes'}</option>
                  <option value="false">{language === 'ar' ? 'لا' : 'No'}</option>
                </select>
              )}
              {selectedCf &&
                selectedCf.type !== 'single_select' &&
                selectedCf.type !== 'multi_select' &&
                selectedCf.type !== 'checkbox' && (
                  <input
                    type="text"
                    value={cfFilterValue}
                    onChange={(e) => setCfFilterValue(e.target.value)}
                    placeholder="..."
                    className="w-24 min-h-[40px] px-2 rounded-xl bg-elevated border border-subtle text-xs text-primary"
                  />
                )}
            </div>
          )}

          <div className="flex items-center gap-1.5">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as FilterSortBy)}
              aria-label={t.customFields.sortBy}
              className="flex-1 min-h-[40px] px-2.5 rounded-xl bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="order">{t.customFields.sortBy}: {language === 'ar' ? 'افتراضي' : 'Default'}</option>
              <option value="dueDate">{t.taskDetail.dueDate}</option>
              <option value="priority">{t.taskDetail.priority}</option>
              <option value="title">{language === 'ar' ? 'العنوان' : 'Title'}</option>
              {flags.customFields && customFields.length > 0 && (
                <option value="customField">{t.savedFilters.fields.customField}</option>
              )}
            </select>
            {sortBy === 'customField' && customFields.length > 0 && (
              <select
                value={sortFieldId || customFields[0].id}
                onChange={(e) => setSortFieldId(e.target.value)}
                className="w-28 min-h-[40px] px-2 rounded-xl bg-elevated border border-subtle text-xs text-primary"
              >
                {customFields.map((cf) => (
                  <option key={cf.id} value={cf.id}>
                    {cf.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={groupBy}
              onChange={(e) => setGroupBy(e.target.value as FilterGroupBy)}
              aria-label={t.customFields.groupBy}
              className="flex-1 min-h-[40px] px-2.5 rounded-xl bg-elevated border border-subtle text-xs text-primary"
            >
              <option value="none">{t.customFields.groupBy}: {t.savedFilters.groupNone}</option>
              <option value="dueDate">{t.taskDetail.dueDate}</option>
              <option value="priority">{t.taskDetail.priority}</option>
              <option value="project">{t.taskDetail.project}</option>
              <option value="label">{t.taskDetail.labels}</option>
              {flags.customFields && customFields.length > 0 && (
                <option value="customField">{t.savedFilters.fields.customField}</option>
              )}
            </select>
            {groupBy === 'customField' && customFields.length > 0 && (
              <select
                value={groupFieldId || customFields[0].id}
                onChange={(e) => setGroupFieldId(e.target.value)}
                className="w-28 min-h-[40px] px-2 rounded-xl bg-elevated border border-subtle text-xs text-primary"
              >
                {customFields.map((cf) => (
                  <option key={cf.id} value={cf.id}>
                    {cf.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 text-xs text-secondary cursor-pointer min-h-[36px]">
            <input
              type="checkbox"
              checked={includeCompleted}
              onChange={(e) => setIncludeCompleted(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>{t.search.includeCompleted}</span>
          </label>
          <span className="text-xs text-muted tabular-nums">
            {totalResults} {t.search.resultsCount}
          </span>
        </div>
      </div>

      {matchingRoutines.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-xs font-bold text-muted flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 accent-text" />
            <span>{t.routines.sectionTitle}</span>
            <span className="tabular-nums">({matchingRoutines.length})</span>
          </h2>
          <div className="space-y-2">
            {matchingRoutines.map((routine) => (
              <RoutineRow
                key={routine.id}
                routine={routine}
                dateISO={effectiveToday}
                effectiveTodayISO={effectiveToday}
                completionSet={completionSet}
              />
            ))}
          </div>
        </section>
      )}

      {groupBy === 'none' ? (
        <VirtualizedTaskList
          tasks={results}
          emptyMessage={matchingRoutines.length === 0 ? t.empty.search : undefined}
        />
      ) : results.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted">{t.empty.search}</div>
      ) : (
        <div className="space-y-5">
          {groupedResults.map((grp) => (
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
    </div>
  );
}
