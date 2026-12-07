import Dexie, { type Table } from 'dexie';
import type {
  AtharExportPayload,
  HistoryEntry,
  Label,
  Project,
  ProjectSection,
  Task,
} from '../types';
import { addDaysISO, getTodayISO } from '../utils/dates';

export class AtharDatabase extends Dexie {
  tasks!: Table<Task, string>;
  projects!: Table<Project, string>;
  sections!: Table<ProjectSection, string>;
  labels!: Table<Label, string>;
  history!: Table<HistoryEntry, string>;

  constructor() {
    super('athar_db_v1');
    this.version(1).stores({
      tasks: 'id, status, dueDate, projectId, sectionId, priority, order, isSample, createdAt',
      projects: 'id, archived, order, isSample',
      sections: 'id, projectId, order, isSample',
      labels: 'id, name, isSample',
      history: 'id, taskId, projectId, completedAt',
    });
  }
}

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
      labelIds: ['lbl_deep'],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: { type: 'daily', interval: 1 },
      estimatedMinutes: 25,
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
      labelIds: ['lbl_quick'],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 10,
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
      labelIds: ['lbl_quick'],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 15,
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
      labelIds: ['lbl_urgent'],
      subtasks: [],
      checklist: [],
      reminders: [{ id: 'rem_2', offsetMinutes: 60 }],
      recurrence: null,
      estimatedMinutes: 60,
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
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 20,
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
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: null,
      order: 6,
      isSample: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: null,
    },
  ];

  await db.transaction('rw', [db.projects, db.sections, db.labels, db.tasks], async () => {
    await db.projects.bulkPut(projects);
    await db.sections.bulkPut(sections);
    await db.labels.bulkPut(labels);
    await db.tasks.bulkPut(tasks);
  });
}

export async function removeSampleDataFromDb(): Promise<void> {
  await db.transaction('rw', [db.tasks, db.projects, db.sections, db.labels], async () => {
    const sampleTasks = await db.tasks.filter((t) => Boolean(t.isSample)).primaryKeys();
    const sampleProjects = await db.projects.filter((p) => Boolean(p.isSample)).primaryKeys();
    const sampleSections = await db.sections.filter((s) => Boolean(s.isSample)).primaryKeys();
    const sampleLabels = await db.labels.filter((l) => Boolean(l.isSample)).primaryKeys();

    await db.tasks.bulkDelete(sampleTasks);
    await db.projects.bulkDelete(sampleProjects);
    await db.sections.bulkDelete(sampleSections);
    await db.labels.bulkDelete(sampleLabels);
  });
}

export async function exportDatabasePayload(settings: AtharExportPayload['settings']): Promise<AtharExportPayload> {
  const [tasks, projects, sections, labels, history] = await Promise.all([
    db.tasks.toArray(),
    db.projects.toArray(),
    db.sections.toArray(),
    db.labels.toArray(),
    db.history.toArray(),
  ]);

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'athar',
    tasks,
    projects,
    sections,
    labels,
    history,
    settings,
  };
}

export async function importDatabasePayload(payload: AtharExportPayload): Promise<void> {
  if (!payload || payload.app !== 'athar' || !Array.isArray(payload.tasks)) {
    throw new Error('Invalid Athar backup format');
  }
  await db.transaction('rw', [db.tasks, db.projects, db.sections, db.labels, db.history], async () => {
    await Promise.all([
      db.tasks.clear(),
      db.projects.clear(),
      db.sections.clear(),
      db.labels.clear(),
      db.history.clear(),
    ]);
    if (payload.projects?.length) await db.projects.bulkPut(payload.projects);
    if (payload.sections?.length) await db.sections.bulkPut(payload.sections);
    if (payload.labels?.length) await db.labels.bulkPut(payload.labels);
    if (payload.tasks?.length) await db.tasks.bulkPut(payload.tasks);
    if (payload.history?.length) await db.history.bulkPut(payload.history);
  });
}

export async function clearAllDatabaseTables(): Promise<void> {
  await db.transaction('rw', [db.tasks, db.projects, db.sections, db.labels, db.history], async () => {
    await Promise.all([
      db.tasks.clear(),
      db.projects.clear(),
      db.sections.clear(),
      db.labels.clear(),
      db.history.clear(),
    ]);
  });
}
