import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { LocalSnapshotMeta, Task, TrashItem } from '../types';
import {
  addDaysISO,
  addMonthsISO,
  diffDaysISO,
  formatHijriDate,
  isValidDateISO,
  toLocalDateISO,
} from './dates';
import {
  appendErrorLogEntry,
  formatDiagnosticsReport,
  MAX_ERROR_LOG_ENTRIES,
  sanitizeErrorMessage,
} from './diagnostics';
import { applyIntegrityRepair, checkDataIntegrity, type IntegrityDataset } from './integrity';
import { computeNextOccurrence, isRecurrencePastEndDate } from './recurrence';
import {
  estimateJsonByteSize,
  formatSnapshotSize,
  selectSnapshotIdsToPrune,
  shouldTakeWeeklySnapshot,
} from './snapshots';
import { getTodayBuckets } from './taskFilters';
import { generateBulkTestTasks } from './testDataGenerator';
import {
  createTrashItem,
  getDaysUntilPurge,
  groupTrashByType,
  isTrashItemExpired,
  partitionExpiredTrash,
} from './trash';

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: overrides.id ?? 't1',
    title: overrides.title ?? 'Sample task',
    notes: '',
    status: overrides.status ?? 'active',
    dueDate: overrides.dueDate ?? null,
    dueTime: overrides.dueTime ?? null,
    isEvening: false,
    priority: 4,
    projectId: null,
    sectionId: null,
    labelIds: [],
    subtasks: [],
    checklist: [],
    recurrence: null,
    estimatedMinutes: null,
    reminders: [],
    order: 0,
    createdAt: '2026-01-15T10:00:00.000Z',
    updatedAt: '2026-01-15T10:00:00.000Z',
    completedAt: null,
    ...overrides,
  };
}

describe('dates safety & edge cases', () => {
  it('validates real vs impossible calendar dates', () => {
    assert.equal(isValidDateISO('2024-02-29'), true);
    assert.equal(isValidDateISO('2025-02-29'), false);
    assert.equal(isValidDateISO('2026-02-30'), false);
    assert.equal(isValidDateISO('2026-13-01'), false);
    assert.equal(isValidDateISO('2026-00-10'), false);
    assert.equal(isValidDateISO('2026-04-31'), false);
    assert.equal(isValidDateISO('not-a-date'), false);
    assert.equal(isValidDateISO(''), false);
    assert.equal(isValidDateISO('2026-12-31'), true);
  });

  it('handles leap year & DST-safe day math', () => {
    assert.equal(addDaysISO('2024-02-28', 1), '2024-02-29');
    assert.equal(addDaysISO('2024-02-29', 1), '2024-03-01');
    assert.equal(addDaysISO('2025-02-28', 1), '2025-03-01');
    assert.equal(diffDaysISO('2024-02-28', '2024-03-01'), 2);
    assert.equal(diffDaysISO('2026-03-07', '2026-03-09'), 2);
    assert.equal(diffDaysISO('2026-10-31', '2026-11-02'), 2);
  });

  it('clamps 29th-31st monthly transitions properly', () => {
    assert.equal(addMonthsISO('2026-01-31', 1), '2026-02-28');
    assert.equal(addMonthsISO('2024-01-31', 1), '2024-02-29');
    assert.equal(addMonthsISO('2026-03-31', 1), '2026-04-30');
    assert.equal(addMonthsISO('2026-12-15', 2), '2027-02-15');
  });

  it('converts timestamps to local calendar date respecting dayStartsAt', () => {
    const dt = new Date(2026, 4, 10, 2, 30, 0); // 2026-05-10 02:30 local
    assert.equal(toLocalDateISO(dt.toISOString(), '00:00'), '2026-05-10');
    assert.equal(toLocalDateISO(dt.toISOString(), '04:00'), '2026-05-09');
    assert.equal(toLocalDateISO('invalid-ts', '00:00'), null);
  });

  it('formats Hijri date cleanly in ar and en without throwing', () => {
    const ar = formatHijriDate('2026-03-20', 'ar');
    const en = formatHijriDate('2026-03-20', 'en');
    assert.ok(ar.length > 0);
    assert.ok(en.length > 0);
    assert.equal(formatHijriDate('2026-02-30', 'en'), '');
  });
});

describe('recurrence edge cases', () => {
  it('computes monthly 31st and respects endDate', () => {
    const next = computeNextOccurrence(
      '2026-01-31',
      { type: 'monthly', interval: 1, endDate: '2026-02-28' },
      '2026-01-31'
    );
    assert.equal(next, '2026-02-28');
    assert.equal(
      isRecurrencePastEndDate('2026-03-01', {
        type: 'monthly',
        interval: 1,
        endDate: '2026-02-28',
      }),
      true
    );
    assert.equal(
      isRecurrencePastEndDate('2026-02-28', {
        type: 'monthly',
        interval: 1,
        endDate: '2026-02-28',
      }),
      false
    );
  });

  it('filters completed tasks in getTodayBuckets using local date + dayStartsAt', () => {
    const localLate = new Date(2026, 4, 10, 1, 15, 0).toISOString();
    const t1 = makeTask({ id: 'c1', status: 'completed', completedAt: localLate });
    const bucketsMidnight = getTodayBuckets([t1], '2026-05-10', false, '00:00');
    const buckets4am = getTodayBuckets([t1], '2026-05-09', false, '04:00');
    assert.equal(bucketsMidnight.completed.length, 1);
    assert.equal(buckets4am.completed.length, 1);
  });
});

describe('trash helpers', () => {
  it('creates, expires, partitions, and groups trash items', () => {
    const task = makeTask({ id: 't_del', title: 'Deleted task' });
    const activeItem = createTrashItem({
      id: 'tr1',
      entityType: 'task',
      entityId: task.id,
      label: task.title,
      payload: task,
      retentionDays: 30,
      todayISO: '2026-05-01',
    });
    const expiredItem: TrashItem = createTrashItem({
      id: 'tr2',
      entityType: 'project',
      entityId: 'p_del',
      label: 'Old project',
      payload: {
        id: 'p_del',
        name: 'Old project',
        color: '#000',
        icon: 'folder',
        viewMode: 'list',
        archived: false,
        order: 0,
        createdAt: '2026-01-01T00:00:00.000Z',
      },
      retentionDays: 7,
      todayISO: '2026-04-01',
    });

    assert.equal(getDaysUntilPurge(activeItem, '2026-05-11'), 20);
    assert.equal(isTrashItemExpired(activeItem, '2026-05-11'), false);
    assert.equal(isTrashItemExpired(expiredItem, '2026-05-11'), true);

    const { active, expired } = partitionExpiredTrash([activeItem, expiredItem], '2026-05-11');
    assert.equal(active.length, 1);
    assert.equal(expired.length, 1);

    const grouped = groupTrashByType([expiredItem, activeItem]);
    assert.deepEqual(
      grouped.map((g) => g.type),
      ['task', 'project']
    );
  });
});

describe('snapshots retention & sizing', () => {
  it('prunes beyond 7 daily, 4 weekly, and 5 manual/safety snapshots', () => {
    const metas: LocalSnapshotMeta[] = [];
    for (let i = 0; i < 10; i++) {
      metas.push({
        id: `d${i}`,
        kind: 'daily',
        dateISO: `2026-05-${String(10 + i).padStart(2, '0')}`,
        createdAt: `2026-05-${String(10 + i).padStart(2, '0')}T08:00:00.000Z`,
        sizeBytes: 1024,
        schemaVersion: 7,
      });
    }
    for (let i = 0; i < 6; i++) {
      metas.push({
        id: `w${i}`,
        kind: 'weekly',
        dateISO: `2026-04-${String(1 + i * 5).padStart(2, '0')}`,
        createdAt: `2026-04-${String(1 + i * 5).padStart(2, '0')}T08:00:00.000Z`,
        sizeBytes: 2048,
        schemaVersion: 7,
      });
    }
    for (let i = 0; i < 7; i++) {
      metas.push({
        id: `m${i}`,
        kind: 'manual',
        dateISO: '2026-05-01',
        createdAt: `2026-05-01T0${i}:00:00.000Z`,
        sizeBytes: 512,
        schemaVersion: 7,
      });
    }

    const toPrune = selectSnapshotIdsToPrune(metas);
    assert.equal(toPrune.length, 3 + 2 + 2);
    assert.ok(toPrune.includes('d0'));
    assert.ok(toPrune.includes('w0'));
    assert.ok(toPrune.includes('m0'));
    assert.equal(shouldTakeWeeklySnapshot(metas, '2026-05-10'), true);
    assert.equal(formatSnapshotSize(estimateJsonByteSize({ ok: true }), 'en'), '1 KB');
    assert.equal(formatSnapshotSize(2048, 'en'), '2 KB');
    assert.equal(formatSnapshotSize(2 * 1024 * 1024, 'en'), '2.0 MB');
    assert.equal(formatSnapshotSize(0, 'ar'), '0 ك.ب');
  });
});

describe('diagnostics ring buffer & formatter', () => {
  it('caps error log at 50 entries and formats offline report', () => {
    let log = appendErrorLogEntry([], {
      id: 'e0',
      timestamp: '2026-05-01T00:00:00.000Z',
      message: sanitizeErrorMessage(new Error('boom')),
      screen: '/today',
    });
    for (let i = 1; i <= 60; i++) {
      log = appendErrorLogEntry(log, {
        id: `e${i}`,
        timestamp: '2026-05-01T00:00:00.000Z',
        message: `err ${i}`,
        screen: '/settings',
      });
    }
    assert.equal(log.length, MAX_ERROR_LOG_ENTRIES);
    assert.equal(log[0].id, 'e60');

    const report = formatDiagnosticsReport(log, {
      appVersion: '1.0.0',
      schemaVersion: 7,
      language: 'ar',
      taskCount: 10,
      projectCount: 2,
      routineCount: 1,
      trashCount: 3,
      snapshotCount: 4,
    });
    assert.ok(report.includes('Athar Diagnostics Report'));
    assert.ok(report.includes('DB Schema: v7'));
    assert.ok(report.includes('err 60'));
  });
});

describe('data integrity check & repair', () => {
  it('detects and repairs all broken reference categories', () => {
    const dataset: IntegrityDataset = {
      tasks: [
        makeTask({
          id: 'dup1',
          title: 'Broken task',
          projectId: 'missing_proj',
          sectionId: 'missing_sec',
          labelIds: ['missing_lbl'],
          dueDate: '2026-02-30',
          recurrence: { type: 'daily', interval: 1, endDate: '2026-99-99' },
          subtasks: [
            { id: 's1', title: 'Child A', completed: false, children: [] },
            { id: 's1', title: 'Dup Child', completed: false, children: [] },
          ],
        }),
        makeTask({ id: 'dup1', title: 'Duplicate row' }),
      ],
      projects: [],
      sections: [],
      labels: [],
      routines: [
        {
          id: 'r1',
          title: 'Broken routine',
          notes: '',
          repeatType: 'daily',
          weekdays: [],
          intervalDays: 1,
          startDate: 'bad-date',
          durationType: 'until',
          durationDays: null,
          endDate: '2026-02-31',
          ruleEffectiveFrom: '2026-01-01',
          historySegments: [],
          timeOfDay: null,
          reminderOffsetMinutes: null,
          projectId: 'missing_proj',
          labelIds: ['missing_lbl'],
          priority: 4,
          order: 0,
          archived: false,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      routineCompletions: [
        {
          id: 'rc1',
          routineId: 'deleted_routine',
          dateISO: '2026-05-01',
          status: 'done',
          completedAt: '2026-05-01T08:00:00.000Z',
        },
      ],
      dailyLogs: [
        {
          dateISO: '2026-05-01',
          topPriorityTaskIds: ['nonexistent_task'],
          note: '',
          mood: null,
          morningPlanCompletedAt: null,
          eveningReviewCompletedAt: null,
          updatedAt: '2026-05-01T08:00:00.000Z',
        },
      ],
      customFields: [
        {
          id: 'cf1',
          name: 'Priority Note',
          type: 'text',
          projectIds: ['missing_proj'],
          options: [],
          showOnCard: false,
          order: 0,
          createdAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      savedFilters: [
        {
          id: 'f1',
          name: 'Broken filter',
          icon: 'filter',
          color: '#000',
          rootOperator: 'AND',
          groups: [
            {
              id: 'g1',
              operator: 'AND',
              conditions: [
                { id: 'c1', field: 'project', operator: 'is', value: 'missing_proj' },
              ],
            },
          ],
          sortBy: 'order',
          sortDir: 'asc',
          groupBy: 'none',
          sortFieldId: 'missing_cf',
          pinToSidebar: false,
          pinToBottomNav: false,
          showOnToday: false,
          order: 0,
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
      countdowns: [
        {
          id: 'cd1',
          title: 'Bad countdown',
          targetDate: '2026-02-30',
          direction: 'countdown',
          icon: 'star',
          color: '#000',
          createdAt: '2026-01-01T00:00:00.000Z',
          updatedAt: '2026-01-01T00:00:00.000Z',
        },
      ],
    };

    const settingsSlice = {
      todaySections: [{ id: 'filter:missing_filter' as const, visible: true }],
      newTaskDefaults: {
        projectId: 'missing_proj',
        priority: 4 as const,
        reminderOffsetMinutes: null,
        estimatedMinutes: null,
      },
    };

    const reportBefore = checkDataIntegrity(dataset, settingsSlice);
    assert.ok(reportBefore.totalIssues >= 9);

    const repaired = applyIntegrityRepair(dataset, settingsSlice, '2026-05-10');
    assert.ok(repaired.repairedCount > 0);
    assert.equal(repaired.dataset.tasks.length, 1);
    assert.equal(repaired.dataset.tasks[0].projectId, null);
    assert.equal(repaired.dataset.tasks[0].dueDate, null);
    assert.equal(repaired.dataset.routineCompletions.length, 0);
    assert.equal(repaired.dataset.countdowns.length, 0);
    assert.equal(repaired.todaySections.length, 0);
    assert.equal(repaired.newTaskDefaults.projectId, null);

    const reportAfter = checkDataIntegrity(repaired.dataset, {
      todaySections: repaired.todaySections,
      newTaskDefaults: repaired.newTaskDefaults,
    });
    assert.equal(reportAfter.totalIssues, 0);
  });
});

describe('bulk test data generator', () => {
  it('generates 5,000 flagged tasks with valid dates', () => {
    const bulk = generateBulkTestTasks(5000, '2026-05-10');
    assert.equal(bulk.length, 5000);
    assert.ok(bulk.every((t) => t.isTestData === true));
    assert.ok(bulk.every((t) => t.dueDate === null || isValidDateISO(t.dueDate)));
    assert.ok(bulk.some((t) => /[\u0600-\u06FF]/.test(t.title)));
    assert.ok(bulk.some((t) => /[A-Za-z]/.test(t.title)));
  });
});
