import test from 'node:test';
import assert from 'node:assert/strict';
import type { CustomFieldDefinition, Routine, SavedFilter, Task } from '../types';
import {
  countSavedFilterMatches,
  filterTasksBySavedFilter,
  groupTasksForList,
  sortSavedFilterTasks,
} from './savedFilters';

const customFields: CustomFieldDefinition[] = [
  {
    id: 'cf_effort',
    name: 'Effort',
    type: 'number',
    projectIds: [],
    options: [],
    showOnCard: true,
    order: 0,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

const tasks: Task[] = [
  {
    id: 't_overdue',
    title: 'Alpha overdue',
    notes: '',
    status: 'active',
    dueDate: '2026-10-08',
    dueTime: null,
    isEvening: false,
    priority: 1,
    projectId: 'p1',
    sectionId: null,
    labelIds: ['l1'],
    subtasks: [{ id: 's1', title: 'sub', completed: false, children: [] }],
    checklist: [],
    reminders: [{ id: 'r1', offsetMinutes: 10 }],
    recurrence: null,
    estimatedMinutes: 45,
    customFields: { cf_effort: 8 },
    order: 0,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
    completedAt: null,
  },
  {
    id: 't_today',
    title: 'Beta today',
    notes: '',
    status: 'active',
    dueDate: '2026-10-10',
    dueTime: null,
    isEvening: false,
    priority: 3,
    projectId: 'p2',
    sectionId: null,
    labelIds: [],
    subtasks: [],
    checklist: [],
    reminders: [],
    recurrence: null,
    estimatedMinutes: 15,
    customFields: { cf_effort: 2 },
    order: 1,
    createdAt: '2026-10-02T00:00:00.000Z',
    updatedAt: '2026-10-02T00:00:00.000Z',
    completedAt: null,
  },
  {
    id: 't_future',
    title: 'Gamma future',
    notes: '',
    status: 'active',
    dueDate: '2026-10-25',
    dueTime: null,
    isEvening: false,
    priority: 2,
    projectId: 'p1',
    sectionId: null,
    labelIds: ['l1'],
    subtasks: [],
    checklist: [],
    reminders: [],
    recurrence: null,
    estimatedMinutes: 90,
    customFields: { cf_effort: 5 },
    order: 2,
    createdAt: '2026-10-03T00:00:00.000Z',
    updatedAt: '2026-10-03T00:00:00.000Z',
    completedAt: null,
  },
];

const routines: Routine[] = [
  {
    id: 'r_1',
    title: 'Daily walk',
    notes: '',
    repeatType: 'daily',
    weekdays: [],
    intervalDays: 1,
    startDate: '2026-10-01',
    durationType: 'forever',
    durationDays: null,
    endDate: null,
    ruleEffectiveFrom: '2026-10-01',
    historySegments: [],
    timeOfDay: null,
    reminderOffsetMinutes: null,
    projectId: 'p1',
    labelIds: ['l1'],
    priority: 2,
    archived: false,
    order: 0,
    createdAt: '2026-10-01T00:00:00.000Z',
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
];

const baseFilter: SavedFilter = {
  id: 'f1',
  name: 'Focus Now',
  icon: 'flame',
  color: '#0f766e',
  rootOperator: 'OR',
  groups: [
    {
      id: 'g1',
      operator: 'AND',
      conditions: [
        { id: 'c1', field: 'dueDate', operator: 'is', dueDateMode: 'overdue' },
        { id: 'c2', field: 'hasReminder', operator: 'is', value: true },
      ],
    },
    {
      id: 'g2',
      operator: 'AND',
      conditions: [
        { id: 'c3', field: 'dueDate', operator: 'is', dueDateMode: 'today' },
        { id: 'c4', field: 'estimatedDuration', operator: 'lte', value: 20 },
      ],
    },
  ],
  sortBy: 'priority',
  sortDir: 'asc',
  groupBy: 'none',
  pinToSidebar: true,
  pinToBottomNav: false,
  showOnToday: false,
  order: 0,
  createdAt: '2026-10-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
};

test('filterTasksBySavedFilter evaluates nested AND/OR groups accurately', () => {
  const result = filterTasksBySavedFilter(tasks, baseFilter, {
    todayISO: '2026-10-10',
    customFields,
  });
  assert.deepEqual(
    result.map((t) => t.id),
    ['t_overdue', 't_today']
  );
});

test('filter & count supports customField and isRoutine conditions', () => {
  const cfAndRoutineFilter: SavedFilter = {
    ...baseFilter,
    rootOperator: 'OR',
    groups: [
      {
        id: 'g_cf',
        operator: 'AND',
        conditions: [
          {
            id: 'c_cf',
            field: 'customField',
            operator: 'gte',
            customFieldId: 'cf_effort',
            value: 5,
          },
        ],
      },
      {
        id: 'g_r',
        operator: 'AND',
        conditions: [
          { id: 'c_r1', field: 'isRoutine', operator: 'is', value: true },
          { id: 'c_r2', field: 'project', operator: 'is', value: 'p1' },
        ],
      },
    ],
  };

  const count = countSavedFilterMatches(tasks, routines, cfAndRoutineFilter, {
    todayISO: '2026-10-10',
    customFields,
  });
  // t_overdue (effort 8), t_future (effort 5), r_1 (routine in p1) => 3
  assert.equal(count, 3);
});

test('sortSavedFilterTasks & groupTasksForList handle custom fields', () => {
  const sorted = sortSavedFilterTasks(
    tasks,
    { sortBy: 'customField', sortFieldId: 'cf_effort', sortDir: 'desc' },
    customFields
  );
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['t_overdue', 't_future', 't_today']
  );

  const grouped = groupTasksForList(tasks, 'priority', {
    projects: [],
    labels: [],
    customFields,
    lang: 'en',
    priorityLabels: { 1: 'P1', 2: 'P2', 3: 'P3', 4: 'P4' },
  });
  assert.equal(grouped.length, 3);
});
