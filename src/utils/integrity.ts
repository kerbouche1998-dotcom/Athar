import type {
  AppSettings,
  CountdownItem,
  CustomFieldDefinition,
  DailyLog,
  Label,
  Project,
  ProjectSection,
  Routine,
  RoutineCompletion,
  SavedFilter,
  SubtaskNode,
  Task,
} from '../types';
import { isValidDateISO } from './dates';

export interface IntegrityDataset {
  tasks: Task[];
  projects: Project[];
  sections: ProjectSection[];
  labels: Label[];
  routines: Routine[];
  routineCompletions: RoutineCompletion[];
  dailyLogs: DailyLog[];
  customFields: CustomFieldDefinition[];
  savedFilters: SavedFilter[];
  countdowns: CountdownItem[];
}

export interface IntegrityIssue {
  id: string;
  category:
    | 'orphan_subtask'
    | 'missing_project'
    | 'missing_section'
    | 'missing_label'
    | 'orphan_routine_completion'
    | 'invalid_date'
    | 'duplicate_id'
    | 'broken_filter_ref'
    | 'broken_layout_ref';
  count: number;
  labelAr: string;
  labelEn: string;
  details: string[];
}

export interface IntegrityReport {
  checkedAt: string;
  totalIssues: number;
  issues: IntegrityIssue[];
}

function inspectSubtaskTree(
  nodes: SubtaskNode[] | undefined,
  seenSubIds: Set<string>
): { issues: number; cleaned: SubtaskNode[] } {
  if (!Array.isArray(nodes)) {
    return { issues: 1, cleaned: [] };
  }
  let issues = 0;
  const cleaned: SubtaskNode[] = [];
  for (const node of nodes) {
    if (!node || typeof node !== 'object' || typeof node.title !== 'string') {
      issues += 1;
      continue;
    }
    let nextId = typeof node.id === 'string' && node.id.trim() ? node.id : `sub_fix_${seenSubIds.size + 1}`;
    if (seenSubIds.has(nextId)) {
      issues += 1;
      nextId = `${nextId}_dup_${seenSubIds.size + 1}`;
    }
    seenSubIds.add(nextId);

    const hasValidChildren = Array.isArray(node.children);
    if (!hasValidChildren) issues += 1;
    const childResult = inspectSubtaskTree(hasValidChildren ? node.children : [], seenSubIds);
    issues += childResult.issues;

    cleaned.push({
      id: nextId,
      title: node.title.trim() || '—',
      completed: Boolean(node.completed),
      children: childResult.cleaned,
    });
  }
  return { issues, cleaned };
}

function countDuplicateIds(items: Array<{ id: string }>): string[] {
  const seen = new Set<string>();
  const dups: string[] = [];
  for (const item of items) {
    if (seen.has(item.id)) dups.push(item.id);
    seen.add(item.id);
  }
  return dups;
}

export function checkDataIntegrity(
  dataset: IntegrityDataset,
  settings: Pick<AppSettings, 'todaySections' | 'newTaskDefaults'>
): IntegrityReport {
  const issues: IntegrityIssue[] = [];

  const projectIds = new Set(dataset.projects.map((p) => p.id));
  const sectionIds = new Set(dataset.sections.map((s) => s.id));
  const labelIds = new Set(dataset.labels.map((l) => l.id));
  const routineIds = new Set(dataset.routines.map((r) => r.id));
  const filterIds = new Set(dataset.savedFilters.map((f) => f.id));
  const fieldIds = new Set(dataset.customFields.map((f) => f.id));
  const taskIds = new Set(dataset.tasks.map((t) => t.id));

  // 1. Orphan/malformed/duplicate subtasks
  let subtaskIssueCount = 0;
  const subtaskDetails: string[] = [];
  for (const task of dataset.tasks) {
    const seen = new Set<string>();
    const res = inspectSubtaskTree(task.subtasks, seen);
    if (res.issues > 0) {
      subtaskIssueCount += res.issues;
      if (subtaskDetails.length < 5) subtaskDetails.push(task.title || task.id);
    }
  }
  if (subtaskIssueCount > 0) {
    issues.push({
      id: 'orphan_subtask',
      category: 'orphan_subtask',
      count: subtaskIssueCount,
      labelAr: 'مهام فرعية يتيمة أو غير صالحة',
      labelEn: 'Orphan or malformed subtasks',
      details: subtaskDetails,
    });
  }

  // 2. Tasks / routines pointing to missing projects
  const missingProjTasks = dataset.tasks.filter(
    (t) => t.projectId !== null && !projectIds.has(t.projectId)
  );
  const missingProjRoutines = dataset.routines.filter(
    (r) => r.projectId !== null && !projectIds.has(r.projectId)
  );
  if (missingProjTasks.length + missingProjRoutines.length > 0) {
    issues.push({
      id: 'missing_project',
      category: 'missing_project',
      count: missingProjTasks.length + missingProjRoutines.length,
      labelAr: 'مهام أو روتين يشير إلى مشاريع محذوفة',
      labelEn: 'Tasks or routines pointing to missing projects',
      details: [
        ...missingProjTasks.slice(0, 3).map((t) => t.title || t.id),
        ...missingProjRoutines.slice(0, 2).map((r) => r.title || r.id),
      ],
    });
  }

  // 3. Tasks pointing to missing sections / invalid board columns
  const missingSectionTasks = dataset.tasks.filter(
    (t) => t.sectionId !== null && !sectionIds.has(t.sectionId)
  );
  if (missingSectionTasks.length > 0) {
    issues.push({
      id: 'missing_section',
      category: 'missing_section',
      count: missingSectionTasks.length,
      labelAr: 'مهام تشير إلى أقسام محذوفة',
      labelEn: 'Tasks pointing to missing sections',
      details: missingSectionTasks.slice(0, 5).map((t) => t.title || t.id),
    });
  }

  // 4. Tasks / routines referencing missing labels
  const missingLabelTasks = dataset.tasks.filter((t) =>
    t.labelIds.some((lid) => !labelIds.has(lid))
  );
  const missingLabelRoutines = dataset.routines.filter((r) =>
    r.labelIds.some((lid) => !labelIds.has(lid))
  );
  if (missingLabelTasks.length + missingLabelRoutines.length > 0) {
    issues.push({
      id: 'missing_label',
      category: 'missing_label',
      count: missingLabelTasks.length + missingLabelRoutines.length,
      labelAr: 'مراجع لوسوم غير موجودة',
      labelEn: 'References to deleted labels',
      details: missingLabelTasks.slice(0, 4).map((t) => t.title || t.id),
    });
  }

  // 5. Routine completions for deleted routines
  const orphanCompletions = dataset.routineCompletions.filter(
    (c) => !routineIds.has(c.routineId)
  );
  if (orphanCompletions.length > 0) {
    issues.push({
      id: 'orphan_routine_completion',
      category: 'orphan_routine_completion',
      count: orphanCompletions.length,
      labelAr: 'سجلات إنجاز لروتين محذوف',
      labelEn: 'Completions for deleted routines',
      details: orphanCompletions.slice(0, 5).map((c) => `${c.routineId} @ ${c.dateISO}`),
    });
  }

  // 6. Invalid or impossible dates
  const invalidDateDetails: string[] = [];
  let invalidDateCount = 0;
  for (const t of dataset.tasks) {
    if (t.dueDate !== null && !isValidDateISO(t.dueDate)) {
      invalidDateCount += 1;
      if (invalidDateDetails.length < 5) invalidDateDetails.push(`Task: ${t.title} (${t.dueDate})`);
    }
    if (t.recurrence?.endDate && !isValidDateISO(t.recurrence.endDate)) {
      invalidDateCount += 1;
      if (invalidDateDetails.length < 5) invalidDateDetails.push(`Task end: ${t.title} (${t.recurrence.endDate})`);
    }
  }
  for (const r of dataset.routines) {
    if (!isValidDateISO(r.startDate)) {
      invalidDateCount += 1;
      if (invalidDateDetails.length < 5) invalidDateDetails.push(`Routine start: ${r.title} (${r.startDate})`);
    }
    if (r.endDate !== null && !isValidDateISO(r.endDate)) {
      invalidDateCount += 1;
      if (invalidDateDetails.length < 5) invalidDateDetails.push(`Routine end: ${r.title} (${r.endDate})`);
    }
  }
  for (const cd of dataset.countdowns) {
    if (!isValidDateISO(cd.targetDate)) {
      invalidDateCount += 1;
      if (invalidDateDetails.length < 5) invalidDateDetails.push(`Countdown: ${cd.title} (${cd.targetDate})`);
    }
  }
  for (const c of dataset.routineCompletions) {
    if (!isValidDateISO(c.dateISO)) {
      invalidDateCount += 1;
      if (invalidDateDetails.length < 5) invalidDateDetails.push(`Completion: ${c.dateISO}`);
    }
  }
  if (invalidDateCount > 0) {
    issues.push({
      id: 'invalid_date',
      category: 'invalid_date',
      count: invalidDateCount,
      labelAr: 'تواريخ غير صالحة أو مستحيلة',
      labelEn: 'Invalid or impossible dates',
      details: invalidDateDetails,
    });
  }

  // 7. Duplicate IDs
  const dupIds = [
    ...countDuplicateIds(dataset.tasks),
    ...countDuplicateIds(dataset.projects),
    ...countDuplicateIds(dataset.sections),
    ...countDuplicateIds(dataset.labels),
    ...countDuplicateIds(dataset.routines),
    ...countDuplicateIds(dataset.savedFilters),
    ...countDuplicateIds(dataset.customFields),
    ...countDuplicateIds(dataset.countdowns),
  ];
  if (dupIds.length > 0) {
    issues.push({
      id: 'duplicate_id',
      category: 'duplicate_id',
      count: dupIds.length,
      labelAr: 'معرّفات مكررة',
      labelEn: 'Duplicate record IDs',
      details: dupIds.slice(0, 5),
    });
  }

  // 8. Broken references in saved filters
  let brokenFilterCount = 0;
  const brokenFilterDetails: string[] = [];
  for (const flt of dataset.savedFilters) {
    let broken = false;
    if (flt.sortFieldId && !fieldIds.has(flt.sortFieldId)) broken = true;
    if (flt.groupFieldId && !fieldIds.has(flt.groupFieldId)) broken = true;
    for (const grp of flt.groups ?? []) {
      for (const cond of grp.conditions ?? []) {
        if (cond.field === 'project' && typeof cond.value === 'string' && cond.value && !projectIds.has(cond.value)) {
          broken = true;
        }
        if (cond.field === 'label' && typeof cond.value === 'string' && cond.value && !labelIds.has(cond.value)) {
          broken = true;
        }
        if (cond.field === 'customField' && cond.customFieldId && !fieldIds.has(cond.customFieldId)) {
          broken = true;
        }
      }
    }
    if (broken) {
      brokenFilterCount += 1;
      if (brokenFilterDetails.length < 5) brokenFilterDetails.push(flt.name);
    }
  }
  if (brokenFilterCount > 0) {
    issues.push({
      id: 'broken_filter_ref',
      category: 'broken_filter_ref',
      count: brokenFilterCount,
      labelAr: 'مراجع تالفة داخل الفلاتر الذكية',
      labelEn: 'Broken references inside saved filters',
      details: brokenFilterDetails,
    });
  }

  // 9. Broken references in Today layout / daily logs / defaults / customFields
  let brokenLayoutCount = 0;
  const brokenLayoutDetails: string[] = [];
  for (const sec of settings.todaySections) {
    if (sec.id.startsWith('filter:')) {
      const fid = sec.id.slice('filter:'.length);
      if (!filterIds.has(fid)) {
        brokenLayoutCount += 1;
        brokenLayoutDetails.push(sec.id);
      }
    }
  }
  if (settings.newTaskDefaults.projectId && !projectIds.has(settings.newTaskDefaults.projectId)) {
    brokenLayoutCount += 1;
    brokenLayoutDetails.push('newTaskDefaults.projectId');
  }
  for (const log of dataset.dailyLogs) {
    const missingTop = (log.topPriorityTaskIds ?? []).filter((id) => !taskIds.has(id));
    if (missingTop.length > 0) {
      brokenLayoutCount += missingTop.length;
      if (brokenLayoutDetails.length < 5) brokenLayoutDetails.push(`DailyLog ${log.dateISO}`);
    }
  }
  for (const cf of dataset.customFields) {
    const bad = (cf.projectIds ?? []).filter((pid) => !projectIds.has(pid));
    if (bad.length > 0) {
      brokenLayoutCount += bad.length;
      if (brokenLayoutDetails.length < 5) brokenLayoutDetails.push(`Field ${cf.name}`);
    }
  }
  if (brokenLayoutCount > 0) {
    issues.push({
      id: 'broken_layout_ref',
      category: 'broken_layout_ref',
      count: brokenLayoutCount,
      labelAr: 'مراجع تالفة في التخطيط أو الأولويات أو الإعدادات',
      labelEn: 'Broken references in layout, priorities, or defaults',
      details: brokenLayoutDetails,
    });
  }

  return {
    checkedAt: new Date().toISOString(),
    totalIssues: issues.reduce((sum, i) => sum + i.count, 0),
    issues,
  };
}

export interface IntegrityRepairResult {
  dataset: IntegrityDataset;
  todaySections: AppSettings['todaySections'];
  newTaskDefaults: AppSettings['newTaskDefaults'];
  repairedCount: number;
}

export function applyIntegrityRepair(
  dataset: IntegrityDataset,
  settings: Pick<AppSettings, 'todaySections' | 'newTaskDefaults'>,
  fallbackDateISO: string
): IntegrityRepairResult {
  let repairedCount = 0;

  const dedupe = <T extends { id: string }>(arr: T[]): T[] => {
    const seen = new Set<string>();
    const out: T[] = [];
    for (const item of arr) {
      if (seen.has(item.id)) {
        repairedCount += 1;
        continue;
      }
      seen.add(item.id);
      out.push(item);
    }
    return out;
  };

  const projects = dedupe(dataset.projects);
  const sections = dedupe(dataset.sections);
  const labels = dedupe(dataset.labels);
  const routinesRaw = dedupe(dataset.routines);
  const savedFiltersRaw = dedupe(dataset.savedFilters);
  const customFieldsRaw = dedupe(dataset.customFields);
  const countdownsRaw = dedupe(dataset.countdowns);
  const tasksRaw = dedupe(dataset.tasks);

  const projectIds = new Set(projects.map((p) => p.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const labelIds = new Set(labels.map((l) => l.id));
  const routineIds = new Set(routinesRaw.map((r) => r.id));
  const filterIds = new Set(savedFiltersRaw.map((f) => f.id));
  const fieldIds = new Set(customFieldsRaw.map((f) => f.id));

  const tasks = tasksRaw.map((t) => {
    let changed = false;
    let projectId = t.projectId;
    let sectionId = t.sectionId;
    let dueDate = t.dueDate;
    let recurrence = t.recurrence;
    let labelIdList = t.labelIds;

    if (projectId !== null && !projectIds.has(projectId)) {
      projectId = null;
      repairedCount += 1;
      changed = true;
    }
    if (sectionId !== null && !sectionIds.has(sectionId)) {
      sectionId = null;
      repairedCount += 1;
      changed = true;
    }
    const cleanLabels = t.labelIds.filter((lid) => labelIds.has(lid));
    if (cleanLabels.length !== t.labelIds.length) {
      repairedCount += t.labelIds.length - cleanLabels.length;
      labelIdList = cleanLabels;
      changed = true;
    }
    if (dueDate !== null && !isValidDateISO(dueDate)) {
      dueDate = null;
      repairedCount += 1;
      changed = true;
    }
    if (recurrence?.endDate && !isValidDateISO(recurrence.endDate)) {
      recurrence = { ...recurrence, endDate: null };
      repairedCount += 1;
      changed = true;
    }
    const seenSub = new Set<string>();
    const subRes = inspectSubtaskTree(t.subtasks, seenSub);
    if (subRes.issues > 0) {
      repairedCount += subRes.issues;
      changed = true;
    }

    return changed
      ? { ...t, projectId, sectionId, labelIds: labelIdList, dueDate, recurrence, subtasks: subRes.cleaned }
      : t;
  });

  const taskIds = new Set(tasks.map((t) => t.id));

  const routines = routinesRaw.map((r) => {
    let changed = false;
    let projectId = r.projectId;
    let startDate = r.startDate;
    let endDate = r.endDate;
    let labelIdList = r.labelIds;

    if (projectId !== null && !projectIds.has(projectId)) {
      projectId = null;
      repairedCount += 1;
      changed = true;
    }
    const cleanLabels = r.labelIds.filter((lid) => labelIds.has(lid));
    if (cleanLabels.length !== r.labelIds.length) {
      repairedCount += r.labelIds.length - cleanLabels.length;
      labelIdList = cleanLabels;
      changed = true;
    }
    if (!isValidDateISO(startDate)) {
      startDate = fallbackDateISO;
      repairedCount += 1;
      changed = true;
    }
    if (endDate !== null && !isValidDateISO(endDate)) {
      endDate = null;
      repairedCount += 1;
      changed = true;
    }

    return changed ? { ...r, projectId, labelIds: labelIdList, startDate, endDate } : r;
  });

  const routineCompletions = dataset.routineCompletions.filter((c) => {
    const ok = routineIds.has(c.routineId) && isValidDateISO(c.dateISO);
    if (!ok) repairedCount += 1;
    return ok;
  });

  const countdowns = countdownsRaw.filter((cd) => {
    const ok = isValidDateISO(cd.targetDate);
    if (!ok) repairedCount += 1;
    return ok;
  });

  const savedFilters = savedFiltersRaw.map((flt) => {
    let changed = false;
    let sortFieldId = flt.sortFieldId ?? null;
    let groupFieldId = flt.groupFieldId ?? null;
    if (sortFieldId && !fieldIds.has(sortFieldId)) {
      sortFieldId = null;
      repairedCount += 1;
      changed = true;
    }
    if (groupFieldId && !fieldIds.has(groupFieldId)) {
      groupFieldId = null;
      repairedCount += 1;
      changed = true;
    }
    const groups = (flt.groups ?? []).map((grp) => {
      const nextConds = (grp.conditions ?? []).filter((cond) => {
        if (cond.field === 'project' && typeof cond.value === 'string' && cond.value && !projectIds.has(cond.value)) {
          repairedCount += 1;
          changed = true;
          return false;
        }
        if (cond.field === 'label' && typeof cond.value === 'string' && cond.value && !labelIds.has(cond.value)) {
          repairedCount += 1;
          changed = true;
          return false;
        }
        if (cond.field === 'customField' && cond.customFieldId && !fieldIds.has(cond.customFieldId)) {
          repairedCount += 1;
          changed = true;
          return false;
        }
        return true;
      });
      return { ...grp, conditions: nextConds };
    });
    return changed ? { ...flt, sortFieldId, groupFieldId, groups } : flt;
  });

  const customFields = customFieldsRaw.map((cf) => {
    const cleanPids = (cf.projectIds ?? []).filter((pid) => projectIds.has(pid));
    if (cleanPids.length !== (cf.projectIds ?? []).length) {
      repairedCount += (cf.projectIds ?? []).length - cleanPids.length;
      return { ...cf, projectIds: cleanPids };
    }
    return cf;
  });

  const dailyLogs = dataset.dailyLogs.map((log) => {
    const cleanTop = (log.topPriorityTaskIds ?? []).filter((id) => taskIds.has(id));
    if (cleanTop.length !== (log.topPriorityTaskIds ?? []).length) {
      repairedCount += (log.topPriorityTaskIds ?? []).length - cleanTop.length;
      return { ...log, topPriorityTaskIds: cleanTop };
    }
    return log;
  });

  const todaySections = settings.todaySections.filter((sec) => {
    if (!sec.id.startsWith('filter:')) return true;
    const ok = filterIds.has(sec.id.slice('filter:'.length));
    if (!ok) repairedCount += 1;
    return ok;
  });

  let newTaskDefaults = settings.newTaskDefaults;
  if (newTaskDefaults.projectId && !projectIds.has(newTaskDefaults.projectId)) {
    newTaskDefaults = { ...newTaskDefaults, projectId: null };
    repairedCount += 1;
  }

  return {
    dataset: {
      tasks,
      projects,
      sections,
      labels,
      routines,
      routineCompletions,
      dailyLogs,
      customFields,
      savedFilters,
      countdowns,
    },
    todaySections,
    newTaskDefaults,
    repairedCount,
  };
}
