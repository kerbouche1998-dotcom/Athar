import { create } from 'zustand';
import {
  clearAllDatabaseTables,
  createId,
  db,
  removeSampleDataFromDb,
  seedSampleData,
} from '../db/database';
import { hapticsService } from '../services/hapticsService';
import { notificationService } from '../services/notificationService';
import type {
  BoardColumn,
  ChecklistItem,
  CountdownItem,
  CustomFieldDefinition,
  CustomFieldValue,
  DailyLog,
  EisenhowerQuadrant,
  FocusSession,
  HistoryEntry,
  Label,
  Language,
  PrayerAnchor,
  Priority,
  Project,
  ProjectSection,
  ProjectTemplate,
  ProjectViewMode,
  Routine,
  RoutineCompletion,
  RoutineDurationType,
  RoutineRepeatType,
  SavedFilter,
  SubtaskNode,
  Task,
  TaskStatus,
  TaskTemplate,
  TrashItem,
} from '../types';
import { addDaysISO, getEffectiveTodayISO } from '../utils/dates';
import { getTaskPriorityXP } from '../utils/motivation';
import { computeNextOccurrence, isRecurrencePastEndDate } from '../utils/recurrence';
import {
  applyRoutineEditFromToday,
  buildCompletionSet,
  computeRoutineEndDate,
  makeCompletionId,
  type RoutineRuleEditPatch,
} from '../utils/routines';
import { generateBulkTestTasks } from '../utils/testDataGenerator';
import { createTrashItem, partitionExpiredTrash } from '../utils/trash';
import { getStarterPackById, type StarterPack } from '../utils/starterPacks';
import {
  buildProjectTemplateFromProject,
  buildTaskTemplateFromTask,
  instantiateProjectFromTemplate,
  instantiateTaskFromTemplate,
} from '../utils/templates';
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
  prayerAnchor?: PrayerAnchor | null;
  isEvening?: boolean;
  priority?: Priority;
  projectId?: string | null;
  sectionId?: string | null;
  boardColumnId?: string | null;
  labelIds?: string[];
  subtasks?: SubtaskNode[];
  checklist?: ChecklistItem[];
  recurrence?: Task['recurrence'];
  estimatedMinutes?: number | null;
  reminders?: Task['reminders'];
  customFields?: Record<string, CustomFieldValue>;
  pinned?: boolean;
}

export interface CreateRoutineInput {
  title: string;
  notes?: string;
  repeatType: RoutineRepeatType;
  weekdays?: number[];
  intervalDays?: number;
  startDate?: string;
  durationType: RoutineDurationType;
  durationDays?: number | null;
  endDate?: string | null;
  timeOfDay?: string | null;
  prayerAnchor?: PrayerAnchor | null;
  reminderOffsetMinutes?: number | null;
  projectId?: string | null;
  labelIds?: string[];
  priority?: Priority;
}

export interface CelebrationEvent {
  id: string;
  xp: number;
}

interface TaskStoreState {
  tasks: Task[];
  projects: Project[];
  sections: ProjectSection[];
  labels: Label[];
  history: HistoryEntry[];
  routines: Routine[];
  routineCompletions: RoutineCompletion[];
  focusSessions: FocusSession[];
  dailyLogs: DailyLog[];
  customFields: CustomFieldDefinition[];
  taskTemplates: TaskTemplate[];
  projectTemplates: ProjectTemplate[];
  savedFilters: SavedFilter[];
  countdowns: CountdownItem[];
  trash: TrashItem[];
  initialized: boolean;
  loading: boolean;
  selectedTaskIds: string[];
  undoToast: UndoToastItem | null;
  celebration: CelebrationEvent | null;
  activeTaskDetailId: string | null;
  activeRoutineDetailId: string | null;
  schedulePickerTaskId: string | null;
  quickAddOpen: boolean;
  quickAddDefaults: Partial<CreateTaskInput> | null;
  morningPlanningOpen: boolean;
  eveningReviewOpen: boolean;

  hydrate: () => Promise<void>;
  setQuickAddOpen: (open: boolean, defaults?: Partial<CreateTaskInput> | null) => void;
  setActiveTaskDetailId: (id: string | null) => void;
  setActiveRoutineDetailId: (id: string | null) => void;
  setSchedulePickerTaskId: (id: string | null) => void;
  setMorningPlanningOpen: (open: boolean) => void;
  setEveningReviewOpen: (open: boolean) => void;
  dismissToast: () => void;
  triggerCelebration: (xp: number) => void;
  dismissCelebration: () => void;
  recordFocusSession: (session: Omit<FocusSession, 'id'>) => Promise<FocusSession>;
  upsertDailyLog: (
    dateISO: string,
    patch: Partial<Omit<DailyLog, 'dateISO' | 'updatedAt'>>
  ) => Promise<DailyLog>;

  // Task operations
  createTask: (input: CreateTaskInput) => Promise<Task>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  toggleTaskCompletion: (id: string) => Promise<void>;
  toggleTaskPin: (id: string) => Promise<void>;
  postponeTaskToTomorrow: (id: string) => Promise<void>;
  archiveTask: (id: string) => Promise<void>;
  setTaskEisenhowerOverride: (id: string, quadrant: EisenhowerQuadrant | null) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  reorderTasks: (orderedIds: string[]) => Promise<void>;
  rescheduleOverdueToToday: () => Promise<void>;
  moveTaskToBoardColumn: (taskId: string, columnId: string | null, isDoneColumn: boolean) => Promise<void>;

  // Routine operations
  createRoutine: (input: CreateRoutineInput) => Promise<Routine>;
  updateRoutineFromToday: (id: string, patch: RoutineRuleEditPatch) => Promise<void>;
  toggleRoutineCompletion: (routineId: string, dateISO: string) => Promise<void>;
  extendRoutine: (id: string, extraDays: number | 'forever') => Promise<void>;
  archiveRoutine: (id: string, archived?: boolean) => Promise<void>;
  deleteRoutine: (id: string) => Promise<void>;

  // Multi-select
  toggleSelectTask: (id: string) => void;
  selectMultipleTasks: (ids: string[]) => void;
  clearSelection: () => void;
  bulkCompleteSelected: () => Promise<void>;
  bulkPostponeSelected: () => Promise<void>;
  bulkDeleteSelected: () => Promise<void>;

  // Projects & sections & board columns & labels
  createProject: (name: string, color: string, icon: string, viewMode?: ProjectViewMode) => Promise<Project>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  reorderProjects: (orderedIds: string[]) => Promise<void>;
  createSection: (projectId: string, title: string) => Promise<ProjectSection>;
  deleteSection: (id: string) => Promise<void>;
  ensureProjectBoardColumns: (projectId: string) => Promise<BoardColumn[]>;
  addBoardColumn: (projectId: string, title: string, color: string, isDone?: boolean) => Promise<BoardColumn | null>;
  updateBoardColumn: (projectId: string, columnId: string, patch: Partial<BoardColumn>) => Promise<void>;
  moveBoardColumn: (projectId: string, columnId: string, direction: -1 | 1) => Promise<void>;
  deleteBoardColumn: (projectId: string, columnId: string) => Promise<void>;
  ensureLabelByName: (name: string, color?: string) => Promise<Label>;
  ensureProjectByName: (name: string) => Promise<Project>;
  createLabel: (name: string, color: string) => Promise<Label>;
  updateLabel: (id: string, patch: Partial<Omit<Label, 'id'>>) => Promise<void>;
  mergeLabels: (sourceId: string, targetId: string) => Promise<void>;
  deleteLabel: (id: string) => Promise<void>;

  // Custom fields
  createCustomField: (
    input: Omit<CustomFieldDefinition, 'id' | 'order' | 'createdAt'>
  ) => Promise<CustomFieldDefinition>;
  updateCustomField: (
    id: string,
    patch: Partial<Omit<CustomFieldDefinition, 'id' | 'createdAt'>>
  ) => Promise<void>;
  moveCustomField: (id: string, direction: -1 | 1) => Promise<void>;
  deleteCustomField: (id: string) => Promise<void>;

  // Templates
  saveTaskAsTemplate: (taskId: string, name?: string) => Promise<TaskTemplate | null>;
  createTaskTemplate: (
    input: Omit<TaskTemplate, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<TaskTemplate>;
  updateTaskTemplate: (
    id: string,
    patch: Partial<Omit<TaskTemplate, 'id' | 'createdAt'>>
  ) => Promise<void>;
  deleteTaskTemplate: (id: string) => Promise<void>;
  createTaskFromTemplate: (
    templateId: string,
    options?: { dueDate?: string | null; projectId?: string | null; sectionId?: string | null }
  ) => Promise<Task | null>;
  saveProjectAsTemplate: (projectId: string, name?: string) => Promise<ProjectTemplate | null>;
  updateProjectTemplate: (
    id: string,
    patch: Partial<Omit<ProjectTemplate, 'id' | 'createdAt'>>
  ) => Promise<void>;
  deleteProjectTemplate: (id: string) => Promise<void>;
  createProjectFromTemplate: (
    templateId: string,
    startDateISO: string,
    projectName?: string
  ) => Promise<Project | null>;

  // Saved filters
  createSavedFilter: (
    input: Omit<SavedFilter, 'id' | 'order' | 'createdAt' | 'updatedAt'>
  ) => Promise<SavedFilter>;
  updateSavedFilter: (
    id: string,
    patch: Partial<Omit<SavedFilter, 'id' | 'createdAt'>>
  ) => Promise<void>;
  deleteSavedFilter: (id: string) => Promise<void>;

  // Countdowns
  createCountdown: (
    input: Omit<CountdownItem, 'id' | 'createdAt' | 'updatedAt'>
  ) => Promise<CountdownItem>;
  updateCountdown: (
    id: string,
    patch: Partial<Omit<CountdownItem, 'id' | 'createdAt'>>
  ) => Promise<void>;
  deleteCountdown: (id: string) => Promise<void>;

  // Starter packs
  installStarterPack: (
    packId: StarterPack['id'],
    lang: Language
  ) => Promise<{ routinesAdded: number; templatesAdded: number }>;

  // Trash operations
  restoreTrashItem: (trashId: string) => Promise<{ restored: boolean; parentMissing: boolean }>;
  permanentlyDeleteTrashItem: (trashId: string) => Promise<void>;
  emptyTrash: () => Promise<void>;
  purgeExpiredTrash: () => Promise<number>;

  // Diagnostics & test data
  generateTestTasks: (count?: number) => Promise<number>;
  deleteTestTasks: () => Promise<number>;

  // Notification resync (e.g., when prayer settings change)
  resyncAllNotifications: () => void;

  // Data management
  loadSampleData: () => Promise<void>;
  removeSampleData: () => Promise<void>;
  eraseAllData: () => Promise<void>;
}

let toastTimer: number | null = null;
let celebrationTimer: number | null = null;
const inFlightTaskToggles = new Set<string>();
const inFlightRoutineToggles = new Set<string>();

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

  const triggerCelebration = (xp: number) => {
    if (!useSettingsStore.getState().featureFlags.motivation) return;
    if (celebrationTimer !== null && typeof window !== 'undefined') {
      window.clearTimeout(celebrationTimer);
    }
    const id = createId('cel');
    set({ celebration: { id, xp } });
    if (typeof window !== 'undefined') {
      celebrationTimer = window.setTimeout(() => {
        if (get().celebration?.id === id) {
          set({ celebration: null });
        }
      }, 1400);
    }
  };

  const syncNotifications = (
    tasks: Task[],
    routines: Routine[] = get().routines,
    completions: RoutineCompletion[] = get().routineCompletions
  ) => {
    const { language, featureFlags, dayStartsAt, planning, prayer } = useSettingsStore.getState();
    const effectiveToday = getEffectiveTodayISO(dayStartsAt);
    if (featureFlags.reminders) {
      notificationService.syncUpcomingReminders(tasks, language, prayer, featureFlags.prayerTimes);
      if (featureFlags.dailyRoutines) {
        notificationService.syncRoutineReminders(
          routines,
          effectiveToday,
          buildCompletionSet(completions),
          language,
          prayer,
          featureFlags.prayerTimes
        );
      }
      notificationService.syncPlanningReminders(planning, featureFlags, effectiveToday, language);
    }
    notificationService.syncPrayerNotifications(prayer, featureFlags.prayerTimes, language);
  };

  return {
    tasks: [],
    projects: [],
    sections: [],
    labels: [],
    history: [],
    routines: [],
    routineCompletions: [],
    focusSessions: [],
    dailyLogs: [],
    customFields: [],
    taskTemplates: [],
    projectTemplates: [],
    savedFilters: [],
    countdowns: [],
    trash: [],
    initialized: false,
    loading: true,
    selectedTaskIds: [],
    undoToast: null,
    celebration: null,
    activeTaskDetailId: null,
    activeRoutineDetailId: null,
    schedulePickerTaskId: null,
    quickAddOpen: false,
    quickAddDefaults: null,
    morningPlanningOpen: false,
    eveningReviewOpen: false,

    hydrate: async () => {
      set({ loading: true });
      const [
        tasks,
        projects,
        sections,
        labels,
        history,
        routines,
        routineCompletions,
        focusSessions,
        dailyLogs,
        customFields,
        taskTemplates,
        projectTemplates,
        savedFilters,
        countdowns,
        trashRaw,
      ] = await Promise.all([
        db.tasks.toArray(),
        db.projects.orderBy('order').toArray(),
        db.sections.orderBy('order').toArray(),
        db.labels.toArray(),
        db.history.reverse().sortBy('completedAt'),
        db.routines.orderBy('order').toArray(),
        db.routineCompletions.toArray(),
        db.focusSessions.toArray(),
        db.dailyLogs.toArray(),
        db.customFields.orderBy('order').toArray(),
        db.taskTemplates.toArray(),
        db.projectTemplates.toArray(),
        db.savedFilters.orderBy('order').toArray(),
        db.countdowns.toArray(),
        db.trash.toArray(),
      ]);

      const { dayStartsAt } = useSettingsStore.getState();
      const effectiveToday = getEffectiveTodayISO(dayStartsAt);
      const { active: activeTrash, expired: expiredTrash } = partitionExpiredTrash(
        trashRaw,
        effectiveToday
      );
      if (expiredTrash.length > 0) {
        await db.trash.bulkDelete(expiredTrash.map((x) => x.id));
      }

      set({
        tasks,
        projects,
        sections,
        labels,
        history: history.reverse(),
        routines,
        routineCompletions,
        focusSessions,
        dailyLogs: dailyLogs.sort((a, b) => b.dateISO.localeCompare(a.dateISO)),
        customFields,
        taskTemplates: taskTemplates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        projectTemplates: projectTemplates.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
        savedFilters,
        countdowns: countdowns.sort((a, b) => a.targetDate.localeCompare(b.targetDate)),
        trash: activeTrash.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt)),
        initialized: true,
        loading: false,
      });
      syncNotifications(tasks, routines, routineCompletions);
    },

    setQuickAddOpen: (open, defaults = null) =>
      set({ quickAddOpen: open, quickAddDefaults: defaults }),

    setActiveTaskDetailId: (id) => set({ activeTaskDetailId: id }),

    setActiveRoutineDetailId: (id) => set({ activeRoutineDetailId: id }),

    setSchedulePickerTaskId: (id) => set({ schedulePickerTaskId: id }),

    setMorningPlanningOpen: (open) => set({ morningPlanningOpen: open }),

    setEveningReviewOpen: (open) => set({ eveningReviewOpen: open }),

    dismissToast: () => set({ undoToast: null }),

    triggerCelebration,

    dismissCelebration: () => set({ celebration: null }),

    recordFocusSession: async (sessionInput) => {
      const session: FocusSession = {
        ...sessionInput,
        id: createId('focus'),
      };
      await db.focusSessions.put(session);
      set({ focusSessions: [session, ...get().focusSessions] });
      return session;
    },

    upsertDailyLog: async (dateISO, patch) => {
      const existing = get().dailyLogs.find((d) => d.dateISO === dateISO);
      const next: DailyLog = {
        dateISO,
        note: existing?.note ?? '',
        mood: existing?.mood ?? null,
        topPriorityTaskIds: existing?.topPriorityTaskIds ?? [],
        morningPlanCompletedAt: existing?.morningPlanCompletedAt ?? null,
        eveningReviewCompletedAt: existing?.eveningReviewCompletedAt ?? null,
        isSample: false,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db.dailyLogs.put(next);
      const others = get().dailyLogs.filter((d) => d.dateISO !== dateISO);
      set({
        dailyLogs: [next, ...others].sort((a, b) => b.dateISO.localeCompare(a.dateISO)),
      });
      return next;
    },

    createTask: async (input) => {
      const now = new Date().toISOString();
      const maxOrder = get().tasks.reduce((max, t) => Math.max(max, t.order), -1);
      const { newTaskDefaults, featureFlags } = useSettingsStore.getState();
      const useDefaults = featureFlags.customGesturesAndDefaults;

      const resolvedProjectId =
        input.projectId !== undefined
          ? input.projectId
          : useDefaults
            ? newTaskDefaults.projectId
            : null;
      const resolvedPriority =
        input.priority !== undefined
          ? input.priority
          : useDefaults
            ? newTaskDefaults.priority
            : 4;
      const resolvedEstimated =
        input.estimatedMinutes !== undefined
          ? input.estimatedMinutes
          : useDefaults
            ? newTaskDefaults.estimatedMinutes
            : null;
      const resolvedReminders =
        input.reminders !== undefined
          ? input.reminders
          : useDefaults &&
              featureFlags.reminders &&
              newTaskDefaults.reminderOffsetMinutes !== null &&
              (input.dueDate !== null && input.dueDate !== undefined)
            ? [{ id: createId('rem'), offsetMinutes: newTaskDefaults.reminderOffsetMinutes }]
            : [];

      const task: Task = {
        id: createId('task'),
        title: input.title.trim(),
        notes: input.notes ?? '',
        status: input.status ?? 'active',
        dueDate: input.dueDate ?? null,
        dueTime: input.dueTime ?? null,
        prayerAnchor: input.prayerAnchor ?? null,
        isEvening: Boolean(input.isEvening),
        priority: resolvedPriority,
        projectId: resolvedProjectId,
        sectionId: input.sectionId ?? null,
        boardColumnId: input.boardColumnId ?? input.sectionId ?? null,
        labelIds: input.labelIds ?? [],
        subtasks: input.subtasks ?? [],
        checklist: input.checklist ?? [],
        reminders: resolvedReminders,
        recurrence: input.recurrence ?? null,
        estimatedMinutes: resolvedEstimated,
        pinned: Boolean(input.pinned),
        customFields: input.customFields ?? {},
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

    toggleTaskPin: async (id) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const nextPinned = !existing.pinned;
      await get().updateTask(id, { pinned: nextPinned });
      const lang = useSettingsStore.getState().language;
      showToast(
        lang === 'ar'
          ? nextPinned
            ? 'تم تثبيت المهمة'
            : 'تم إلغاء تثبيت المهمة'
          : nextPinned
            ? 'Task pinned'
            : 'Task unpinned',
        async () => {
          await get().updateTask(id, { pinned: !nextPinned });
        }
      );
    },

    toggleTaskCompletion: async (id) => {
      if (inFlightTaskToggles.has(id)) return;
      inFlightTaskToggles.add(id);
      try {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const { language, featureFlags, dayStartsAt } = useSettingsStore.getState();
      const lang = language;
      const nowISO = new Date().toISOString();
      const todayISO = getEffectiveTodayISO(dayStartsAt);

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
        priority: existing.priority,
        completedAt: nowISO,
      };

      let spawnedTask: Task | null = null;
      if (featureFlags.recurrence && existing.recurrence) {
        const nextDue = computeNextOccurrence(existing.dueDate, existing.recurrence, todayISO);
        if (!isRecurrencePastEndDate(nextDue, existing.recurrence)) {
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
      }

      await db.transaction('rw', [db.tasks, db.history], async () => {
        await db.tasks.put(completedTask);
        await db.history.put(historyEntry);
        if (spawnedTask) await db.tasks.put(spawnedTask);
      });

      const nextTasks = get()
        .tasks.map((t) => (t.id === id ? completedTask : t))
        .concat(spawnedTask ? [spawnedTask] : []);

      const prevHistory = get().history;
      const { dailyGoal } = useSettingsStore.getState();
      const effectiveToday = getEffectiveTodayISO(dayStartsAt);
      let completedBefore = 0;
      for (const h of prevHistory) {
        const dt = new Date(h.completedAt);
        if (!Number.isNaN(dt.getTime()) && getEffectiveTodayISO(dayStartsAt, dt) === effectiveToday) {
          completedBefore += 1;
        }
      }
      if (completedBefore < dailyGoal && completedBefore + 1 >= dailyGoal) {
        hapticsService.success();
      } else {
        hapticsService.light();
      }

      set({
        tasks: nextTasks,
        history: [historyEntry, ...prevHistory],
      });
      notificationService.cancelAllForTask(id);
      syncNotifications(nextTasks);
      triggerCelebration(getTaskPriorityXP(existing.priority));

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
      } finally {
        inFlightTaskToggles.delete(id);
      }
    },

    moveTaskToBoardColumn: async (taskId, columnId, isDoneColumn) => {
      const task = get().tasks.find((t) => t.id === taskId);
      if (!task) return;
      const sectionExists = columnId
        ? get().sections.some((s) => s.id === columnId)
        : false;

      await get().updateTask(taskId, {
        boardColumnId: columnId,
        sectionId: sectionExists ? columnId : task.sectionId,
      });

      if (isDoneColumn && task.status !== 'completed') {
        await get().toggleTaskCompletion(taskId);
      } else if (!isDoneColumn && task.status === 'completed') {
        await get().toggleTaskCompletion(taskId);
      }
    },

    postponeTaskToTomorrow: async (id) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const { language: lang, dayStartsAt } = useSettingsStore.getState();
      const prevDueDate = existing.dueDate;
      const prevEvening = existing.isEvening;
      const tomorrow = addDaysISO(getEffectiveTodayISO(dayStartsAt), 1);
      await get().updateTask(id, { dueDate: tomorrow, isEvening: false });
      showToast(
        lang === 'ar' ? 'تم تأجيل المهمة للغد' : 'Postponed to tomorrow',
        async () => {
          await get().updateTask(id, { dueDate: prevDueDate, isEvening: prevEvening });
        }
      );
    },

    archiveTask: async (id) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const lang = useSettingsStore.getState().language;
      const prevStatus = existing.status;
      await get().updateTask(id, { status: 'archived' });
      notificationService.cancelAllForTask(id);
      showToast(
        lang === 'ar' ? `تمت أرشفة "${existing.title}"` : `Archived "${existing.title}"`,
        async () => {
          await get().updateTask(id, { status: prevStatus });
        }
      );
    },

    setTaskEisenhowerOverride: async (id, quadrant) => {
      await get().updateTask(id, { eisenhowerOverride: quadrant });
    },

    deleteTask: async (id) => {
      const existing = get().tasks.find((t) => t.id === id);
      if (!existing) return;
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const snapshot = { ...existing };
      const trashItem = createTrashItem({
        id: createId('trash'),
        entityType: 'task',
        entityId: id,
        label: snapshot.title,
        originalParentId: snapshot.projectId,
        payload: snapshot,
        retentionDays: trashRetentionDays,
        todayISO: getEffectiveTodayISO(dayStartsAt),
      });

      await db.transaction('rw', [db.tasks, db.trash], async () => {
        await db.tasks.delete(id);
        await db.trash.put(trashItem);
      });
      notificationService.cancelAllForTask(id);
      set({
        tasks: get().tasks.filter((t) => t.id !== id),
        trash: [trashItem, ...get().trash],
        selectedTaskIds: get().selectedTaskIds.filter((sid) => sid !== id),
        activeTaskDetailId: get().activeTaskDetailId === id ? null : get().activeTaskDetailId,
      });

      showToast(
        lang === 'ar'
          ? `تم نقل "${snapshot.title}" إلى سلة المحذوفات`
          : `Moved "${snapshot.title}" to Trash`,
        async () => {
          await get().restoreTrashItem(trashItem.id);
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
      const { dayStartsAt } = useSettingsStore.getState();
      const today = getEffectiveTodayISO(dayStartsAt);
      const overdue = get().tasks.filter(
        (t) => t.status === 'active' && t.dueDate && t.dueDate < today
      );
      if (overdue.length === 0) return;
      const prevDates = overdue.map((t) => ({ id: t.id, dueDate: t.dueDate }));
      const updated = overdue.map((t) => ({
        ...t,
        dueDate: today,
        updatedAt: new Date().toISOString(),
      }));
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

    createRoutine: async (input) => {
      const { dayStartsAt } = useSettingsStore.getState();
      const effectiveToday = getEffectiveTodayISO(dayStartsAt);
      const startDate = input.startDate || effectiveToday;
      const durationDays =
        input.durationType === 'days' ? Math.max(1, input.durationDays ?? 30) : null;
      const endDate = computeRoutineEndDate(
        startDate,
        input.durationType,
        durationDays,
        input.endDate ?? null
      );
      const maxOrder = get().routines.reduce((m, r) => Math.max(m, r.order), -1);
      const nowISO = new Date().toISOString();

      const routine: Routine = {
        id: createId('routine'),
        title: input.title.trim(),
        notes: input.notes ?? '',
        repeatType: input.repeatType,
        weekdays: input.weekdays ?? [],
        intervalDays: Math.max(1, input.intervalDays ?? 1),
        startDate,
        durationType: input.durationType,
        durationDays,
        endDate,
        ruleEffectiveFrom: startDate,
        historySegments: [],
        timeOfDay: input.timeOfDay ?? null,
        prayerAnchor: input.prayerAnchor ?? null,
        reminderOffsetMinutes:
          input.reminderOffsetMinutes !== undefined ? input.reminderOffsetMinutes : null,
        projectId: input.projectId ?? null,
        labelIds: input.labelIds ?? [],
        priority: input.priority ?? 4,
        archived: false,
        order: maxOrder + 1,
        isSample: false,
        createdAt: nowISO,
        updatedAt: nowISO,
      };

      await db.routines.put(routine);
      const nextRoutines = [...get().routines, routine];
      set({ routines: nextRoutines });
      syncNotifications(get().tasks, nextRoutines, get().routineCompletions);
      return routine;
    },

    updateRoutineFromToday: async (id, patch) => {
      const existing = get().routines.find((r) => r.id === id);
      if (!existing) return;
      const { dayStartsAt } = useSettingsStore.getState();
      const effectiveToday = getEffectiveTodayISO(dayStartsAt);
      const updated = applyRoutineEditFromToday(existing, patch, effectiveToday);
      await db.routines.put(updated);
      const nextRoutines = get().routines.map((r) => (r.id === id ? updated : r));
      set({ routines: nextRoutines });
      syncNotifications(get().tasks, nextRoutines, get().routineCompletions);
    },

    toggleRoutineCompletion: async (routineId, dateISO) => {
      const compId = makeCompletionId(routineId, dateISO);
      if (inFlightRoutineToggles.has(compId)) return;
      inFlightRoutineToggles.add(compId);
      try {
        const existing = get().routineCompletions.find((c) => c.id === compId);
        let nextCompletions: RoutineCompletion[];

        if (existing) {
          await db.routineCompletions.delete(compId);
          nextCompletions = get().routineCompletions.filter((c) => c.id !== compId);
        } else {
          const entry: RoutineCompletion = {
            id: compId,
            routineId,
            dateISO,
            status: 'done',
            completedAt: new Date().toISOString(),
          };
          await db.routineCompletions.put(entry);
          nextCompletions = [...get().routineCompletions, entry];
          hapticsService.success();
        }

        set({ routineCompletions: nextCompletions });
        syncNotifications(get().tasks, get().routines, nextCompletions);
      } finally {
        inFlightRoutineToggles.delete(compId);
      }
    },

    extendRoutine: async (id, extraDays) => {
      const existing = get().routines.find((r) => r.id === id);
      if (!existing) return;
      const { dayStartsAt } = useSettingsStore.getState();
      const effectiveToday = getEffectiveTodayISO(dayStartsAt);
      const nowISO = new Date().toISOString();

      let updated: Routine;
      if (extraDays === 'forever') {
        updated = {
          ...existing,
          durationType: 'forever',
          durationDays: null,
          endDate: null,
          archived: false,
          updatedAt: nowISO,
        };
      } else {
        const baseEnd =
          existing.endDate && existing.endDate >= effectiveToday
            ? existing.endDate
            : addDaysISO(effectiveToday, -1);
        const nextEndDate = addDaysISO(baseEnd, extraDays);
        const nextDurationDays =
          existing.durationType === 'days' && existing.durationDays
            ? existing.durationDays + extraDays
            : null;
        updated = {
          ...existing,
          durationType: existing.durationType === 'until' ? 'until' : 'days',
          durationDays: nextDurationDays,
          endDate: nextEndDate,
          archived: false,
          updatedAt: nowISO,
        };
      }

      await db.routines.put(updated);
      const nextRoutines = get().routines.map((r) => (r.id === id ? updated : r));
      set({ routines: nextRoutines });
      syncNotifications(get().tasks, nextRoutines, get().routineCompletions);
    },

    archiveRoutine: async (id, archived = true) => {
      const existing = get().routines.find((r) => r.id === id);
      if (!existing) return;
      const updated: Routine = {
        ...existing,
        archived,
        updatedAt: new Date().toISOString(),
      };
      await db.routines.put(updated);
      const nextRoutines = get().routines.map((r) => (r.id === id ? updated : r));
      set({ routines: nextRoutines });
      syncNotifications(get().tasks, nextRoutines, get().routineCompletions);
    },

    deleteRoutine: async (id) => {
      const existing = get().routines.find((r) => r.id === id);
      if (!existing) return;
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const snapshot = { ...existing };
      const relatedCompletions = get().routineCompletions.filter((c) => c.routineId === id);
      const trashItem = createTrashItem({
        id: createId('trash'),
        entityType: 'routine',
        entityId: id,
        label: snapshot.title,
        originalParentId: snapshot.projectId,
        payload: snapshot,
        related: { routineCompletions: relatedCompletions },
        retentionDays: trashRetentionDays,
        todayISO: getEffectiveTodayISO(dayStartsAt),
      });

      await db.transaction('rw', [db.routines, db.routineCompletions, db.trash], async () => {
        await db.routines.delete(id);
        if (relatedCompletions.length) {
          await db.routineCompletions.bulkDelete(relatedCompletions.map((c) => c.id));
        }
        await db.trash.put(trashItem);
      });

      const nextRoutines = get().routines.filter((r) => r.id !== id);
      const nextCompletions = get().routineCompletions.filter((c) => c.routineId !== id);
      set({
        routines: nextRoutines,
        routineCompletions: nextCompletions,
        trash: [trashItem, ...get().trash],
        activeRoutineDetailId:
          get().activeRoutineDetailId === id ? null : get().activeRoutineDetailId,
      });
      syncNotifications(get().tasks, nextRoutines, nextCompletions);

      showToast(
        lang === 'ar'
          ? `تم نقل الروتين "${snapshot.title}" إلى سلة المحذوفات`
          : `Moved routine "${snapshot.title}" to Trash`,
        async () => {
          await get().restoreTrashItem(trashItem.id);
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
        priority: t.priority,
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
      const { language: lang, dayStartsAt } = useSettingsStore.getState();
      const tomorrow = addDaysISO(getEffectiveTodayISO(dayStartsAt), 1);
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
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const todayISO = getEffectiveTodayISO(dayStartsAt);
      const prevSnapshot = get().tasks.filter((t) => ids.includes(t.id));
      const batchId = createId('batch');
      const trashItems = prevSnapshot.map((t) =>
        createTrashItem({
          id: createId('trash'),
          entityType: 'task',
          entityId: t.id,
          label: t.title,
          originalParentId: t.projectId,
          payload: t,
          batchId,
          retentionDays: trashRetentionDays,
          todayISO,
        })
      );

      await db.transaction('rw', [db.tasks, db.trash], async () => {
        await db.tasks.bulkDelete(ids);
        await db.trash.bulkPut(trashItems);
      });
      ids.forEach((id) => notificationService.cancelAllForTask(id));
      const idSet = new Set(ids);
      set({
        tasks: get().tasks.filter((t) => !idSet.has(t.id)),
        trash: [...trashItems, ...get().trash],
        selectedTaskIds: [],
      });
      showToast(
        lang === 'ar'
          ? `تم نقل ${ids.length} مهام إلى سلة المحذوفات`
          : `Moved ${ids.length} tasks to Trash`,
        async () => {
          await db.transaction('rw', [db.tasks, db.trash], async () => {
            await db.tasks.bulkPut(prevSnapshot);
            await db.trash.bulkDelete(trashItems.map((x) => x.id));
          });
          const trIds = new Set(trashItems.map((x) => x.id));
          const restored = [...get().tasks, ...prevSnapshot];
          set({
            tasks: restored,
            trash: get().trash.filter((x) => !trIds.has(x.id)),
          });
          syncNotifications(restored);
        }
      );
    },

    createProject: async (name, color, icon, viewMode = 'list') => {
      const maxOrder = get().projects.reduce((m, p) => Math.max(m, p.order), -1);
      const lang = useSettingsStore.getState().language;
      const defaultCols: BoardColumn[] = [
        {
          id: createId('col'),
          title: lang === 'ar' ? 'قيد الانتظار' : 'To Do',
          color: '#64748b',
          order: 0,
          isDone: false,
        },
        {
          id: createId('col'),
          title: lang === 'ar' ? 'قيد التنفيذ' : 'In Progress',
          color: '#2563eb',
          order: 1,
          isDone: false,
        },
        {
          id: createId('col'),
          title: lang === 'ar' ? 'تم الإنجاز' : 'Done',
          color: '#059669',
          order: 2,
          isDone: true,
        },
      ];
      const project: Project = {
        id: createId('proj'),
        name: name.trim(),
        color,
        icon,
        archived: false,
        order: maxOrder + 1,
        viewMode,
        boardColumns: defaultCols,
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
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const snapshotProj = { ...existing };
      const affectedTasks = get().tasks.filter((t) => t.projectId === id);
      const affectedSections = get().sections.filter((s) => s.projectId === id);

      const trashItem = createTrashItem({
        id: createId('trash'),
        entityType: 'project',
        entityId: id,
        label: snapshotProj.name,
        payload: snapshotProj,
        related: {
          sections: affectedSections,
          tasks: affectedTasks,
        },
        retentionDays: trashRetentionDays,
        todayISO: getEffectiveTodayISO(dayStartsAt),
      });

      await db.transaction('rw', [db.projects, db.sections, db.tasks, db.trash], async () => {
        await db.projects.delete(id);
        if (affectedSections.length) {
          await db.sections.bulkDelete(affectedSections.map((s) => s.id));
        }
        if (affectedTasks.length) {
          await db.tasks.bulkDelete(affectedTasks.map((t) => t.id));
        }
        await db.trash.put(trashItem);
      });

      affectedTasks.forEach((t) => notificationService.cancelAllForTask(t.id));
      const removedTaskIds = new Set(affectedTasks.map((t) => t.id));
      const nextTasks = get().tasks.filter((t) => !removedTaskIds.has(t.id));
      set({
        projects: get().projects.filter((p) => p.id !== id),
        sections: get().sections.filter((s) => s.projectId !== id),
        tasks: nextTasks,
        trash: [trashItem, ...get().trash],
        selectedTaskIds: get().selectedTaskIds.filter((sid) => !removedTaskIds.has(sid)),
      });
      syncNotifications(nextTasks);

      showToast(
        lang === 'ar'
          ? `تم نقل مشروع "${snapshotProj.name}" ومهامه إلى سلة المحذوفات`
          : `Moved project "${snapshotProj.name}" and its tasks to Trash`,
        async () => {
          await get().restoreTrashItem(trashItem.id);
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

    ensureProjectBoardColumns: async (projectId) => {
      const project = get().projects.find((p) => p.id === projectId);
      if (!project) return [];
      if (project.boardColumns && project.boardColumns.length > 0) {
        return [...project.boardColumns].sort((a, b) => a.order - b.order);
      }
      const lang = useSettingsStore.getState().language;
      const projectSections = get()
        .sections.filter((s) => s.projectId === projectId)
        .sort((a, b) => a.order - b.order);

      const cols: BoardColumn[] =
        projectSections.length > 0
          ? [
              ...projectSections.map((sec, idx) => ({
                id: sec.id,
                title: sec.title,
                color: project.color || '#0f766e',
                order: idx,
                isDone: false,
              })),
              {
                id: createId('col'),
                title: lang === 'ar' ? 'تم الإنجاز' : 'Done',
                color: '#059669',
                order: projectSections.length,
                isDone: true,
              },
            ]
          : [
              {
                id: createId('col'),
                title: lang === 'ar' ? 'قيد الانتظار' : 'To Do',
                color: '#64748b',
                order: 0,
                isDone: false,
              },
              {
                id: createId('col'),
                title: lang === 'ar' ? 'قيد التنفيذ' : 'In Progress',
                color: '#2563eb',
                order: 1,
                isDone: false,
              },
              {
                id: createId('col'),
                title: lang === 'ar' ? 'تم الإنجاز' : 'Done',
                color: '#059669',
                order: 2,
                isDone: true,
              },
            ];

      await get().updateProject(projectId, { boardColumns: cols });
      return cols;
    },

    addBoardColumn: async (projectId, title, color, isDone = false) => {
      const cols = await get().ensureProjectBoardColumns(projectId);
      const next: BoardColumn = {
        id: createId('col'),
        title: title.trim(),
        color,
        order: cols.length,
        isDone,
      };
      const updated = [...cols, next];
      await get().updateProject(projectId, { boardColumns: updated });
      return next;
    },

    updateBoardColumn: async (projectId, columnId, patch) => {
      const cols = await get().ensureProjectBoardColumns(projectId);
      const updated = cols.map((c) => (c.id === columnId ? { ...c, ...patch } : c));
      await get().updateProject(projectId, { boardColumns: updated });
    },

    moveBoardColumn: async (projectId, columnId, direction) => {
      const cols = [...(await get().ensureProjectBoardColumns(projectId))];
      const idx = cols.findIndex((c) => c.id === columnId);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= cols.length) return;
      const [item] = cols.splice(idx, 1);
      cols.splice(nextIdx, 0, item);
      const reindexed = cols.map((c, i) => ({ ...c, order: i }));
      await get().updateProject(projectId, { boardColumns: reindexed });
    },

    deleteBoardColumn: async (projectId, columnId) => {
      const cols = await get().ensureProjectBoardColumns(projectId);
      const filtered = cols
        .filter((c) => c.id !== columnId)
        .map((c, i) => ({ ...c, order: i }));
      await get().updateProject(projectId, { boardColumns: filtered });

      const affected = get().tasks.filter(
        (t) => t.projectId === projectId && t.boardColumnId === columnId
      );
      if (affected.length > 0) {
        const cleared = affected.map((t) => ({ ...t, boardColumnId: null }));
        await db.tasks.bulkPut(cleared);
        const map = new Map(cleared.map((t) => [t.id, t]));
        set({ tasks: get().tasks.map((t) => map.get(t.id) ?? t) });
      }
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

    updateLabel: async (id, patch) => {
      const existing = get().labels.find((l) => l.id === id);
      if (!existing) return;
      const updated: Label = {
        ...existing,
        ...patch,
        name: patch.name !== undefined ? patch.name.trim() : existing.name,
      };
      await db.labels.put(updated);
      set({ labels: get().labels.map((l) => (l.id === id ? updated : l)) });
    },

    mergeLabels: async (sourceId, targetId) => {
      if (sourceId === targetId) return;
      const source = get().labels.find((l) => l.id === sourceId);
      const target = get().labels.find((l) => l.id === targetId);
      if (!source || !target) return;

      const replaceIds = (ids: string[]) => {
        if (!ids.includes(sourceId)) return ids;
        const next = ids.filter((id) => id !== sourceId);
        if (!next.includes(targetId)) next.push(targetId);
        return next;
      };

      const updatedTasks = get()
        .tasks.filter((t) => t.labelIds.includes(sourceId))
        .map((t) => ({ ...t, labelIds: replaceIds(t.labelIds) }));
      const updatedRoutines = get()
        .routines.filter((r) => r.labelIds.includes(sourceId))
        .map((r) => ({ ...r, labelIds: replaceIds(r.labelIds) }));
      const updatedTaskTemplates = get()
        .taskTemplates.filter((tp) => tp.labelIds.includes(sourceId))
        .map((tp) => ({ ...tp, labelIds: replaceIds(tp.labelIds) }));

      await db.transaction(
        'rw',
        [db.labels, db.tasks, db.routines, db.taskTemplates],
        async () => {
          await db.labels.delete(sourceId);
          if (updatedTasks.length) await db.tasks.bulkPut(updatedTasks);
          if (updatedRoutines.length) await db.routines.bulkPut(updatedRoutines);
          if (updatedTaskTemplates.length) await db.taskTemplates.bulkPut(updatedTaskTemplates);
        }
      );

      const tMap = new Map(updatedTasks.map((t) => [t.id, t]));
      const rMap = new Map(updatedRoutines.map((r) => [r.id, r]));
      const tpMap = new Map(updatedTaskTemplates.map((tp) => [tp.id, tp]));

      set({
        labels: get().labels.filter((l) => l.id !== sourceId),
        tasks: get().tasks.map((t) => tMap.get(t.id) ?? t),
        routines: get().routines.map((r) => rMap.get(r.id) ?? r),
        taskTemplates: get().taskTemplates.map((tp) => tpMap.get(tp.id) ?? tp),
      });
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

    createCustomField: async (input) => {
      const maxOrder = get().customFields.reduce((m, f) => Math.max(m, f.order), -1);
      const field: CustomFieldDefinition = {
        ...input,
        id: createId('cf'),
        order: maxOrder + 1,
        createdAt: new Date().toISOString(),
      };
      await db.customFields.put(field);
      set({ customFields: [...get().customFields, field].sort((a, b) => a.order - b.order) });
      return field;
    },

    updateCustomField: async (id, patch) => {
      const existing = get().customFields.find((f) => f.id === id);
      if (!existing) return;
      const updated: CustomFieldDefinition = { ...existing, ...patch };
      await db.customFields.put(updated);
      set({
        customFields: get()
          .customFields.map((f) => (f.id === id ? updated : f))
          .sort((a, b) => a.order - b.order),
      });
    },

    moveCustomField: async (id, direction) => {
      const list = [...get().customFields].sort((a, b) => a.order - b.order);
      const idx = list.findIndex((f) => f.id === id);
      const nextIdx = idx + direction;
      if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
      const [item] = list.splice(idx, 1);
      list.splice(nextIdx, 0, item);
      const reindexed = list.map((f, i) => ({ ...f, order: i }));
      await db.customFields.bulkPut(reindexed);
      set({ customFields: reindexed });
    },

    deleteCustomField: async (id) => {
      const existing = get().customFields.find((f) => f.id === id);
      if (!existing) return;
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const trashItem = createTrashItem({
        id: createId('trash'),
        entityType: 'customField',
        entityId: id,
        label: existing.name,
        payload: existing,
        retentionDays: trashRetentionDays,
        todayISO: getEffectiveTodayISO(dayStartsAt),
      });
      await db.transaction('rw', [db.customFields, db.trash], async () => {
        await db.customFields.delete(id);
        await db.trash.put(trashItem);
      });
      set({
        customFields: get().customFields.filter((f) => f.id !== id),
        trash: [trashItem, ...get().trash],
      });
      showToast(
        lang === 'ar'
          ? `تم نقل الحقل "${existing.name}" إلى سلة المحذوفات`
          : `Moved field "${existing.name}" to Trash`,
        async () => {
          await get().restoreTrashItem(trashItem.id);
        }
      );
    },

    saveTaskAsTemplate: async (taskId, name) => {
      const task = get().tasks.find((t) => t.id === taskId);
      if (!task) return null;
      const tpl = buildTaskTemplateFromTask(task, name || task.title, createId);
      await db.taskTemplates.put(tpl);
      set({ taskTemplates: [tpl, ...get().taskTemplates] });
      return tpl;
    },

    createTaskTemplate: async (input) => {
      const nowISO = new Date().toISOString();
      const tpl: TaskTemplate = {
        ...input,
        id: createId('ttpl'),
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      await db.taskTemplates.put(tpl);
      set({ taskTemplates: [tpl, ...get().taskTemplates] });
      return tpl;
    },

    updateTaskTemplate: async (id, patch) => {
      const existing = get().taskTemplates.find((t) => t.id === id);
      if (!existing) return;
      const updated: TaskTemplate = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db.taskTemplates.put(updated);
      set({ taskTemplates: get().taskTemplates.map((t) => (t.id === id ? updated : t)) });
    },

    deleteTaskTemplate: async (id) => {
      const existing = get().taskTemplates.find((t) => t.id === id);
      if (!existing) return;
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const trashItem = createTrashItem({
        id: createId('trash'),
        entityType: 'taskTemplate',
        entityId: id,
        label: existing.name,
        originalParentId: existing.projectId ?? null,
        payload: existing,
        retentionDays: trashRetentionDays,
        todayISO: getEffectiveTodayISO(dayStartsAt),
      });
      await db.transaction('rw', [db.taskTemplates, db.trash], async () => {
        await db.taskTemplates.delete(id);
        await db.trash.put(trashItem);
      });
      set({
        taskTemplates: get().taskTemplates.filter((t) => t.id !== id),
        trash: [trashItem, ...get().trash],
      });
      showToast(
        lang === 'ar'
          ? `تم نقل القالب "${existing.name}" إلى سلة المحذوفات`
          : `Moved template "${existing.name}" to Trash`,
        async () => {
          await get().restoreTrashItem(trashItem.id);
        }
      );
    },

    createTaskFromTemplate: async (templateId, options = {}) => {
      const tpl = get().taskTemplates.find((t) => t.id === templateId);
      if (!tpl) return null;
      const maxOrder = get().tasks.reduce((max, t) => Math.max(max, t.order), -1);
      const { newTaskDefaults } = useSettingsStore.getState();
      const task = instantiateTaskFromTemplate(tpl, createId, {
        ...options,
        defaults: newTaskDefaults,
        order: maxOrder + 1,
      });
      await db.tasks.put(task);
      const nextTasks = [...get().tasks, task];
      set({ tasks: nextTasks });
      syncNotifications(nextTasks);
      return task;
    },

    saveProjectAsTemplate: async (projectId, name) => {
      const project = get().projects.find((p) => p.id === projectId);
      if (!project) return null;
      const sections = get().sections.filter((s) => s.projectId === projectId);
      const projectTasks = get().tasks.filter((t) => t.projectId === projectId);
      const { dayStartsAt } = useSettingsStore.getState();
      const todayISO = getEffectiveTodayISO(dayStartsAt);
      const tpl = buildProjectTemplateFromProject(
        project,
        sections,
        projectTasks,
        name || project.name,
        todayISO,
        createId
      );
      await db.projectTemplates.put(tpl);
      set({ projectTemplates: [tpl, ...get().projectTemplates] });
      return tpl;
    },

    updateProjectTemplate: async (id, patch) => {
      const existing = get().projectTemplates.find((t) => t.id === id);
      if (!existing) return;
      const updated: ProjectTemplate = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db.projectTemplates.put(updated);
      set({
        projectTemplates: get().projectTemplates.map((t) => (t.id === id ? updated : t)),
      });
    },

    deleteProjectTemplate: async (id) => {
      const existing = get().projectTemplates.find((t) => t.id === id);
      if (!existing) return;
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const trashItem = createTrashItem({
        id: createId('trash'),
        entityType: 'projectTemplate',
        entityId: id,
        label: existing.name,
        payload: existing,
        retentionDays: trashRetentionDays,
        todayISO: getEffectiveTodayISO(dayStartsAt),
      });
      await db.transaction('rw', [db.projectTemplates, db.trash], async () => {
        await db.projectTemplates.delete(id);
        await db.trash.put(trashItem);
      });
      set({
        projectTemplates: get().projectTemplates.filter((t) => t.id !== id),
        trash: [trashItem, ...get().trash],
      });
      showToast(
        lang === 'ar'
          ? `تم نقل قالب المشروع "${existing.name}" إلى سلة المحذوفات`
          : `Moved project template "${existing.name}" to Trash`,
        async () => {
          await get().restoreTrashItem(trashItem.id);
        }
      );
    },

    createProjectFromTemplate: async (templateId, startDateISO, projectName) => {
      const tpl = get().projectTemplates.find((t) => t.id === templateId);
      if (!tpl) return null;
      const maxProjOrder = get().projects.reduce((m, p) => Math.max(m, p.order), -1);
      const maxTaskOrder = get().tasks.reduce((m, t) => Math.max(m, t.order), -1);
      const { project, sections, tasks } = instantiateProjectFromTemplate(
        tpl,
        startDateISO,
        createId,
        {
          projectName,
          projectOrder: maxProjOrder + 1,
          taskOrderStart: maxTaskOrder + 1,
        }
      );

      await db.transaction('rw', [db.projects, db.sections, db.tasks], async () => {
        await db.projects.put(project);
        if (sections.length) await db.sections.bulkPut(sections);
        if (tasks.length) await db.tasks.bulkPut(tasks);
      });

      const nextTasks = [...get().tasks, ...tasks];
      set({
        projects: [...get().projects, project],
        sections: [...get().sections, ...sections],
        tasks: nextTasks,
      });
      syncNotifications(nextTasks);
      return project;
    },

    createSavedFilter: async (input) => {
      const maxOrder = get().savedFilters.reduce((m, f) => Math.max(m, f.order), -1);
      const nowISO = new Date().toISOString();
      const filter: SavedFilter = {
        ...input,
        id: createId('flt'),
        order: maxOrder + 1,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      await db.savedFilters.put(filter);
      set({
        savedFilters: [...get().savedFilters, filter].sort((a, b) => a.order - b.order),
      });
      if (filter.showOnToday) {
        useSettingsStore.getState().ensureTodayFilterWidget(filter.id, true);
      }
      return filter;
    },

    updateSavedFilter: async (id, patch) => {
      const existing = get().savedFilters.find((f) => f.id === id);
      if (!existing) return;
      const updated: SavedFilter = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db.savedFilters.put(updated);
      set({
        savedFilters: get().savedFilters.map((f) => (f.id === id ? updated : f)),
      });
      if (patch.showOnToday !== undefined) {
        useSettingsStore.getState().ensureTodayFilterWidget(id, Boolean(patch.showOnToday));
      }
    },

    deleteSavedFilter: async (id) => {
      const existing = get().savedFilters.find((f) => f.id === id);
      if (!existing) return;
      const { language: lang, trashRetentionDays, dayStartsAt } = useSettingsStore.getState();
      const trashItem = createTrashItem({
        id: createId('trash'),
        entityType: 'savedFilter',
        entityId: id,
        label: existing.name,
        payload: existing,
        retentionDays: trashRetentionDays,
        todayISO: getEffectiveTodayISO(dayStartsAt),
      });
      await db.transaction('rw', [db.savedFilters, db.trash], async () => {
        await db.savedFilters.delete(id);
        await db.trash.put(trashItem);
      });
      set({
        savedFilters: get().savedFilters.filter((f) => f.id !== id),
        trash: [trashItem, ...get().trash],
      });
      useSettingsStore.getState().removeTodayFilterWidget(id);
      showToast(
        lang === 'ar'
          ? `تم نقل الفلتر "${existing.name}" إلى سلة المحذوفات`
          : `Moved filter "${existing.name}" to Trash`,
        async () => {
          await get().restoreTrashItem(trashItem.id);
        }
      );
    },

    createCountdown: async (input) => {
      const nowISO = new Date().toISOString();
      const item: CountdownItem = {
        ...input,
        id: createId('cd'),
        isSample: false,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      await db.countdowns.put(item);
      set({
        countdowns: [...get().countdowns, item].sort((a, b) =>
          a.targetDate.localeCompare(b.targetDate)
        ),
      });
      return item;
    },

    updateCountdown: async (id, patch) => {
      const existing = get().countdowns.find((c) => c.id === id);
      if (!existing) return;
      const updated: CountdownItem = {
        ...existing,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      await db.countdowns.put(updated);
      set({
        countdowns: get()
          .countdowns.map((c) => (c.id === id ? updated : c))
          .sort((a, b) => a.targetDate.localeCompare(b.targetDate)),
      });
    },

    deleteCountdown: async (id) => {
      await db.countdowns.delete(id);
      set({ countdowns: get().countdowns.filter((c) => c.id !== id) });
    },

    installStarterPack: async (packId, lang) => {
      const pack = getStarterPackById(packId);
      if (!pack) return { routinesAdded: 0, templatesAdded: 0 };
      const { dayStartsAt } = useSettingsStore.getState();
      const effectiveToday = getEffectiveTodayISO(dayStartsAt);
      const nowISO = new Date().toISOString();
      let maxRoutineOrder = get().routines.reduce((m, r) => Math.max(m, r.order), -1);

      const newRoutines: Routine[] = pack.routines.map((seed) => {
        maxRoutineOrder += 1;
        return {
          id: createId('routine'),
          title: lang === 'ar' ? seed.titleAr : seed.titleEn,
          notes: lang === 'ar' ? seed.notesAr : seed.notesEn,
          repeatType: seed.repeatType,
          weekdays: [...seed.weekdays],
          intervalDays: Math.max(1, seed.intervalDays),
          startDate: effectiveToday,
          durationType: 'forever',
          durationDays: null,
          endDate: null,
          ruleEffectiveFrom: effectiveToday,
          historySegments: [],
          timeOfDay: seed.timeOfDay,
          prayerAnchor: seed.prayerAnchor ?? null,
          reminderOffsetMinutes: null,
          projectId: null,
          labelIds: [],
          priority: seed.priority,
          archived: false,
          order: maxRoutineOrder,
          isSample: false,
          createdAt: nowISO,
          updatedAt: nowISO,
        };
      });

      const newTemplates: TaskTemplate[] = pack.templates.map((seed) => ({
        id: createId('ttpl'),
        name: lang === 'ar' ? seed.nameAr : seed.nameEn,
        title: lang === 'ar' ? seed.titleAr : seed.titleEn,
        notes: lang === 'ar' ? seed.notesAr : seed.notesEn,
        subtasks: [],
        checklist: [],
        labelIds: [],
        priority: seed.priority,
        estimatedMinutes: seed.estimatedMinutes,
        prayerAnchor: seed.prayerAnchor ?? null,
        projectId: null,
        customFields: {},
        isSample: false,
        createdAt: nowISO,
        updatedAt: nowISO,
      }));

      await db.transaction('rw', [db.routines, db.taskTemplates], async () => {
        if (newRoutines.length) await db.routines.bulkPut(newRoutines);
        if (newTemplates.length) await db.taskTemplates.bulkPut(newTemplates);
      });

      const nextRoutines = [...get().routines, ...newRoutines];
      const nextTemplates = [...newTemplates, ...get().taskTemplates];
      set({ routines: nextRoutines, taskTemplates: nextTemplates });
      syncNotifications(get().tasks, nextRoutines, get().routineCompletions);

      return {
        routinesAdded: newRoutines.length,
        templatesAdded: newTemplates.length,
      };
    },

    restoreTrashItem: async (trashId) => {
      const item = get().trash.find((x) => x.id === trashId);
      if (!item) return { restored: false, parentMissing: false };
      let parentMissing = false;

      if (item.entityType === 'task') {
        const raw = item.payload as Task;
        const projExists = raw.projectId
          ? get().projects.some((p) => p.id === raw.projectId)
          : true;
        const secExists = raw.sectionId
          ? get().sections.some((s) => s.id === raw.sectionId)
          : true;
        if (raw.projectId && !projExists) parentMissing = true;
        const restoredTask: Task = {
          ...raw,
          projectId: projExists ? raw.projectId : null,
          sectionId: projExists && secExists ? raw.sectionId : null,
          boardColumnId: projExists ? raw.boardColumnId : null,
        };
        await db.transaction('rw', [db.tasks, db.trash], async () => {
          await db.tasks.put(restoredTask);
          await db.trash.delete(trashId);
        });
        const nextTasks = [...get().tasks.filter((t) => t.id !== restoredTask.id), restoredTask];
        set({
          tasks: nextTasks,
          trash: get().trash.filter((x) => x.id !== trashId),
        });
        syncNotifications(nextTasks);
      } else if (item.entityType === 'project') {
        const proj = item.payload as Project;
        const relSections = item.related?.sections ?? [];
        const relTasks = item.related?.tasks ?? [];
        await db.transaction('rw', [db.projects, db.sections, db.tasks, db.trash], async () => {
          await db.projects.put(proj);
          if (relSections.length) await db.sections.bulkPut(relSections);
          if (relTasks.length) await db.tasks.bulkPut(relTasks);
          await db.trash.delete(trashId);
        });
        const nextTaskIds = new Set(relTasks.map((t) => t.id));
        const nextTasks = [...get().tasks.filter((t) => !nextTaskIds.has(t.id)), ...relTasks];
        const nextSecIds = new Set(relSections.map((s) => s.id));
        set({
          projects: [...get().projects.filter((p) => p.id !== proj.id), proj].sort(
            (a, b) => a.order - b.order
          ),
          sections: [...get().sections.filter((s) => !nextSecIds.has(s.id)), ...relSections],
          tasks: nextTasks,
          trash: get().trash.filter((x) => x.id !== trashId),
        });
        syncNotifications(nextTasks);
      } else if (item.entityType === 'routine') {
        const raw = item.payload as Routine;
        const projExists = raw.projectId
          ? get().projects.some((p) => p.id === raw.projectId)
          : true;
        if (raw.projectId && !projExists) parentMissing = true;
        const restoredRoutine: Routine = { ...raw, projectId: projExists ? raw.projectId : null };
        const relCompletions = item.related?.routineCompletions ?? [];
        await db.transaction('rw', [db.routines, db.routineCompletions, db.trash], async () => {
          await db.routines.put(restoredRoutine);
          if (relCompletions.length) await db.routineCompletions.bulkPut(relCompletions);
          await db.trash.delete(trashId);
        });
        const nextRoutines = [
          ...get().routines.filter((r) => r.id !== restoredRoutine.id),
          restoredRoutine,
        ].sort((a, b) => a.order - b.order);
        const relCompIds = new Set(relCompletions.map((c) => c.id));
        const nextCompletions = [
          ...get().routineCompletions.filter((c) => !relCompIds.has(c.id)),
          ...relCompletions,
        ];
        set({
          routines: nextRoutines,
          routineCompletions: nextCompletions,
          trash: get().trash.filter((x) => x.id !== trashId),
        });
        syncNotifications(get().tasks, nextRoutines, nextCompletions);
      } else if (item.entityType === 'taskTemplate') {
        const tpl = item.payload as TaskTemplate;
        await db.transaction('rw', [db.taskTemplates, db.trash], async () => {
          await db.taskTemplates.put(tpl);
          await db.trash.delete(trashId);
        });
        set({
          taskTemplates: [tpl, ...get().taskTemplates.filter((t) => t.id !== tpl.id)].sort(
            (a, b) => b.updatedAt.localeCompare(a.updatedAt)
          ),
          trash: get().trash.filter((x) => x.id !== trashId),
        });
      } else if (item.entityType === 'projectTemplate') {
        const tpl = item.payload as ProjectTemplate;
        await db.transaction('rw', [db.projectTemplates, db.trash], async () => {
          await db.projectTemplates.put(tpl);
          await db.trash.delete(trashId);
        });
        set({
          projectTemplates: [tpl, ...get().projectTemplates.filter((t) => t.id !== tpl.id)].sort(
            (a, b) => b.updatedAt.localeCompare(a.updatedAt)
          ),
          trash: get().trash.filter((x) => x.id !== trashId),
        });
      } else if (item.entityType === 'savedFilter') {
        const flt = item.payload as SavedFilter;
        await db.transaction('rw', [db.savedFilters, db.trash], async () => {
          await db.savedFilters.put(flt);
          await db.trash.delete(trashId);
        });
        set({
          savedFilters: [...get().savedFilters.filter((f) => f.id !== flt.id), flt].sort(
            (a, b) => a.order - b.order
          ),
          trash: get().trash.filter((x) => x.id !== trashId),
        });
        if (flt.showOnToday) {
          useSettingsStore.getState().ensureTodayFilterWidget(flt.id, true);
        }
      } else if (item.entityType === 'customField') {
        const cf = item.payload as CustomFieldDefinition;
        await db.transaction('rw', [db.customFields, db.trash], async () => {
          await db.customFields.put(cf);
          await db.trash.delete(trashId);
        });
        set({
          customFields: [...get().customFields.filter((f) => f.id !== cf.id), cf].sort(
            (a, b) => a.order - b.order
          ),
          trash: get().trash.filter((x) => x.id !== trashId),
        });
      }

      return { restored: true, parentMissing };
    },

    permanentlyDeleteTrashItem: async (trashId) => {
      await db.trash.delete(trashId);
      set({ trash: get().trash.filter((x) => x.id !== trashId) });
    },

    emptyTrash: async () => {
      await db.trash.clear();
      set({ trash: [] });
    },

    purgeExpiredTrash: async () => {
      const { dayStartsAt } = useSettingsStore.getState();
      const todayISO = getEffectiveTodayISO(dayStartsAt);
      const { active, expired } = partitionExpiredTrash(get().trash, todayISO);
      if (expired.length === 0) return 0;
      await db.trash.bulkDelete(expired.map((x) => x.id));
      set({ trash: active });
      return expired.length;
    },

    generateTestTasks: async (count = 5000) => {
      const { dayStartsAt } = useSettingsStore.getState();
      const todayISO = getEffectiveTodayISO(dayStartsAt);
      const projectIds = get().projects.map((p) => p.id);
      const labelIds = get().labels.map((l) => l.id);
      const prefix = `test_task_${Date.now().toString(36)}`;
      const generated = generateBulkTestTasks(count, todayISO, projectIds, labelIds, prefix);

      const chunkSize = 500;
      for (let i = 0; i < generated.length; i += chunkSize) {
        await db.tasks.bulkPut(generated.slice(i, i + chunkSize));
      }
      set({ tasks: [...get().tasks, ...generated] });
      return generated.length;
    },

    deleteTestTasks: async () => {
      const testIds = get()
        .tasks.filter((t) => Boolean(t.isTestData))
        .map((t) => t.id);
      if (testIds.length === 0) return 0;
      await db.tasks.bulkDelete(testIds);
      const idSet = new Set(testIds);
      set({
        tasks: get().tasks.filter((t) => !idSet.has(t.id)),
        selectedTaskIds: get().selectedTaskIds.filter((sid) => !idSet.has(sid)),
      });
      return testIds.length;
    },

    resyncAllNotifications: () => {
      syncNotifications(get().tasks, get().routines, get().routineCompletions);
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
