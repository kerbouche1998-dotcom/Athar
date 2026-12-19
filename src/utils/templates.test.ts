import test from 'node:test';
import assert from 'node:assert/strict';
import type { Project, ProjectSection, ProjectTemplate, Task, TaskTemplate } from '../types';
import {
  buildProjectTemplateFromProject,
  buildTaskTemplateFromTask,
  instantiateProjectFromTemplate,
  instantiateTaskFromTemplate,
} from './templates';

let counter = 0;
const fakeId = (prefix = 'id') => `${prefix}_${++counter}`;

test('buildTaskTemplateFromTask resets completion and creates fresh subtask IDs', () => {
  const source: Task = {
    id: 'task_1',
    title: 'نشر مقال أسبوعي',
    notes: 'تجهيز المسودة والمراجعة',
    status: 'completed',
    dueDate: '2026-10-01',
    dueTime: '09:00',
    isEvening: false,
    priority: 2,
    projectId: 'proj_1',
    sectionId: null,
    labelIds: ['lbl_1'],
    subtasks: [
      { id: 's_old', title: 'كتابة العنوان', completed: true, children: [] },
    ],
    checklist: [{ id: 'c_old', title: 'تدقيق إملائي', completed: true }],
    reminders: [],
    recurrence: null,
    estimatedMinutes: 45,
    customFields: { cf_1: 'مكتمل' },
    order: 0,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    completedAt: '2026-10-01T10:00:00.000Z',
  };

  const tpl: TaskTemplate = buildTaskTemplateFromTask(source, 'قالب مقال', fakeId);
  assert.equal(tpl.name, 'قالب مقال');
  assert.equal(tpl.subtasks[0].completed, false);
  assert.notEqual(tpl.subtasks[0].id, 's_old');
  assert.equal(tpl.checklist[0].completed, false);
  assert.equal(tpl.customFields?.cf_1, 'مكتمل');

  const task = instantiateTaskFromTemplate(tpl, fakeId, { dueDate: '2026-11-01' });
  assert.equal(task.status, 'active');
  assert.equal(task.dueDate, '2026-11-01');
  assert.equal(task.priority, 2);
  assert.equal(task.estimatedMinutes, 45);
});

test('buildProjectTemplateFromProject & instantiateProjectFromTemplate compute relative +N day offsets', () => {
  const proj: Project = {
    id: 'proj_launch',
    name: 'إطلاق المنتج',
    color: '#0f766e',
    icon: 'rocket',
    archived: false,
    order: 0,
    viewMode: 'list',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
  const secs: ProjectSection[] = [
    { id: 'sec_a', projectId: 'proj_launch', title: 'التحضير', order: 0 },
  ];
  const tasks: Task[] = [
    {
      id: 't1',
      title: 'حجز النطاق',
      notes: '',
      status: 'active',
      dueDate: '2026-05-01',
      dueTime: null,
      isEvening: false,
      priority: 1,
      projectId: 'proj_launch',
      sectionId: 'sec_a',
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 20,
      order: 0,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      completedAt: null,
    },
    {
      id: 't2',
      title: 'إعلان الإطلاق',
      notes: '',
      status: 'active',
      dueDate: '2026-05-04',
      dueTime: '12:00',
      isEvening: false,
      priority: 2,
      projectId: 'proj_launch',
      sectionId: 'sec_a',
      labelIds: [],
      subtasks: [],
      checklist: [],
      reminders: [],
      recurrence: null,
      estimatedMinutes: 60,
      order: 1,
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      completedAt: null,
    },
  ];

  const ptpl: ProjectTemplate = buildProjectTemplateFromProject(
    proj,
    secs,
    tasks,
    'قالب إطلاق',
    '2026-05-01',
    fakeId
  );

  assert.equal(ptpl.tasks[0].offsetDays, 0);
  assert.equal(ptpl.tasks[1].offsetDays, 3);

  const created = instantiateProjectFromTemplate(ptpl, '2026-09-10', fakeId, {
    projectName: 'إطلاق سبتمبر',
  });
  assert.equal(created.project.name, 'إطلاق سبتمبر');
  assert.equal(created.sections.length, 1);
  assert.equal(created.tasks[0].dueDate, '2026-09-10');
  assert.equal(created.tasks[1].dueDate, '2026-09-13');
  assert.equal(created.tasks[0].sectionId, created.sections[0].id);
});
