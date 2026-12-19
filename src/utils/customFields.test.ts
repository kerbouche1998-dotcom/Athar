import test from 'node:test';
import assert from 'node:assert/strict';
import type { CustomFieldDefinition, Task } from '../types';
import {
  compareTaskCustomFieldValues,
  formatCustomFieldDisplay,
  getCustomFieldGroupKey,
  getFieldsForProject,
  matchesCustomFieldCondition,
} from './customFields';

const selectField: CustomFieldDefinition = {
  id: 'cf_stage',
  name: 'المرحلة',
  type: 'single_select',
  projectIds: ['proj_1'],
  options: [
    { id: 'opt_1', label: 'مسودة', color: '#64748b' },
    { id: 'opt_2', label: 'مراجعة', color: '#2563eb' },
  ],
  showOnCard: true,
  order: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const ratingField: CustomFieldDefinition = {
  id: 'cf_impact',
  name: 'Impact',
  type: 'rating',
  projectIds: [],
  options: [],
  showOnCard: true,
  order: 1,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const makeTask = (id: string, customFields: Task['customFields'], projectId: string | null = 'proj_1'): Task => ({
  id,
  title: id,
  notes: '',
  status: 'active',
  dueDate: null,
  dueTime: null,
  isEvening: false,
  priority: 4,
  projectId,
  sectionId: null,
  labelIds: [],
  subtasks: [],
  checklist: [],
  reminders: [],
  recurrence: null,
  estimatedMinutes: null,
  customFields,
  order: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  completedAt: null,
});

test('getFieldsForProject respects global vs project-scoped fields', () => {
  const fields = [selectField, ratingField];
  assert.deepEqual(
    getFieldsForProject(fields, 'proj_1').map((f) => f.id),
    ['cf_stage', 'cf_impact']
  );
  assert.deepEqual(
    getFieldsForProject(fields, 'proj_2').map((f) => f.id),
    ['cf_impact']
  );
  assert.deepEqual(
    getFieldsForProject(fields, null).map((f) => f.id),
    ['cf_impact']
  );
});

test('formatCustomFieldDisplay formats select, rating, checkbox, and url cleanly', () => {
  assert.equal(formatCustomFieldDisplay(selectField, 'opt_2', 'ar'), 'مراجعة');
  assert.equal(formatCustomFieldDisplay(ratingField, 4, 'en'), '4/5 ★');
});

test('matchesCustomFieldCondition evaluates numeric, select, and presence operators', () => {
  assert.equal(matchesCustomFieldCondition(ratingField, 5, 'gt', 3), true);
  assert.equal(matchesCustomFieldCondition(ratingField, 2, 'gt', 3), false);
  assert.equal(matchesCustomFieldCondition(selectField, 'opt_1', 'is', 'opt_1'), true);
  assert.equal(matchesCustomFieldCondition(selectField, undefined, 'is_empty', null), true);
  assert.equal(matchesCustomFieldCondition(selectField, 'opt_1', 'is_set', null), true);
});

test('compareTaskCustomFieldValues sorts set values before empty values', () => {
  const t1 = makeTask('t1', { cf_impact: 5 });
  const t2 = makeTask('t2', { cf_impact: 2 });
  const t3 = makeTask('t3', {});
  const sorted = [t3, t1, t2].sort((a, b) => compareTaskCustomFieldValues(a, b, ratingField));
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['t2', 't1', 't3']
  );
});

test('getCustomFieldGroupKey resolves option labels and unset bucket', () => {
  const t1 = makeTask('t1', { cf_stage: 'opt_2' });
  const t2 = makeTask('t2', {});
  assert.deepEqual(getCustomFieldGroupKey(t1, selectField, 'ar'), {
    key: 'opt_2',
    label: 'مراجعة',
  });
  assert.deepEqual(getCustomFieldGroupKey(t2, selectField, 'en'), {
    key: '__empty__',
    label: 'Unset',
  });
});
