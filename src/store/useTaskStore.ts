import { create } from 'zustand';
import {
  clearAllDatabaseTables,
  createId,
  db,
  removeSampleDataFromDb,
  seedSampleData,
} from '../db/database';
import { notificationService } from '../services/notificationService';
import type {
  HistoryEntry,
  Label,
  Priority,
  Project,
  ProjectSection,
  ProjectViewMode,
  Task,
  TaskStatus,
} from '../types';
import { addDaysISO, getTodayISO } from '../utils/dates';
import { computeNextOccurrence } from '../utils/recurrence';
import { useSettingsStore } from './useSettingsStore';

export interface UndoToastItem {
  id: string;
  message: string;
  undo: () => Promise<void>;
}

export interface CreateTaskInput {
  title: string;
  notes?: string;
  status?: TaskStatus;
  dueDate?: string | null;
  dueTime?: string | null;
  isEvening?: boolean;
  priority?: Priority;
  projectId?: string | null;
  sectionId?: string | null;
  labelIds?: string[];
  recurrence?: Task['recurrence'];
  estimatedMinutes?: number | null;
  reminders?: Task['reminders'];
}

interface TaskStoreState {
  tasks: Task[];
  projects: Project[];
  sections: ProjectSection[];
  labels: Label[];
  history: HistoryEntry[];
  initialized: boolean;
  loading: boolean;
  selectedTaskIds: string[];
  undoToast: UndoToastItem | null;
  activeTaskDetailId: string | null;
  quickAddOpen: boolean;
  quickAddDefaults: Partial<CreateTaskInput> | null;

  hydrate: () => Promise<void>;
  setQuickAddOpen: (open: boolean, defaults?: Partial<CreateTaskInput> | null) => void;
  setActiveTaskDetailId: (id: string | null) => void;
  dismissToast: () => void;

  // Task operations
  createTask: (input: CreateTaskInput) => Promise<Task>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  toggleTaskCompletion: (id: string) => Promise<void>;
  postponeTaskToTomorrow: (id: string) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  reorderTasks: (orderedIds: string[]) => Promise<void>;
  rescheduleOverdueToToday: () => Promise<void>;

  // Multi-select
  toggleSelectTask: (id: string) => void;
  selectMultipleTasks: (ids: string[]) => void;
  clearSelection: () => void;
  bulkCompleteSelected: () => Promise<void>;
  bulkPostponeSelected: () => Promise<void>;
  bulkDeleteSelected: () => Promise<void>;

  // Projects & sections & labels
  createProject: (name: string, color: string, icon: string, viewMode?: ProjectViewMode) => Promise<Project>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  reorderProjects: (orderedIds: string[]) => Promise<void>;
  createSection: (projectId: string, title: string) => Promise<ProjectSection>;
  deleteSection: (id: string) => Promise<void>;
  ensureLabelByName: (name: string, color?: string) => Promise<Label>;
  ensureProjectByName: (name: string) => Promise<Project>;
  createLabel: (name: string, color: string) => Promise<Label>;
  deleteLabel: (id: string) => Promise<void>;

  // Data management
  loadSampleData: () => Promise<void>;
  removeSampleData: () => Promise<void>;
  eraseAllData: () => Promise<void>;
}

let toastTimer: number | null = null;

export const useTaskStore = create<TaskStoreState>((set, get) => {
  const showToast = (message: string, undo: () => Promise<void>) => {
    if (toastTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(toastTimer);
    }
    const toastId = createId('toast');
    set({ undoToast: { id: toastId, message, undo } });
    if (typeof window !== 'undefined') {
      toastTimer = window.setTimeout(() => {
        if (get().undoToast?.id === toastId) {
          set({ undoToast: null });
        }
      }, 6000);
    }
  };

  const syncNotifications = (tasks: Task[]) => {
    const { language, featureFlags } = useSettingsStore.getState();
    if (featureFlags.reminders) {
      notificationService.syncUpcomingReminders(tasks, language);
    }
  };

  return {
    tasks: [],
    projects: [],
    sections: [],
    labels: [],
    history: [],
    initialized: false,
    loading: true,
    selectedTaskIds: [],
    undoToast: null,
    activeTaskDetailId: null,
    quickAddOpen: false,
    quickAddDefaults: null,

    hydrate: async () => {
      set({ loading: true });
      const [tasks, projects, sections, labels, history] = await Promise.all([
        db.tasks.toArray(),
        db.projects.orderBy('order').toArray(),
        db.sections.orderBy('order').toArray(),
        db.labels.toArray(),
        db.history.reverse().sortBy('completedAt'),
      ]);
      set({
        tasks,
        projects,
        sections,
        labels,
        history: history.reverse(),
        initialized: true,
        loading: false,
      });
      syncNotifications(tasks);
    },

    setQuickAddOpen: (open, defaults = null) =>
      set({ quickAddOpen: open, quickAddDefaults: defaults }),

    setActiveTaskDetailId: (id) => set({ activeTaskDetailId: id }),

    dismissToast: () => set({ undoToast: null }),

    createTask: async (input) => {
      const now = new Date().toISOString();
      const maxOrder = get().tasks.reduce((max, t) => Math.max(max, t.order), -1);
      const task: Task = {
        id: createId('task'),
        title: input.title.trim(),
        notes: input.notes ?? '',
        status: input.status ?? 'active',
        dueDate: input.dueDate ?? null,
        dueTime: input.dueTime ?? null,
        isEvening: Boolean(input.isEvening),
        priority: input.priority ?? 4,
        projectId: input.projectId ?? null,
        sectionId: input.sectionId ?? null,
        labelIds: input.labelIds ?? [],
        subtasks: [],
        checklist: [],
        reminders: input.reminders ?? [],
        recurrence: input.recurrence ?? null,
        estimatedMinutes: input.estimatedMinutes ?? null,
        order: maxOrder + 1,
        isSample: false,
        createdAt: now,
        updatedAt: now,
        completedAt: null,
      };
      await db.tasks.put(task);
      const nextTasks = [...get().tasks, task];
      set({ tasks: nextTasks });
      syncNotifications(nextTasks);
      return task;
    },

    updateTask: async (id, patch) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const updated: Task = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db.tasks.put(updated);
      const nextTasks = get().tasks.map((t) => (t.id === id ? updated : t));
      set({ tasks: nextTasks });
      syncNotifications(nextTasks);
    },

    toggleTaskCompletion: async (id) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const { language, featureFlags } = useSettingsStore.getState();
      const lang = language;
      const nowISO = new Date().toISOString();
      const todayISO = getTodayISO();

      if (existing.status === 'completed') {
        const reopened: Task = {
          ...existing,
          status: 'active',
          completedAt: null,
          updatedAt: nowISO,
        };
        await db.tasks.put(reopened);
        const nextTasks = get().tasks.map((t) => (t.id === id ? reopened : t));
        set({ tasks: nextTasks });
        syncNotifications(nextTasks);
        return;
      }

      // Completing a task
      const snapshotPrev = { ...existing };
      const completedTask: Task = {
        ...existing,
        status: 'completed',
        completedAt: nowISO,
        updatedAt: nowISO,
      };
      const historyEntry: HistoryEntry = {
        id: createId('hist'),
        taskId: existing.id,
        title: existing.title,
        projectId: existing.projectId,
        completedAt: nowISO,
      };

      let spawnedTask: Task | null = null;
      if (featureFlags.recurrence && existing.recurrence) {
        const nextDue = computeNextOccurrence(existing.dueDate, existing.recurrence, todayISO);
        spawnedTask = {
          ...existing,
          id: createId('task'),
          status: 'active',
          dueDate: nextDue,
          completedAt: null,
          createdAt: nowISO,
          updatedAt: nowISO,
          subtasks: existing.subtasks.map((s) => ({ ...s, completed: false })),
          checklist: existing.checklist.map((c) => ({ ...c, completed: false })),
        };
      }

      await db.transaction('rw', [db.tasks, db.history], async () => {
        await db.tasks.put(completedTask);
        await db.history.put(historyEntry);
        if (spawnedTask) await db.tasks.put(spawnedTask);
      });

      const nextTasks = get()
        .tasks.map((t) => (t.id === id ? completedTask : t))
        .concat(spawnedTask ? [spawnedTask] : []);

      set({
        tasks: nextTasks,
        history: [historyEntry, ...get().history],
      });
      notificationService.cancelAllForTask(id);
      syncNotifications(nextTasks);

      showToast(
        lang === 'ar' ? `تم إنجاز "${existing.title}"` : `Completed "${existing.title}"`,
        async () => {
          await db.transaction('rw', [db.tasks, db.history], async () => {
            await db.tasks.put(snapshotPrev);
            await db.history.delete(historyEntry.id);
            if (spawnedTask) await db.tasks.delete(spawnedTask.id);
          });
          const restored = get()
            .tasks.filter((t) => t.id !== spawnedTask?.id)
            .map((t) => (t.id === id ? snapshotPrev : t));
          set({
            tasks: restored,
            history: get().history.filter((h) => h.id !== historyEntry.id),
          });
          syncNotifications(restored);
        }
      );
    },

    postponeTaskToTomorrow: async (id) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const lang = useSettingsStore.getState().language;
      const prevDueDate = existing.dueDate;
      const prevEvening = existing.isEvening;
      const tomorrow = addDaysISO(getTodayISO(), 1);
      await get().updateTask(id, { dueDate: tomorrow, isEvening: false });
      showToast(
        lang === 'ar' ? 'تم تأجيل المهمة للغد' : 'Postponed to tomorrow',
        async () => {
          await get().updateTask(id, { dueDate: prevDueDate, isEvening: prevEvening });
        }
      );
    },

    deleteTask: async (id) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const lang = useSettingsStore.getState().language;
      const snapshot = { ...existing };
      await db.tasks.delete(id);
      notificationService.cancelAllForTask(id);
      set({
        tasks: get().tasks.filter((t) => t.id !== id),
        selectedTaskIds: get().selectedTaskIds.filter((sid) => sid !== id),
        activeTaskDetailId: get().activeTaskDetailId === id ? null : get().activeTaskDetailId,
      });

      showToast(
        lang === 'ar' ? `تم حذف "${snapshot.title}"` : `Deleted "${snapshot.title}"`,
        async () => {
          await db.tasks.put(snapshot);
          const restored = [...get().tasks, snapshot];
          set({ tasks: restored });
          syncNotifications(restored);
        }
      );
    },

    reorderTasks: async (orderedIds) => {
      const orderMap = new Map<string, number>();
      orderedIds.forEach((id, idx) => orderMap.set(id, idx));
      const updatedList = get().tasks.map((t) =>
        orderMap.has(t.id) ? { ...t, order: orderMap.get(t.id)! } : t
      );
      const changed = updatedList.filter((t) => orderMap.has(t.id));
      await db.tasks.bulkPut(changed);
      set({ tasks: updatedList });
    },

    rescheduleOverdueToToday: async () => {
      const today = getTodayISO();
      const overdue = get().tasks.filter(
        (t) => t.status === 'active' && t.dueDate && t.dueDate < today
      );
      if (overdue.length === 0) return;
      const prevDates = overdue.map((t) => ({ id: t.id, dueDate: t.dueDate }));
      const updated = overdue.map((t) => ({ ...t, dueDate: today, updatedAt: new Date().toISOString() }));
      await db.tasks.bulkPut(updated);
      const updatedMap = new Map(updated.map((t) => [t.id, t]));
      set({ tasks: get().tasks.map((t) => updatedMap.get(t.id) ?? t) });

      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar' ? 'تمت جدولة المهام المتأخرة لليوم' : 'Overdue tasks moved to today',
        async () => {
          const reverted = prevDates
            .map((p) => {
              const cur = get().tasks.find((t) => t.id === p.id);
              return cur ? { ...cur, dueDate: p.dueDate } : null;
            })
            .filter(Boolean) as Task[];
          await db.tasks.bulkPut(reverted);
          const revMap = new Map(reverted.map((t) => [t.id, t]));
          set({ tasks: get().tasks.map((t) => revMap.get(t.id) ?? t) });
        }
      );
    },

    toggleSelectTask: (id) => {
      const current = get().selectedTaskIds;
      set({
        selectedTaskIds: current.includes(id)
          ? current.filter((x) => x !== id)
          : [...current, id],
      });
    },

    selectMultipleTasks: (ids) => set({ selectedTaskIds: ids }),

    clearSelection: () => set({ selectedTaskIds: [] }),

    bulkCompleteSelected: async () => {
      const ids = [...get().selectedTaskIds];
      if (!ids.length) return;
      const prevSnapshot = get().tasks.filter((t) => ids.includes(t.id));
      const nowISO = new Date().toISOString();
      const updated = prevSnapshot.map((t) => ({
        ...t,
        status: 'completed' as const,
        completedAt: nowISO,
        updatedAt: nowISO,
      }));
      const histEntries: HistoryEntry[] = prevSnapshot.map((t) => ({
        id: createId('hist'),
        taskId: t.id,
        title: t.title,
        projectId: t.projectId,
        completedAt: nowISO,
      }));

      await db.transaction('rw', [db.tasks, db.history], async () => {
        await db.tasks.bulkPut(updated);
        await db.history.bulkPut(histEntries);
      });

      const updMap = new Map(updated.map((t) => [t.id, t]));
      set({
        tasks: get().tasks.map((t) => updMap.get(t.id) ?? t),
        history: [...histEntries, ...get().history],
        selectedTaskIds: [],
      });

      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar' ? `تم إنجاز ${ids.length} مهام` : `Completed ${ids.length} tasks`,
        async () => {
          await db.transaction('rw', [db.tasks, db.history], async () => {
            await db.tasks.bulkPut(prevSnapshot);
            await db.history.bulkDelete(histEntries.map((h) => h.id));
          });
          const prevMap = new Map(prevSnapshot.map((t) => [t.id, t]));
          const histIds = new Set(histEntries.map((h) => h.id));
          set({
            tasks: get().tasks.map((t) => prevMap.get(t.id) ?? t),
            history: get().history.filter((h) => !histIds.has(h.id)),
          });
        }
      );
    },

    bulkPostponeSelected: async () => {
      const ids = [...get().selectedTaskIds];
      if (!ids.length) return;
      const tomorrow = addDaysISO(getTodayISO(), 1);
      const prevSnapshot = get().tasks.filter((t) => ids.includes(t.id));
      const updated = prevSnapshot.map((t) => ({
        ...t,
        dueDate: tomorrow,
        isEvening: false,
        updatedAt: new Date().toISOString(),
      }));
      await db.tasks.bulkPut(updated);
      const updMap = new Map(updated.map((t) => [t.id, t]));
      set({
        tasks: get().tasks.map((t) => updMap.get(t.id) ?? t),
        selectedTaskIds: [],
      });
      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar' ? `تم تأجيل ${ids.length} مهام للغد` : `Postponed ${ids.length} tasks`,
        async () => {
          await db.tasks.bulkPut(prevSnapshot);
          const prevMap = new Map(prevSnapshot.map((t) => [t.id, t]));
          set({ tasks: get().tasks.map((t) => prevMap.get(t.id) ?? t) });
        }
      );
    },

    bulkDeleteSelected: async () => {
      const ids = [...get().selectedTaskIds];
      if (!ids.length) return;
      const prevSnapshot = get().tasks.filter((t) => ids.includes(t.id));
      await db.tasks.bulkDelete(ids);
      ids.forEach((id) => notificationService.cancelAllForTask(id));
      const idSet = new Set(ids);
      set({
        tasks: get().tasks.filter((t) => !idSet.has(t.id)),
        selectedTaskIds: [],
      });
      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar' ? `تم حذف ${ids.length} مهام` : `Deleted ${ids.length} tasks`,
        async () => {
          await db.tasks.bulkPut(prevSnapshot);
          set({ tasks: [...get().tasks, ...prevSnapshot] });
        }
      );
    },

    createProject: async (name, color, icon, viewMode = 'list') => {
      const maxOrder = get().projects.reduce((m, p) => Math.max(m, p.order), -1);
      const project: Project = {
        id: createId('proj'),
        name: name.trim(),
        color,
        icon,
        archived: false,
        order: maxOrder + 1,
        viewMode,
        isSample: false,
        createdAt: new Date().toISOString(),
      };
      await db.projects.put(project);
      set({ projects: [...get().projects, project] });
      return project;
    },

    updateProject: async (id, patch) => {
      const existing = get().projects.find((p) => p.id === id);
      if (!existing) return;
      const updated = { ...existing, ...patch };
      await db.projects.put(updated);
      set({ projects: get().projects.map((p) => (p.id === id ? updated : p)) });
    },

    deleteProject: async (id) => {
      const existing = get().projects.find((p) => p.id === id);
      if (!existing) return;
      const snapshotProj = { ...existing };
      const affectedTasks = get().tasks.filter((t) => t.projectId === id);
      const affectedSections = get().sections.filter((s) => s.projectId === id);

      const clearedTasks = affectedTasks.map((t) => ({
        ...t,
        projectId: null,
        sectionId: null,
      }));

      await db.transaction('rw', [db.projects, db.sections, db.tasks], async () => {
        await db.projects.delete(id);
        await db.sections.bulkDelete(affectedSections.map((s) => s.id));
        if (clearedTasks.length) await db.tasks.bulkPut(clearedTasks);
      });

      const clearedMap = new Map(clearedTasks.map((t) => [t.id, t]));
      set({
        projects: get().projects.filter((p) => p.id !== id),
        sections: get().sections.filter((s) => s.projectId !== id),
        tasks: get().tasks.map((t) => clearedMap.get(t.id) ?? t),
      });

      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar' ? `تم حذف مشروع "${snapshotProj.name}"` : `Deleted project "${snapshotProj.name}"`,
        async () => {
          await db.transaction('rw', [db.projects, db.sections, db.tasks], async () => {
            await db.projects.put(snapshotProj);
            if (affectedSections.length) await db.sections.bulkPut(affectedSections);
            if (affectedTasks.length) await db.tasks.bulkPut(affectedTasks);
          });
          const restoredMap = new Map(affectedTasks.map((t) => [t.id, t]));
          set({
            projects: [...get().projects, snapshotProj].sort((a, b) => a.order - b.order),
            sections: [...get().sections, ...affectedSections],
            tasks: get().tasks.map((t) => restoredMap.get(t.id) ?? t),
          });
        }
      );
    },

    reorderProjects: async (orderedIds) => {
      const map = new Map<string, number>();
      orderedIds.forEach((id, i) => map.set(id, i));
      const updated = get()
        .projects.map((p) => (map.has(p.id) ? { ...p, order: map.get(p.id)! } : p))
        .sort((a, b) => a.order - b.order);
      await db.projects.bulkPut(updated);
      set({ projects: updated });
    },

    createSection: async (projectId, title) => {
      const siblings = get().sections.filter((s) => s.projectId === projectId);
      const maxOrder = siblings.reduce((m, s) => Math.max(m, s.order), -1);
      const sec: ProjectSection = {
        id: createId('sec'),
        projectId,
        title: title.trim(),
        order: maxOrder + 1,
      };
      await db.sections.put(sec);
      set({ sections: [...get().sections, sec] });
      return sec;
    },

    deleteSection: async (id) => {
      const existing = get().sections.find((s) => s.id === id);
      if (!existing) return;
      const affectedTasks = get().tasks.filter((t) => t.sectionId === id);
      const clearedTasks = affectedTasks.map((t) => ({ ...t, sectionId: null }));

      await db.transaction('rw', [db.sections, db.tasks], async () => {
        await db.sections.delete(id);
        if (clearedTasks.length) await db.tasks.bulkPut(clearedTasks);
      });

      const clearedMap = new Map(clearedTasks.map((t) => [t.id, t]));
      set({
        sections: get().sections.filter((s) => s.id !== id),
        tasks: get().tasks.map((t) => clearedMap.get(t.id) ?? t),
      });

      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar' ? `تم حذف قسم "${existing.title}"` : `Deleted section "${existing.title}"`,
        async () => {
          await db.transaction('rw', [db.sections, db.tasks], async () => {
            await db.sections.put(existing);
            if (affectedTasks.length) await db.tasks.bulkPut(affectedTasks);
          });
          const restoredMap = new Map(affectedTasks.map((t) => [t.id, t]));
          set({
            sections: [...get().sections, existing],
            tasks: get().tasks.map((t) => restoredMap.get(t.id) ?? t),
          });
        }
      );
    },

    ensureLabelByName: async (name, color = '#0f766e') => {
      const clean = name.trim();
      const found = get().labels.find((l) => l.name.toLowerCase() === clean.toLowerCase());
      if (found) return found;
      return get().createLabel(clean, color);
    },

    ensureProjectByName: async (name) => {
      const clean = name.trim();
      const found = get().projects.find((p) => p.name.toLowerCase() === clean.toLowerCase());
      if (found) return found;
      return get().createProject(clean, '#0f766e', 'folder');
    },

    createLabel: async (name, color) => {
      const label: Label = {
        id: createId('lbl'),
        name: name.trim(),
        color,
      };
      await db.labels.put(label);
      set({ labels: [...get().labels, label] });
      return label;
    },

    deleteLabel: async (id) => {
      const existing = get().labels.find((l) => l.id === id);
      if (!existing) return;
      const affected = get().tasks.filter((t) => t.labelIds.includes(id));
      const updated = affected.map((t) => ({
        ...t,
        labelIds: t.labelIds.filter((lid) => lid !== id),
      }));
      await db.transaction('rw', [db.labels, db.tasks], async () => {
        await db.labels.delete(id);
        if (updated.length) await db.tasks.bulkPut(updated);
      });
      const updMap = new Map(updated.map((t) => [t.id, t]));
      set({
        labels: get().labels.filter((l) => l.id !== id),
        tasks: get().tasks.map((t) => updMap.get(t.id) ?? t),
      });
      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar' ? `تم حذف وسم "${existing.name}"` : `Deleted label "${existing.name}"`,
        async () => {
          await db.transaction('rw', [db.labels, db.tasks], async () => {
            await db.labels.put(existing);
            if (affected.length) await db.tasks.bulkPut(affected);
          });
          const restMap = new Map(affected.map((t) => [t.id, t]));
          set({
            labels: [...get().labels, existing],
            tasks: get().tasks.map((t) => restMap.get(t.id) ?? t),
          });
        }
      );
    },

    loadSampleData: async () => {
      await seedSampleData();
      await get().hydrate();
    },

    removeSampleData: async () => {
      await removeSampleDataFromDb();
      await get().hydrate();
    },

    eraseAllData: async () => {
      await clearAllDatabaseTables();
      await get().hydrate();
    },
  };
});
