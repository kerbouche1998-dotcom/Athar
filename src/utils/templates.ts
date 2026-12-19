import type {
  BoardColumn,
  ChecklistItem,
  NewTaskDefaults,
  Project,
  ProjectSection,
  ProjectTemplate,
  ProjectTemplateTask,
  SubtaskNode,
  Task,
  TaskTemplate,
} from '../types';
import { addDaysISO, diffDaysISO, getTodayISO } from './dates';

export type IdFactory = (prefix?: string) => string;

export function cloneSubtaskTreeWithFreshIds(
  nodes: SubtaskNode[],
  makeId: IdFactory,
  resetCompleted = true
): SubtaskNode[] {
  return nodes.map((node) => ({
    id: makeId('sub'),
    title: node.title,
    completed: resetCompleted ? false : node.completed,
    children: cloneSubtaskTreeWithFreshIds(node.children ?? [], makeId, resetCompleted),
  }));
}

export function cloneChecklistWithFreshIds(
  items: ChecklistItem[],
  makeId: IdFactory,
  resetCompleted = true
): ChecklistItem[] {
  return items.map((item) => ({
    id: makeId('chk'),
    title: item.title,
    completed: resetCompleted ? false : item.completed,
  }));
}

export function buildTaskTemplateFromTask(
  task: Task,
  templateName: string,
  makeId: IdFactory,
  nowISO: string = new Date().toISOString()
): TaskTemplate {
  return {
    id: makeId('ttpl'),
    name: templateName.trim() || task.title,
    title: task.title,
    notes: task.notes,
    subtasks: cloneSubtaskTreeWithFreshIds(task.subtasks, makeId, true),
    checklist: cloneChecklistWithFreshIds(task.checklist, makeId, true),
    labelIds: [...task.labelIds],
    priority: task.priority,
    estimatedMinutes: task.estimatedMinutes,
    prayerAnchor: task.prayerAnchor ?? null,
    projectId: task.projectId,
    customFields: task.customFields ? { ...task.customFields } : {},
    isSample: false,
    createdAt: nowISO,
    updatedAt: nowISO,
  };
}

export function instantiateTaskFromTemplate(
  template: TaskTemplate,
  makeId: IdFactory,
  options: {
    dueDate?: string | null;
    projectId?: string | null;
    sectionId?: string | null;
    defaults?: NewTaskDefaults;
    order?: number;
    nowISO?: string;
  } = {}
): Task {
  const nowISO = options.nowISO ?? new Date().toISOString();
  const projectId =
    options.projectId !== undefined
      ? options.projectId
      : template.projectId ?? options.defaults?.projectId ?? null;

  const reminders =
    options.defaults?.reminderOffsetMinutes !== null &&
    options.defaults?.reminderOffsetMinutes !== undefined
      ? [{ id: makeId('rem'), offsetMinutes: options.defaults.reminderOffsetMinutes }]
      : [];

  return {
    id: makeId('task'),
    title: template.title,
    notes: template.notes,
    status: 'active',
    dueDate: options.dueDate ?? null,
    dueTime: null,
    prayerAnchor: template.prayerAnchor ?? null,
    isEvening: false,
    priority: template.priority ?? options.defaults?.priority ?? 4,
    projectId,
    sectionId: options.sectionId ?? null,
    boardColumnId: null,
    labelIds: [...template.labelIds],
    subtasks: cloneSubtaskTreeWithFreshIds(template.subtasks, makeId, true),
    checklist: cloneChecklistWithFreshIds(template.checklist, makeId, true),
    reminders,
    recurrence: null,
    estimatedMinutes:
      template.estimatedMinutes ?? options.defaults?.estimatedMinutes ?? null,
    customFields: template.customFields ? { ...template.customFields } : {},
    order: options.order ?? 0,
    isSample: false,
    createdAt: nowISO,
    updatedAt: nowISO,
    completedAt: null,
  };
}

export function buildProjectTemplateFromProject(
  project: Project,
  sections: ProjectSection[],
  projectTasks: Task[],
  templateName: string,
  baseStartDateISO: string,
  makeId: IdFactory,
  nowISO: string = new Date().toISOString()
): ProjectTemplate {
  const orderedSections = [...sections]
    .filter((s) => s.projectId === project.id)
    .sort((a, b) => a.order - b.order);

  const sectionKeyById = new Map<string, string>();
  const tplSections = orderedSections.map((sec, idx) => {
    const key = `sec_${idx + 1}`;
    sectionKeyById.set(sec.id, key);
    return {
      key,
      title: sec.title,
      order: idx,
    };
  });

  const datedTasks = projectTasks
    .filter((tk) => tk.status !== 'archived' && tk.dueDate)
    .sort((a, b) => a.dueDate!.localeCompare(b.dueDate!));
  const anchorDate = datedTasks[0]?.dueDate ?? baseStartDateISO;

  const tplTasks: ProjectTemplateTask[] = projectTasks
    .filter((tk) => tk.status !== 'archived')
    .sort((a, b) => a.order - b.order)
    .map((tk) => ({
      title: tk.title,
      notes: tk.notes,
      sectionKey: tk.sectionId ? sectionKeyById.get(tk.sectionId) ?? null : null,
      offsetDays: tk.dueDate ? diffDaysISO(anchorDate, tk.dueDate) : null,
      dueTime: tk.dueTime,
      priority: tk.priority,
      labelIds: [...tk.labelIds],
      estimatedMinutes: tk.estimatedMinutes,
      subtasks: cloneSubtaskTreeWithFreshIds(tk.subtasks, makeId, true),
      checklist: cloneChecklistWithFreshIds(tk.checklist, makeId, true),
      customFields: tk.customFields ? { ...tk.customFields } : {},
    }));

  const boardColumns: BoardColumn[] | undefined = project.boardColumns?.length
    ? project.boardColumns.map((col, idx) => ({
        ...col,
        id: `col_${idx + 1}`,
      }))
    : undefined;

  return {
    id: makeId('ptpl'),
    name: templateName.trim() || project.name,
    projectName: project.name,
    color: project.color,
    icon: project.icon,
    viewMode: project.viewMode,
    boardColumns,
    sections: tplSections,
    tasks: tplTasks,
    isSample: false,
    createdAt: nowISO,
    updatedAt: nowISO,
  };
}

export function instantiateProjectFromTemplate(
  template: ProjectTemplate,
  startDateISO: string = getTodayISO(),
  makeId: IdFactory,
  options: {
    projectName?: string;
    projectOrder?: number;
    taskOrderStart?: number;
    nowISO?: string;
  } = {}
): {
  project: Project;
  sections: ProjectSection[];
  tasks: Task[];
} {
  const nowISO = options.nowISO ?? new Date().toISOString();
  const projectId = makeId('proj');

  const boardColumns: BoardColumn[] | undefined = template.boardColumns?.length
    ? template.boardColumns.map((col, idx) => ({
        ...col,
        id: makeId('col'),
        order: idx,
      }))
    : undefined;

  const project: Project = {
    id: projectId,
    name: (options.projectName ?? template.projectName ?? template.name).trim(),
    color: template.color,
    icon: template.icon,
    archived: false,
    order: options.projectOrder ?? 0,
    viewMode: template.viewMode,
    boardColumns,
    isSample: false,
    createdAt: nowISO,
  };

  const sectionIdByKey = new Map<string, string>();
  const sections: ProjectSection[] = template.sections.map((sec, idx) => {
    const id = makeId('sec');
    sectionIdByKey.set(sec.key, id);
    return {
      id,
      projectId,
      title: sec.title,
      order: idx,
      isSample: false,
    };
  });

  const baseOrder = options.taskOrderStart ?? 0;
  const tasks: Task[] = template.tasks.map((tplTask, idx) => ({
    id: makeId('task'),
    title: tplTask.title,
    notes: tplTask.notes,
    status: 'active',
    dueDate:
      tplTask.offsetDays !== null && tplTask.offsetDays !== undefined
        ? addDaysISO(startDateISO, tplTask.offsetDays)
        : null,
    dueTime: tplTask.dueTime ?? null,
    isEvening: false,
    priority: tplTask.priority,
    projectId,
    sectionId: tplTask.sectionKey ? sectionIdByKey.get(tplTask.sectionKey) ?? null : null,
    boardColumnId: boardColumns?.[0]?.id ?? null,
    labelIds: [...tplTask.labelIds],
    subtasks: cloneSubtaskTreeWithFreshIds(tplTask.subtasks ?? [], makeId, true),
    checklist: cloneChecklistWithFreshIds(tplTask.checklist ?? [], makeId, true),
    reminders: [],
    recurrence: null,
    estimatedMinutes: tplTask.estimatedMinutes ?? null,
    customFields: tplTask.customFields ? { ...tplTask.customFields } : {},
    order: baseOrder + idx,
    isSample: false,
    createdAt: nowISO,
    updatedAt: nowISO,
    completedAt: null,
  }));

  return { project, sections, tasks };
}
