import Dexie, { type Table } from 'dexie';
import type {
  AtharExportPayload,
  CountdownItem,
  CustomFieldDefinition,
  DailyLog,
  FocusSession,
  HistoryEntry,
  Label,
  Project,
  ProjectSection,
  ProjectTemplate,
  Routine,
  RoutineCompletion,
  SavedFilter,
  Task,
  TaskTemplate,
  TrashItem,
} from '../types';
import { addDaysISO, getTodayISO, parseDateISO } from '../utils/dates';
import { computeRoutineEndDate, makeCompletionId } from '../utils/routines';

export class AtharDatabase extends Dexie {
  tasks!: Table<Task, string>;
  projects!: Table<Project, string>;
  sections!: Table<ProjectSection, string>;
  labels!: Table<Label, string>;
  history!: Table<HistoryEntry, string>;
  routines!: Table<Routine, string>;
  routineCompletions!: Table<RoutineCompletion, string>;
  focusSessions!: Table<FocusSession, string>;
  dailyLogs!: Table<DailyLog, string>;
  customFields!: Table<CustomFieldDefinition, string>;
  taskTemplates!: Table<TaskTemplate, string>;
  projectTemplates!: Table<ProjectTemplate, string>;
  savedFilters!: Table<SavedFilter, string>;
  countdowns!: Table<CountdownItem, string>;
  trash!: Table<TrashItem, string>;

  constructor() {
    super('athar_db_v1');
    this.version(1).stores({
      tasks: 'id, status, dueDate, projectId, sectionId, priority, order, isSample, createdAt',
      projects: 'id, archived, order, isSample',
      sections: 'id, projectId, order, isSample',
      labels: 'id, name, isSample',
      history: 'id, taskId, projectId, completedAt',
    });
    this.version(2).stores({
      tasks: 'id, status, dueDate, projectId, sectionId, priority, order, isSample, createdAt',
      projects: 'id, archived, order, isSample',
      sections: 'id, projectId, order, isSample',
      labels: 'id, name, isSample',
      history: 'id, taskId, projectId, completedAt',
      routines: 'id, startDate, endDate, archived, projectId, order, isSample, createdAt',
      routineCompletions: 'id, routineId, dateISO, [routineId+dateISO]',
    });
    this.version(3).stores({
      tasks: 'id, status, dueDate, projectId, sectionId, priority, order, isSample, createdAt',
      projects: 'id, archived, order, isSample',
      sections: 'id, projectId, order, isSample',
      labels: 'id, name, isSample',
      history: 'id, taskId, projectId, completedAt',
      routines: 'id, startDate, endDate, archived, projectId, order, isSample, createdAt',
      routineCompletions: 'id, routineId, dateISO, [routineId+dateISO]',
      focusSessions: 'id, taskId, projectId, phase, startedAt, isSample',
    });
    this.version(4).stores({
      tasks: 'id, status, dueDate, projectId, sectionId, priority, order, isSample, createdAt',
      projects: 'id, archived, order, isSample',
      sections: 'id, projectId, order, isSample',
      labels: 'id, name, isSample',
      history: 'id, taskId, projectId, completedAt',
      routines: 'id, startDate, endDate, archived, projectId, order, isSample, createdAt',
      routineCompletions: 'id, routineId, dateISO, [routineId+dateISO]',
      focusSessions: 'id, taskId, projectId, phase, startedAt, isSample',
      dailyLogs: 'dateISO, mood, updatedAt, isSample',
    });
    this.version(5)
      .stores({
        tasks:
          'id, status, dueDate, projectId, sectionId, boardColumnId, priority, order, isSample, createdAt',
        projects: 'id, archived, order, isSample',
        sections: 'id, projectId, order, isSample',
        labels: 'id, name, isSample',
        history: 'id, taskId, projectId, completedAt',
        routines: 'id, startDate, endDate, archived, projectId, order, isSample, createdAt',
        routineCompletions: 'id, routineId, dateISO, [routineId+dateISO]',
        focusSessions: 'id, taskId, projectId, phase, startedAt, isSample',
        dailyLogs: 'dateISO, mood, updatedAt, isSample',
        customFields: 'id, order, type, isSample, createdAt',
        taskTemplates: 'id, name, isSample, createdAt',
        projectTemplates: 'id, name, isSample, createdAt',
        savedFilters: 'id, order, pinToSidebar, pinToBottomNav, showOnToday, isSample, createdAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('tasks')
          .toCollection()
          .modify((task: Task) => {
            if (task.customFields === undefined) task.customFields = {};
            if (task.boardColumnId === undefined) task.boardColumnId = task.sectionId ?? null;
            if (task.pinned === undefined) task.pinned = false;
          });
      });
    this.version(6)
      .stores({
        tasks:
          'id, status, dueDate, projectId, sectionId, boardColumnId, priority, order, isSample, createdAt',
        projects: 'id, archived, order, isSample',
        sections: 'id, projectId, order, isSample',
        labels: 'id, name, isSample',
        history: 'id, taskId, projectId, completedAt',
        routines: 'id, startDate, endDate, archived, projectId, order, isSample, createdAt',
        routineCompletions: 'id, routineId, dateISO, [routineId+dateISO]',
        focusSessions: 'id, taskId, projectId, phase, startedAt, isSample',
        dailyLogs: 'dateISO, mood, updatedAt, isSample',
        customFields: 'id, order, type, isSample, createdAt',
        taskTemplates: 'id, name, isSample, createdAt',
        projectTemplates: 'id, name, isSample, createdAt',
        savedFilters: 'id, order, pinToSidebar, pinToBottomNav, showOnToday, isSample, createdAt',
        countdowns: 'id, targetDate, direction, isSample, createdAt',
      })
      .upgrade(async (tx) => {
        await tx
          .table('tasks')
          .toCollection()
          .modify((task: Task) => {
            if (task.prayerAnchor === undefined) task.prayerAnchor = null;
          });
        await tx
          .table('routines')
          .toCollection()
          .modify((routine: Routine) => {
            if (routine.prayerAnchor === undefined) routine.prayerAnchor = null;
          });
      });
    this.version(7)
      .stores({
        tasks:
          'id, status, dueDate, [status+dueDate], projectId, sectionId, boardColumnId, priority, order, isSample, isTestData, createdAt',
        projects: 'id, archived, order, isSample',
        sections: 'id, projectId, order, isSample',
        labels: 'id, name, isSample',
        history: 'id, taskId, projectId, completedAt',
        routines: 'id, startDate, endDate, archived, projectId, order, isSample, createdAt',
        routineCompletions: 'id, routineId, dateISO, [routineId+dateISO]',
        focusSessions: 'id, taskId, projectId, phase, startedAt, isSample',
        dailyLogs: 'dateISO, mood, updatedAt, isSample',
        customFields: 'id, order, type, isSample, createdAt',
        taskTemplates: 'id, name, isSample, createdAt',
        projectTemplates: 'id, name, isSample, createdAt',
        savedFilters: 'id, order, pinToSidebar, pinToBottomNav, showOnToday, isSample, createdAt',
        countdowns: 'id, targetDate, direction, isSample, createdAt',
        trash: 'id, entityType, entityId, deletedAt, purgeAfter, batchId',
      })
      .upgrade(async (tx) => {
        await tx
          .table('tasks')
          .toCollection()
          .modify((task: Task) => {
            if (task.isTestData === undefined) task.isTestData = false;
            if (!Array.isArray(task.subtasks)) task.subtasks = [];
            if (!Array.isArray(task.checklist)) task.checklist = [];
            if (!Array.isArray(task.labelIds)) task.labelIds = [];
            if (!Array.isArray(task.reminders)) task.reminders = [];
          });
      });
  }
}

export const ATHAR_DB_NAME = 'athar_db_v1';
export const ATHAR_SCHEMA_VERSION = 7;

export const db = new AtharDatabase();

export function createId(prefix: string = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export async function seedSampleData(): Promise<void> {
  const existingSample = await db.projects.filter((p) => Boolean(p.isSample)).count();
  if (existingSample > 0) return;

  const today = getTodayISO();
  const tomorrow = addDaysISO(today, 1);
  const inTwoDays = addDaysISO(today, 2);
  const yesterday = addDaysISO(today, -1);
  const nowISO = new Date().toISOString();

  const projects: Project[] = [
    {
      id: 'proj_work',
      name: 'عمل',
      color: '#0f766e',
      icon: 'briefcase',
      archived: false,
      order: 0,
      viewMode: 'list',
      isSample: true,
      createdAt: nowISO,
    },
    {
      id: 'proj_personal',
      name: 'شخصي',
      color: '#2563eb',
      icon: 'home',
      archived: false,
      order: 1,
      viewMode: 'kanban',
      boardColumns: [
        { id: 'sec_pers_1', title: 'للتنفيذ', color: '#2563eb', order: 0, isDone: false },
        { id: 'sec_pers_2', title: 'قيد المتابعة', color: '#d97706', order: 1, isDone: false },
        { id: 'col_pers_done', title: 'تم الإنجاز', color: '#059669', order: 2, isDone: true },
      ],
      isSample: true,
      createdAt: nowISO,
    },
    {
      id: 'proj_learning',
      name: 'تعلّم وقراءة',
      color: '#d97706',
      icon: 'book',
      archived: false,
      order: 2,
      viewMode: 'list',
      isSample: true,
      createdAt: nowISO,
    },
  ];

  const sections: ProjectSection[] = [
    { id: 'sec_work_1', projectId: 'proj_work', title: 'أولويات الأسبوع', order: 0, isSample: true },
    { id: 'sec_work_2', projectId: 'proj_work', title: 'متابعات', order: 1, isSample: true },
    { id: 'sec_pers_1', projectId: 'proj_personal', title: 'للتنفيذ', order: 0, isSample: true },
    { id: 'sec_pers_2', projectId: 'proj_personal', title: 'قيد المتابعة', order: 1, isSample: true },
  ];

  const labels: Label[] = [
    { id: 'lbl_urgent', name: 'مهم', color: '#dc2626', isSample: true },
    { id: 'lbl_quick', name: 'سريع', color: '#059669', isSample: true },
    { id: 'lbl_deep', name: 'تركيز_عميق', color: '#7c3aed', isSample: true },
  ];

  const sampleCustomFields: CustomFieldDefinition[] = [
    {
      id: 'cf_sample_energy',
      name: 'مستوى الجهد',
      type: 'single_select',
      projectIds: [],
      options: [
        { id: 'opt_low', label: 'خفيف', color: '#059669' },
        { id: 'opt_med', label: 'متوسط', color: '#d97706' },
        { id: 'opt_high', label: 'عميق', color: '#dc2626' },
      ],
      showOnCard: true,
      order: 0,
      isSample: true,
      createdAt: nowISO,
    },
    {
      id: 'cf_sample_impact',
      name: 'الأثر',
      type: 'rating',
      projectIds: [],
      options: [],
      showOnCard: true,
      order: 1,
      isSample: true,
      createdAt: nowISO,
    },
  ];

  const tasks: Task[] = [
    {
      id: 'task_sample_1',
      title: 'مراجعة خطة الربع الجديد مع الفريق',
      notes: '### نقاط الاجتماع\n- مراجعة مؤشرات الأداء\n- تحديد أولويات الأسبوع القادم\n- اعتماد موعد التسليم',
      status: 'active',
      dueDate: today,
      dueTime: '11:00',
      isEvening: false,
      priority: 1,
      projectId: 'proj_work',
      sectionId: 'sec_work_1',
      boardColumnId: 'sec_work_1',
      labelIds: ['lbl_urgent', 'lbl_deep'],
      subtasks: [
        {
          id: 'sub_1',
          title: 'تجهيز ملف الأرقام الأسبوعي',
          completed: true,
          children: [
            { id: 'sub_1_1', title: 'تصدير جدول المبيعات', completed: true, children: [] },
          ],
        },
        { id: 'sub_2', title: 'إرسال جدول الاجتماع للمشاركين', completed: false, children: [] },
      ],
      checklist: [
        { id: 'chk_1', title: 'التأكد من رابط العرض', completed: true },
        { id: 'chk_2', title: 'تدوين الملاحظات النهائية', completed: false },
      ],
      reminders: [{ id: 'rem_1', offsetMinutes: 30 }],
      recurrence: null,
      estimatedMinutes: 45,
      pinned: true,
      customFields: { cf_sample_energy: 'opt_high', cf_sample_impact: 5 },
      order: 0,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
    {
      id: 'task_sample_2',
      title: 'قراءة ٢٠ صفحة من كتاب العادات الذرية',
      notes: 'تدوين أهم فكرة في دفتر الملاحظات.',
      status: 'active',
      dueDate: today,
      dueTime: '20:30',
      isEvening: true,
      priority: 3,
      projectId: 'proj_learning',
      sectionId: null,
      boardColumnId: null,
      labelIds: ['lbl_deep'],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: { type: 'daily', interval: 1 },
      estimatedMinutes: 25,
      customFields: { cf_sample_energy: 'opt_med', cf_sample_impact: 4 },
      order: 1,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
    {
      id: 'task_sample_3',
      title: 'تجديد اشتراك الإنترنت المنزلي',
      notes: '',
      status: 'active',
      dueDate: yesterday,
      dueTime: null,
      isEvening: false,
      priority: 2,
      projectId: 'proj_personal',
      sectionId: 'sec_pers_1',
      boardColumnId: 'sec_pers_1',
      labelIds: ['lbl_quick'],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 10,
      customFields: { cf_sample_energy: 'opt_low' },
      order: 2,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
    {
      id: 'task_sample_4',
      title: 'ترتيب مكتب العمل وإزالة الأوراق القديمة',
      notes: '',
      status: 'active',
      dueDate: null,
      dueTime: null,
      isEvening: false,
      priority: 4,
      projectId: null,
      sectionId: null,
      boardColumnId: null,
      labelIds: ['lbl_quick'],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 15,
      customFields: {},
      order: 3,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
    {
      id: 'task_sample_5',
      title: 'تحضير عرض المشروع النهائي',
      notes: 'تشمل الشرائح ملخص النتائج والخطوة التالية.',
      status: 'active',
      dueDate: tomorrow,
      dueTime: '14:00',
      isEvening: false,
      priority: 1,
      projectId: 'proj_work',
      sectionId: 'sec_work_2',
      boardColumnId: 'sec_work_2',
      labelIds: ['lbl_urgent'],
      subtasks: [],
      checklist: [],
      reminders: [{ id: 'rem_2', offsetMinutes: 60 }],
      recurrence: null,
      estimatedMinutes: 60,
      customFields: { cf_sample_energy: 'opt_high', cf_sample_impact: 5 },
      order: 4,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
    {
      id: 'task_sample_6',
      title: 'حجز موعد فحص السيارة الدوري',
      notes: '',
      status: 'active',
      dueDate: inTwoDays,
      dueTime: '10:00',
      isEvening: false,
      priority: 3,
      projectId: 'proj_personal',
      sectionId: 'sec_pers_2',
      boardColumnId: 'sec_pers_2',
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 20,
      customFields: {},
      order: 5,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
    {
      id: 'task_sample_7',
      title: 'تعلم أساسيات التصوير الفوتوغرافي',
      notes: 'قائمة مؤجلة ليوم عطلة مناسب.',
      status: 'someday',
      dueDate: null,
      dueTime: null,
      isEvening: false,
      priority: 4,
      projectId: 'proj_learning',
      sectionId: null,
      boardColumnId: null,
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: null,
      customFields: {},
      order: 6,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
  ];

  const fourDaysAgo = addDaysISO(today, -4);
  const threeDaysAgo = addDaysISO(today, -3);
  const twoDaysAgo = addDaysISO(today, -2);

  const sampleRoutines: Routine[] = [
    {
      id: 'routine_sample_1',
      title: 'قراءة ورد القرآن اليومي',
      notes: 'صفحتان على الأقل بعد الفجر أو قبل النوم.',
      repeatType: 'daily',
      weekdays: [],
      intervalDays: 1,
      startDate: fourDaysAgo,
      durationType: 'days',
      durationDays: 30,
      endDate: computeRoutineEndDate(fourDaysAgo, 'days', 30),
      ruleEffectiveFrom: fourDaysAgo,
      historySegments: [],
      timeOfDay: '06:30',
      reminderOffsetMinutes: 0,
      projectId: 'proj_learning',
      labelIds: ['lbl_deep'],
      priority: 2,
      archived: false,
      order: 0,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'routine_sample_2',
      title: 'المشي السريع ٢٠ دقيقة',
      notes: '',
      repeatType: 'daily',
      weekdays: [],
      intervalDays: 1,
      startDate: today,
      durationType: 'days',
      durationDays: 14,
      endDate: computeRoutineEndDate(today, 'days', 14),
      ruleEffectiveFrom: today,
      historySegments: [],
      timeOfDay: '17:30',
      reminderOffsetMinutes: 10,
      projectId: 'proj_personal',
      labelIds: ['lbl_quick'],
      priority: 3,
      archived: false,
      order: 1,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
  ];

  const sampleRoutineCompletions: RoutineCompletion[] = [
    {
      id: makeCompletionId('routine_sample_1', fourDaysAgo),
      routineId: 'routine_sample_1',
      dateISO: fourDaysAgo,
      status: 'done',
      completedAt: nowISO,
    },
    {
      id: makeCompletionId('routine_sample_1', threeDaysAgo),
      routineId: 'routine_sample_1',
      dateISO: threeDaysAgo,
      status: 'done',
      completedAt: nowISO,
    },
    {
      id: makeCompletionId('routine_sample_1', yesterday),
      routineId: 'routine_sample_1',
      dateISO: yesterday,
      status: 'done',
      completedAt: nowISO,
    },
  ];

  const localIsoAt = (dateISO: string, hour: number, minute: number) => {
    const d = parseDateISO(dateISO);
    d.setHours(hour, minute, 0, 0);
    return d.toISOString();
  };

  const sampleFocusSessions: FocusSession[] = [
    {
      id: 'focus_sample_1',
      taskId: 'task_sample_1',
      taskTitle: 'مراجعة خطة الربع الجديد مع الفريق',
      projectId: 'proj_work',
      phase: 'focus',
      startedAt: localIsoAt(today, 9, 15),
      endedAt: localIsoAt(today, 9, 40),
      durationMinutes: 25,
      plannedMinutes: 25,
      completed: true,
      isSample: true,
    },
    {
      id: 'focus_sample_2',
      taskId: 'task_sample_2',
      taskTitle: 'قراءة ٢٠ صفحة من كتاب العادات الذرية',
      projectId: 'proj_learning',
      phase: 'focus',
      startedAt: localIsoAt(yesterday, 19, 0),
      endedAt: localIsoAt(yesterday, 19, 25),
      durationMinutes: 25,
      plannedMinutes: 25,
      completed: true,
      isSample: true,
    },
    {
      id: 'focus_sample_3',
      taskId: 'task_sample_1',
      taskTitle: 'مراجعة خطة الربع الجديد مع الفريق',
      projectId: 'proj_work',
      phase: 'focus',
      startedAt: localIsoAt(twoDaysAgo, 10, 30),
      endedAt: localIsoAt(twoDaysAgo, 11, 0),
      durationMinutes: 30,
      plannedMinutes: 25,
      completed: true,
      isSample: true,
    },
  ];

  const sampleDailyLogs: DailyLog[] = [
    {
      dateISO: yesterday,
      note: 'أنهيت جلسة تركيز جيدة مساءً، وأدركت أهمية تقسيم المهام الكبيرة إلى خطوات صغيرة.',
      mood: '🙂',
      topPriorityTaskIds: [],
      morningPlanCompletedAt: localIsoAt(yesterday, 8, 15),
      eveningReviewCompletedAt: localIsoAt(yesterday, 20, 30),
      isSample: true,
      updatedAt: localIsoAt(yesterday, 20, 30),
    },
    {
      dateISO: twoDaysAgo,
      note: 'يوم مزدحم بالاجتماعات لكنه مثمر، التزمت بالورد اليومي وحافظت على الهدوء.',
      mood: '😄',
      topPriorityTaskIds: [],
      morningPlanCompletedAt: localIsoAt(twoDaysAgo, 8, 0),
      eveningReviewCompletedAt: localIsoAt(twoDaysAgo, 21, 0),
      isSample: true,
      updatedAt: localIsoAt(twoDaysAgo, 21, 0),
    },
  ];

  const sampleTaskTemplates: TaskTemplate[] = [
    {
      id: 'ttpl_sample_weekly_review',
      name: 'مراجعة أسبوعية',
      title: 'جلسة المراجعة الأسبوعية',
      notes: 'تفريغ الوارد ومراجعة التقدم للأسبوع القادم.',
      subtasks: [
        { id: 'tsub_1', title: 'فرز مهام الوارد', completed: false, children: [] },
        { id: 'tsub_2', title: 'مراجعة أهداف الأسبوع القادم', completed: false, children: [] },
      ],
      checklist: [],
      labelIds: ['lbl_deep'],
      priority: 2,
      estimatedMinutes: 30,
      projectId: 'proj_work',
      customFields: { cf_sample_energy: 'opt_med', cf_sample_impact: 5 },
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
  ];

  const sampleProjectTemplates: ProjectTemplate[] = [
    {
      id: 'ptpl_sample_launch',
      name: 'إطلاق مبادرة جديدة',
      projectName: 'مبادرة جديدة',
      color: '#4338ca',
      icon: 'target',
      viewMode: 'kanban',
      boardColumns: [
        { id: 'col_1', title: 'الأفكار', color: '#64748b', order: 0, isDone: false },
        { id: 'col_2', title: 'قيد التنفيذ', color: '#2563eb', order: 1, isDone: false },
        { id: 'col_3', title: 'منجز', color: '#059669', order: 2, isDone: true },
      ],
      sections: [
        { key: 'sec_1', title: 'التخطيط', order: 0 },
        { key: 'sec_2', title: 'التنفيذ', order: 1 },
      ],
      tasks: [
        {
          title: 'تحديد نطاق الهدف والنتائج المتوقعة',
          notes: '',
          sectionKey: 'sec_1',
          offsetDays: 0,
          dueTime: '10:00',
          priority: 1,
          labelIds: ['lbl_deep'],
          estimatedMinutes: 45,
          subtasks: [],
          checklist: [],
        },
        {
          title: 'مراجعة التقدم الأولي',
          notes: '',
          sectionKey: 'sec_2',
          offsetDays: 3,
          dueTime: '16:00',
          priority: 2,
          labelIds: [],
          estimatedMinutes: 30,
          subtasks: [],
          checklist: [],
        },
      ],
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
  ];

  const sampleSavedFilters: SavedFilter[] = [
    {
      id: 'flt_sample_urgent',
      name: 'أولويات عالية',
      icon: 'flame',
      color: '#dc2626',
      rootOperator: 'AND',
      groups: [
        {
          id: 'grp_1',
          operator: 'AND',
          conditions: [
            { id: 'cond_1', field: 'priority', operator: 'lte', value: 2 },
            { id: 'cond_2', field: 'status', operator: 'is', value: 'active' },
          ],
        },
      ],
      sortBy: 'priority',
      sortDir: 'asc',
      groupBy: 'project',
      pinToSidebar: true,
      pinToBottomNav: false,
      showOnToday: false,
      order: 0,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
  ];

  const sampleCountdowns: CountdownItem[] = [
    {
      id: 'cd_sample_quarter',
      title: 'نهاية خطة ٣٠ يوم',
      targetDate: addDaysISO(today, 21),
      icon: 'flag',
      color: '#0f766e',
      direction: 'countdown',
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    {
      id: 'cd_sample_habit',
      title: 'بداية عادة القراءة اليومية',
      targetDate: addDaysISO(today, -12),
      icon: 'book',
      color: '#d97706',
      direction: 'countup',
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
  ];

  await db.transaction(
    'rw',
    db.tables,
    async () => {
      await db.projects.bulkPut(projects);
      await db.sections.bulkPut(sections);
      await db.labels.bulkPut(labels);
      await db.tasks.bulkPut(tasks);
      await db.routines.bulkPut(sampleRoutines);
      await db.routineCompletions.bulkPut(sampleRoutineCompletions);
      await db.focusSessions.bulkPut(sampleFocusSessions);
      await db.dailyLogs.bulkPut(sampleDailyLogs);
      await db.customFields.bulkPut(sampleCustomFields);
      await db.taskTemplates.bulkPut(sampleTaskTemplates);
      await db.projectTemplates.bulkPut(sampleProjectTemplates);
      await db.savedFilters.bulkPut(sampleSavedFilters);
      await db.countdowns.bulkPut(sampleCountdowns);
    }
  );
}

export async function removeSampleDataFromDb(): Promise<void> {
  await db.transaction(
    'rw',
    db.tables,
    async () => {
      const sampleTasks = await db.tasks.filter((t) => Boolean(t.isSample)).primaryKeys();
      const sampleProjects = await db.projects.filter((p) => Boolean(p.isSample)).primaryKeys();
      const sampleSections = await db.sections.filter((s) => Boolean(s.isSample)).primaryKeys();
      const sampleLabels = await db.labels.filter((l) => Boolean(l.isSample)).primaryKeys();
      const sampleRoutines = await db.routines.filter((r) => Boolean(r.isSample)).primaryKeys();
      const sampleRoutineSet = new Set(sampleRoutines);
      const sampleCompletions = await db.routineCompletions
        .filter((c) => sampleRoutineSet.has(c.routineId))
        .primaryKeys();
      const sampleFocus = await db.focusSessions.filter((f) => Boolean(f.isSample)).primaryKeys();
      const sampleLogs = await db.dailyLogs.filter((d) => Boolean(d.isSample)).primaryKeys();
      const sampleCustomFields = await db.customFields
        .filter((cf) => Boolean(cf.isSample))
        .primaryKeys();
      const sampleTaskTemplates = await db.taskTemplates
        .filter((tp) => Boolean(tp.isSample))
        .primaryKeys();
      const sampleProjectTemplates = await db.projectTemplates
        .filter((pt) => Boolean(pt.isSample))
        .primaryKeys();
      const sampleSavedFilters = await db.savedFilters
        .filter((sf) => Boolean(sf.isSample))
        .primaryKeys();
      const sampleCountdowns = await db.countdowns
        .filter((cd) => Boolean(cd.isSample))
        .primaryKeys();

      await db.tasks.bulkDelete(sampleTasks);
      await db.projects.bulkDelete(sampleProjects);
      await db.sections.bulkDelete(sampleSections);
      await db.labels.bulkDelete(sampleLabels);
      await db.routines.bulkDelete(sampleRoutines);
      await db.routineCompletions.bulkDelete(sampleCompletions);
      await db.focusSessions.bulkDelete(sampleFocus);
      await db.dailyLogs.bulkDelete(sampleLogs);
      await db.customFields.bulkDelete(sampleCustomFields);
      await db.taskTemplates.bulkDelete(sampleTaskTemplates);
      await db.projectTemplates.bulkDelete(sampleProjectTemplates);
      await db.savedFilters.bulkDelete(sampleSavedFilters);
      await db.countdowns.bulkDelete(sampleCountdowns);
    }
  );
}

export async function exportDatabasePayload(
  settings: AtharExportPayload['settings']
): Promise<AtharExportPayload> {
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
    trash,
  ] = await Promise.all([
    db.tasks.toArray(),
    db.projects.toArray(),
    db.sections.toArray(),
    db.labels.toArray(),
    db.history.toArray(),
    db.routines.toArray(),
    db.routineCompletions.toArray(),
    db.focusSessions.toArray(),
    db.dailyLogs.toArray(),
    db.customFields.toArray(),
    db.taskTemplates.toArray(),
    db.projectTemplates.toArray(),
    db.savedFilters.toArray(),
    db.countdowns.toArray(),
    db.trash.toArray(),
  ]);

  return {
    version: ATHAR_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    app: 'athar',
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
    trash,
    settings,
  };
}

export async function importDatabasePayload(payload: AtharExportPayload): Promise<void> {
  if (!payload || payload.app !== 'athar' || !Array.isArray(payload.tasks)) {
    throw new Error('Invalid Athar backup format');
  }
  await db.transaction(
    'rw',
    db.tables,
    async () => {
      await Promise.all([
        db.tasks.clear(),
        db.projects.clear(),
        db.sections.clear(),
        db.labels.clear(),
        db.history.clear(),
        db.routines.clear(),
        db.routineCompletions.clear(),
        db.focusSessions.clear(),
        db.dailyLogs.clear(),
        db.customFields.clear(),
        db.taskTemplates.clear(),
        db.projectTemplates.clear(),
        db.savedFilters.clear(),
        db.countdowns.clear(),
        db.trash.clear(),
      ]);
      if (payload.projects?.length) await db.projects.bulkPut(payload.projects);
      if (payload.sections?.length) await db.sections.bulkPut(payload.sections);
      if (payload.labels?.length) await db.labels.bulkPut(payload.labels);
      if (payload.tasks?.length) await db.tasks.bulkPut(payload.tasks);
      if (payload.history?.length) await db.history.bulkPut(payload.history);
      if (payload.routines?.length) await db.routines.bulkPut(payload.routines);
      if (payload.routineCompletions?.length) {
        await db.routineCompletions.bulkPut(payload.routineCompletions);
      }
      if (payload.focusSessions?.length) {
        await db.focusSessions.bulkPut(payload.focusSessions);
      }
      if (payload.dailyLogs?.length) {
        await db.dailyLogs.bulkPut(payload.dailyLogs);
      }
      if (payload.customFields?.length) {
        await db.customFields.bulkPut(payload.customFields);
      }
      if (payload.taskTemplates?.length) {
        await db.taskTemplates.bulkPut(payload.taskTemplates);
      }
      if (payload.projectTemplates?.length) {
        await db.projectTemplates.bulkPut(payload.projectTemplates);
      }
      if (payload.savedFilters?.length) {
        await db.savedFilters.bulkPut(payload.savedFilters);
      }
      if (payload.countdowns?.length) {
        await db.countdowns.bulkPut(payload.countdowns);
      }
      if (payload.trash?.length) {
        await db.trash.bulkPut(payload.trash);
      }
    }
  );
}

export async function clearAllDatabaseTables(): Promise<void> {
  await db.transaction(
    'rw',
    db.tables,
    async () => {
      await Promise.all([
        db.tasks.clear(),
        db.projects.clear(),
        db.sections.clear(),
        db.labels.clear(),
        db.history.clear(),
        db.routines.clear(),
        db.routineCompletions.clear(),
        db.focusSessions.clear(),
        db.dailyLogs.clear(),
        db.customFields.clear(),
        db.taskTemplates.clear(),
        db.projectTemplates.clear(),
        db.savedFilters.clear(),
        db.countdowns.clear(),
        db.trash.clear(),
      ]);
    }
  );
}
