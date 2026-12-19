import type { Priority, Task } from '../types';
import { addDaysISO, getTodayISO } from './dates';

const SAMPLE_TITLES = [
  'مراجعة تقرير الأداء الأسبوعي 📊',
  'Follow up with design team on sprint roadmap 🚀',
  'تنظيم ملفات المشروع ومشاركتها مع الزملاء — مهمة طويلة للتحقق من التفاف النص بشكل مريح على الشاشات الصغيرة دون أي تجاوز أفقي',
  'Buy groceries: 🍎🥛🍞 coffee & olive oil',
  'قراءة ٣٠ دقيقة من كتاب التخطيط والتركيز العميق',
  'Schedule dentist appointment + confirm insurance',
  'مراجعة أهداف الربع القادم وترتيب الأولويات',
  'Test mixed نص عربي وإنجليزي English inside one task title ✅✨',
  'متابعة الفواتير الشهرية وتحديث الميزانية',
  'Clean up inbox & archive old threads',
];

export function generateBulkTestTasks(
  count: number,
  todayISO: string = getTodayISO(),
  projectIds: string[] = [],
  labelIds: string[] = [],
  idPrefix: string = 'test_task'
): Task[] {
  const safeCount = Math.max(1, Math.min(20_000, Math.floor(count)));
  const nowISO = new Date().toISOString();
  const tasks: Task[] = new Array(safeCount);

  for (let i = 0; i < safeCount; i++) {
    const dayOffset = (i % 60) - 10; // -10 days overdue .. +49 days upcoming
    const hasDate = i % 5 !== 0;
    const dueDate = hasDate ? addDaysISO(todayISO, dayOffset) : null;
    const status = i % 10 === 0 ? 'completed' : i % 17 === 0 ? 'someday' : 'active';
    const priority = (((i % 4) + 1) as Priority);
    const projectId = projectIds.length > 0 && i % 3 !== 0 ? projectIds[i % projectIds.length] : null;
    const taskLabels =
      labelIds.length > 0 && i % 2 === 0 ? [labelIds[i % labelIds.length]] : [];
    const baseTitle = SAMPLE_TITLES[i % SAMPLE_TITLES.length];

    tasks[i] = {
      id: `${idPrefix}_${i + 1}`,
      title: `${baseTitle} #${i + 1}`,
      notes: i % 4 === 0 ? 'Generated test task for performance checking.' : '',
      status,
      dueDate,
      dueTime: hasDate && i % 3 === 0 ? `${String(8 + (i % 12)).padStart(2, '0')}:00` : null,
      prayerAnchor: null,
      isEvening: hasDate && i % 6 === 0,
      priority,
      projectId,
      sectionId: null,
      boardColumnId: null,
      labelIds: taskLabels,
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: i % 3 === 0 ? 15 + (i % 4) * 15 : null,
      pinned: false,
      customFields: {},
      order: 10_000 + i,
      isSample: false,
      isTestData: true,
      createdAt: nowISO,
      updatedAt: nowISO,
      completedAt: status === 'completed' ? nowISO : null,
    };
  }

  return tasks;
}
