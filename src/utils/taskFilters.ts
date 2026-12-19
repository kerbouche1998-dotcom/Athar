import type { SubtaskNode, Task } from '../types';
import { addDaysISO, getTodayISO, toLocalDateISO } from './dates';

function collectSubtaskTitles(nodes: SubtaskNode[] | undefined): string {
  if (!Array.isArray(nodes) || nodes.length === 0) return '';
  let out = '';
  for (const node of nodes) {
    if (!node) continue;
    if (node.title) out += `${node.title} `;
    if (Array.isArray(node.children) && node.children.length > 0) {
      out += collectSubtaskTitles(node.children);
    }
  }
  return out;
}

export function countSubtasks(nodes: SubtaskNode[]): { total: number; done: number } {
  let total = 0;
  let done = 0;
  for (const node of nodes) {
    total += 1;
    if (node.completed) done += 1;
    if (node.children.length > 0) {
      const childCounts = countSubtasks(node.children);
      total += childCounts.total;
      done += childCounts.done;
    }
  }
  return { total, done };
}

export function toggleSubtaskInTree(nodes: SubtaskNode[], targetId: string): SubtaskNode[] {
  return nodes.map((node) => {
    if (node.id === targetId) {
      return { ...node, completed: !node.completed };
    }
    if (node.children.length > 0) {
      return { ...node, children: toggleSubtaskInTree(node.children, targetId) };
    }
    return node;
  });
}

export function addSubtaskInTree(
  nodes: SubtaskNode[],
  parentId: string | null,
  newNode: SubtaskNode
): SubtaskNode[] {
  if (!parentId) {
    return [...nodes, newNode];
  }
  return nodes.map((node) => {
    if (node.id === parentId) {
      return { ...node, children: [...node.children, newNode] };
    }
    if (node.children.length > 0) {
      return { ...node, children: addSubtaskInTree(node.children, parentId, newNode) };
    }
    return node;
  });
}

export function deleteSubtaskInTree(nodes: SubtaskNode[], targetId: string): SubtaskNode[] {
  return nodes
    .filter((node) => node.id !== targetId)
    .map((node) =>
      node.children.length > 0
        ? { ...node, children: deleteSubtaskInTree(node.children, targetId) }
        : node
    );
}

export function sortTasks(tasks: Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.order !== b.order) return a.order - b.order;
    if (a.priority !== b.priority) return a.priority - b.priority;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

export function getInboxTasks(tasks: Task[]): Task[] {
  return sortTasks(
    tasks.filter(
      (t) => t.status === 'active' && !t.projectId && !t.dueDate
    )
  );
}

export function getTodayBuckets(
  tasks: Task[],
  todayISO: string = getTodayISO(),
  eveningEnabled: boolean = true,
  dayStartsAt: string = '00:00'
) {
  const overdue: Task[] = [];
  const today: Task[] = [];
  const evening: Task[] = [];
  const completed: Task[] = [];

  for (const t of tasks) {
    if (t.status === 'completed') {
      if (t.completedAt && toLocalDateISO(t.completedAt, dayStartsAt) === todayISO) {
        completed.push(t);
      }
      continue;
    }
    if (t.status !== 'active') continue;
    if (!t.dueDate) continue;

    if (t.dueDate < todayISO) {
      overdue.push(t);
    } else if (t.dueDate === todayISO) {
      if (eveningEnabled && t.isEvening) {
        evening.push(t);
      } else {
        today.push(t);
      }
    }
  }

  return {
    overdue: sortTasks(overdue),
    today: sortTasks(today),
    evening: sortTasks(evening),
    completed: completed.sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '')),
  };
}

export function getUpcomingGroups(
  tasks: Task[],
  todayISO: string = getTodayISO(),
  daysAhead: number = 14
): Array<{ dateISO: string; tasks: Task[] }> {
  const groups: Array<{ dateISO: string; tasks: Task[] }> = [];
  const byDate = new Map<string, Task[]>();

  for (let i = 0; i < daysAhead; i++) {
    byDate.set(addDaysISO(todayISO, i), []);
  }

  for (const t of tasks) {
    if (t.status !== 'active' || !t.dueDate) continue;
    if (t.dueDate >= todayISO) {
      const list = byDate.get(t.dueDate) ?? [];
      list.push(t);
      byDate.set(t.dueDate, list);
    }
  }

  const sortedKeys = Array.from(byDate.keys()).sort();
  for (const dateISO of sortedKeys) {
    groups.push({ dateISO, tasks: sortTasks(byDate.get(dateISO) ?? []) });
  }
  return groups;
}

export interface SearchFilterOptions {
  query: string;
  priority: number | null;
  projectId: string | null;
  labelId: string | null;
  includeCompleted: boolean;
}

export function filterTasks(
  tasks: Task[],
  options: SearchFilterOptions,
  labelNameById: Record<string, string> = {}
): Task[] {
  const q = options.query.trim().toLowerCase();
  return sortTasks(
    tasks.filter((t) => {
      if (t.status === 'archived') return false;
      if (!options.includeCompleted && t.status === 'completed') return false;
      if (options.priority && t.priority !== options.priority) return false;
      if (options.projectId && t.projectId !== options.projectId) return false;
      if (options.labelId && !t.labelIds.includes(options.labelId)) return false;

      if (q) {
        const labelText = t.labelIds.map((id) => labelNameById[id] ?? '').join(' ');
        const subtaskText = collectSubtaskTitles(t.subtasks);
        const haystack = `${t.title} ${t.notes} ${labelText} ${subtaskText}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
  );
}
