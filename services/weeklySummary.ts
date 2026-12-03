import { Space, Task } from './model';

export interface WeeklySummary {
  start: Date;
  end: Date;
  total: number;
  completed: number;
  percentage: number;
  mostActiveSpace: string | null;
  mostActiveCount: number;
}
/** Local Saturday–Friday week, respecting Athar's configured start of day and DST. */
export function weeklyBounds(now: Date, dayStart: number): { start: Date; end: Date } {
  const logical = new Date(now);
  logical.setHours(logical.getHours() - dayStart);
  const start = new Date(logical);
  start.setDate(start.getDate() - (start.getDay() + 1) % 7);
  start.setHours(dayStart, 0, 0, 0);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return { start, end };
}
/** One pass over local tasks; no chart dependency, mutation, or storage writes. */
export function computeWeeklySummary(tasks: readonly Task[], spaces: readonly Space[], now = new Date(), dayStart = 4): WeeklySummary {
  const { start, end } = weeklyBounds(now, dayStart);
  const from = start.getTime();
  const to = end.getTime();
  const inside = (value: number): boolean => Number.isFinite(value) && value >= from && value < to;
  const activity = new Map<string | null, number>();
  let total = 0;
  let completed = 0;
  for (const task of tasks) {
    if (task.deletedAt) continue;
    const finished = task.done && task.completedAt !== null && inside(Date.parse(task.completedAt)) && Date.parse(task.completedAt) <= now.getTime();
    // Explicit deferral wins over an earlier due date or an unbounded creation date.
    const plannedAt = task.deferredUntil ? Math.max(Date.parse(task.deferredUntil), task.due ? Date.parse(task.due) : 0) : Date.parse(task.due ?? task.createdAt);
    const planned = !task.done && inside(plannedAt);
    if (finished || planned) total += 1;
    if (finished) {
      completed += 1;
      activity.set(task.spaceId, (activity.get(task.spaceId) ?? 0) + 1);
    }
  }
  let mostActiveId: string | null = null;
  let mostActiveCount = 0;
  for (const [spaceId, count] of activity) {
    if (count > mostActiveCount) { mostActiveId = spaceId; mostActiveCount = count; }
  }
  const mostActiveSpace = mostActiveCount === 0 ? null : mostActiveId === null ? 'الوارد' : spaces.find(entry => entry.id === mostActiveId)?.title ?? 'مساحة غير متاحة';
  return { start, end, total, completed, percentage: total ? Math.round(completed / total * 100) : 0, mostActiveSpace, mostActiveCount };
}
