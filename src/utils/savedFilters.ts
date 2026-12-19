import type {
  CustomFieldDefinition,
  FilterCondition,
  FilterGroup,
  Label,
  Language,
  Project,
  Routine,
  SavedFilter,
  Task,
} from '../types';
import {
  compareTaskCustomFieldValues,
  getCustomFieldGroupKey,
  matchesCustomFieldCondition,
} from './customFields';
import { addDaysISO, getTodayISO } from './dates';

export interface FilterEvaluationContext {
  todayISO?: string;
  customFields: CustomFieldDefinition[];
}

export function evaluateTaskCondition(
  task: Task,
  cond: FilterCondition,
  ctx: FilterEvaluationContext
): boolean {
  const todayISO = ctx.todayISO ?? getTodayISO();

  switch (cond.field) {
    case 'project': {
      const target = cond.value === '' || cond.value === undefined ? null : String(cond.value);
      const matches = (task.projectId ?? null) === target;
      return cond.operator === 'is_not' ? !matches : matches;
    }

    case 'label': {
      const lblId = String(cond.value ?? '');
      if (!lblId) return true;
      const has = task.labelIds.includes(lblId);
      return cond.operator === 'excludes' || cond.operator === 'is_not' ? !has : has;
    }

    case 'priority': {
      const p = Number(cond.value ?? 4);
      if (cond.operator === 'lte') return task.priority <= p;
      if (cond.operator === 'gte') return task.priority >= p;
      if (cond.operator === 'is_not') return task.priority !== p;
      return task.priority === p;
    }

    case 'status': {
      const target = String(cond.value ?? 'active');
      const matches = task.status === target;
      return cond.operator === 'is_not' ? !matches : matches;
    }

    case 'dueDate': {
      const mode = cond.dueDateMode ?? 'today';
      if (mode === 'no_date') return task.dueDate === null;
      if (!task.dueDate) return false;
      if (mode === 'today') return task.dueDate === todayISO;
      if (mode === 'overdue') {
        return task.dueDate < todayISO && task.status === 'active';
      }
      if (mode === 'next_7_days') {
        const end = addDaysISO(todayISO, 6);
        return task.dueDate >= todayISO && task.dueDate <= end;
      }
      if (mode === 'custom_range') {
        const afterFrom = cond.dateFrom ? task.dueDate >= cond.dateFrom : true;
        const beforeTo = cond.dateTo ? task.dueDate <= cond.dateTo : true;
        return afterFrom && beforeTo;
      }
      return true;
    }

    case 'hasReminder': {
      const expected = cond.value === true || cond.value === 'true';
      const has = task.reminders.length > 0;
      return expected ? has : !has;
    }

    case 'hasSubtasks': {
      const expected = cond.value === true || cond.value === 'true';
      const has = task.subtasks.length > 0;
      return expected ? has : !has;
    }

    case 'estimatedDuration': {
      if (cond.operator === 'none') return task.estimatedMinutes === null;
      if (task.estimatedMinutes === null) return false;
      const target = Number(cond.value ?? 30);
      if (cond.operator === 'lte') return task.estimatedMinutes <= target;
      if (cond.operator === 'gte') return task.estimatedMinutes >= target;
      return task.estimatedMinutes === target;
    }

    case 'isRoutine': {
      const expected = cond.value === true || cond.value === 'true';
      // Tasks themselves are not Daily Routines (unless expected is false)
      return !expected;
    }

    case 'customField': {
      const field = ctx.customFields.find((f) => f.id === cond.customFieldId);
      if (!field) return false;
      return matchesCustomFieldCondition(
        field,
        task.customFields?.[field.id],
        cond.operator,
        cond.value
      );
    }
  }
}

export function evaluateRoutineCondition(
  routine: Routine,
  cond: FilterCondition,
  ctx: FilterEvaluationContext
): boolean {
  const todayISO = ctx.todayISO ?? getTodayISO();

  switch (cond.field) {
    case 'isRoutine': {
      const expected = cond.value === true || cond.value === 'true';
      return expected;
    }
    case 'project': {
      const target = cond.value === '' || cond.value === undefined ? null : String(cond.value);
      const matches = (routine.projectId ?? null) === target;
      return cond.operator === 'is_not' ? !matches : matches;
    }
    case 'label': {
      const lblId = String(cond.value ?? '');
      if (!lblId) return true;
      const has = routine.labelIds.includes(lblId);
      return cond.operator === 'excludes' || cond.operator === 'is_not' ? !has : has;
    }
    case 'priority': {
      const p = Number(cond.value ?? 4);
      if (cond.operator === 'lte') return routine.priority <= p;
      if (cond.operator === 'gte') return routine.priority >= p;
      if (cond.operator === 'is_not') return routine.priority !== p;
      return routine.priority === p;
    }
    case 'status': {
      const target = String(cond.value ?? 'active');
      if (target === 'archived') return routine.archived;
      if (target === 'active') return !routine.archived;
      return false;
    }
    case 'hasReminder': {
      const expected = cond.value === true || cond.value === 'true';
      const has = routine.reminderOffsetMinutes !== null;
      return expected ? has : !has;
    }
    case 'dueDate': {
      const mode = cond.dueDateMode ?? 'today';
      if (mode === 'today') {
        const withinStart = routine.startDate <= todayISO;
        const withinEnd = !routine.endDate || routine.endDate >= todayISO;
        return !routine.archived && withinStart && withinEnd;
      }
      return false;
    }
    case 'hasSubtasks':
    case 'estimatedDuration':
    case 'customField':
      return false;
  }
}

function evaluateGroup<T>(
  item: T,
  group: FilterGroup,
  evalCond: (item: T, cond: FilterCondition) => boolean
): boolean {
  if (group.conditions.length === 0) return true;
  if (group.operator === 'OR') {
    return group.conditions.some((c) => evalCond(item, c));
  }
  return group.conditions.every((c) => evalCond(item, c));
}

function groupExplicitlyTargetsRoutines(group: FilterGroup): boolean {
  return group.conditions.some(
    (c) => c.field === 'isRoutine' && (c.value === true || c.value === 'true')
  );
}

export function filterTasksBySavedFilter(
  tasks: Task[],
  filter: SavedFilter,
  ctx: FilterEvaluationContext
): Task[] {
  const activeGroups = filter.groups.filter((g) => g.conditions.length > 0);
  const matching = tasks.filter((task) => {
    if (activeGroups.length === 0) return task.status !== 'archived';
    const hasStatusCondition = activeGroups.some((g) =>
      g.conditions.some((c) => c.field === 'status')
    );
    if (!hasStatusCondition && task.status === 'archived') return false;

    if (filter.rootOperator === 'OR') {
      return activeGroups.some((g) =>
        evaluateGroup(task, g, (item, c) => evaluateTaskCondition(item, c, ctx))
      );
    }
    return activeGroups.every((g) =>
      evaluateGroup(task, g, (item, c) => evaluateTaskCondition(item, c, ctx))
    );
  });

  return sortSavedFilterTasks(matching, filter, ctx.customFields);
}

export function filterRoutinesBySavedFilter(
  routines: Routine[],
  filter: SavedFilter,
  ctx: FilterEvaluationContext
): Routine[] {
  const activeGroups = filter.groups.filter((g) => g.conditions.length > 0);
  if (activeGroups.length === 0) return [];
  const wantsRoutines = activeGroups.some((g) => groupExplicitlyTargetsRoutines(g));
  if (!wantsRoutines) return [];

  return routines.filter((routine) => {
    if (filter.rootOperator === 'OR') {
      return activeGroups.some((g) =>
        groupExplicitlyTargetsRoutines(g) &&
        evaluateGroup(routine, g, (item, c) => evaluateRoutineCondition(item, c, ctx))
      );
    }
    return activeGroups.every((g) =>
      evaluateGroup(routine, g, (item, c) => evaluateRoutineCondition(item, c, ctx))
    );
  });
}

export function countSavedFilterMatches(
  tasks: Task[],
  routines: Routine[],
  filter: SavedFilter,
  ctx: FilterEvaluationContext
): number {
  const tCount = filterTasksBySavedFilter(tasks, filter, ctx).length;
  const rCount = filterRoutinesBySavedFilter(routines, filter, ctx).length;
  return tCount + rCount;
}

export function sortSavedFilterTasks(
  tasks: Task[],
  filter: Pick<SavedFilter, 'sortBy' | 'sortFieldId' | 'sortDir'>,
  customFields: CustomFieldDefinition[]
): Task[] {
  const dir = filter.sortDir === 'desc' ? -1 : 1;
  const customField =
    filter.sortBy === 'customField' && filter.sortFieldId
      ? customFields.find((f) => f.id === filter.sortFieldId)
      : undefined;

  return [...tasks].sort((a, b) => {
    let cmp = 0;
    if (customField) {
      cmp = compareTaskCustomFieldValues(a, b, customField);
    } else if (filter.sortBy === 'dueDate') {
      if (!a.dueDate && !b.dueDate) cmp = 0;
      else if (!a.dueDate) return 1;
      else if (!b.dueDate) return -1;
      else cmp = a.dueDate.localeCompare(b.dueDate);
    } else if (filter.sortBy === 'priority') {
      cmp = a.priority - b.priority;
    } else if (filter.sortBy === 'title') {
      cmp = a.title.localeCompare(b.title);
    } else if (filter.sortBy === 'createdAt') {
      cmp = a.createdAt.localeCompare(b.createdAt);
    } else {
      cmp = a.order - b.order;
    }

    if (cmp !== 0) return cmp * dir;
    return a.order - b.order;
  });
}

export function groupTasksForList(
  tasks: Task[],
  groupBy: SavedFilter['groupBy'],
  options: {
    groupFieldId?: string | null;
    projects: Project[];
    labels: Label[];
    customFields: CustomFieldDefinition[];
    lang: Language;
    priorityLabels: Record<1 | 2 | 3 | 4, string>;
  }
): Array<{ key: string; label: string; tasks: Task[] }> {
  if (groupBy === 'none') {
    return [{ key: 'all', label: '', tasks }];
  }

  const buckets = new Map<string, { label: string; tasks: Task[] }>();
  const push = (key: string, label: string, task: Task) => {
    const existing = buckets.get(key);
    if (existing) {
      existing.tasks.push(task);
    } else {
      buckets.set(key, { label, tasks: [task] });
    }
  };

  const projectMap = new Map(options.projects.map((p) => [p.id, p]));
  const labelMap = new Map(options.labels.map((l) => [l.id, l]));
  const customField =
    groupBy === 'customField' && options.groupFieldId
      ? options.customFields.find((f) => f.id === options.groupFieldId)
      : undefined;

  for (const task of tasks) {
    if (groupBy === 'priority') {
      push(String(task.priority), options.priorityLabels[task.priority], task);
    } else if (groupBy === 'dueDate') {
      const key = task.dueDate ?? '__no_date__';
      const label =
        task.dueDate ?? (options.lang === 'ar' ? 'بدون تاريخ' : 'No date');
      push(key, label, task);
    } else if (groupBy === 'project') {
      const proj = task.projectId ? projectMap.get(task.projectId) : null;
      push(
        proj?.id ?? '__inbox__',
        proj?.name ?? (options.lang === 'ar' ? 'الوارد' : 'Inbox'),
        task
      );
    } else if (groupBy === 'label') {
      if (task.labelIds.length === 0) {
        push('__no_label__', options.lang === 'ar' ? 'بدون وسم' : 'No label', task);
      } else {
        const firstId = task.labelIds[0];
        const lbl = labelMap.get(firstId);
        push(firstId, lbl ? `@${lbl.name}` : firstId, task);
      }
    } else if (groupBy === 'customField' && customField) {
      const gk = getCustomFieldGroupKey(task, customField, options.lang);
      push(gk.key, gk.label, task);
    } else {
      push('all', '', task);
    }
  }

  return Array.from(buckets.entries()).map(([key, val]) => ({
    key,
    label: val.label,
    tasks: val.tasks,
  }));
}
