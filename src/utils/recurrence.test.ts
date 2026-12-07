import test from 'node:test';
import assert from 'node:assert/strict';
import { computeNextOccurrence } from './recurrence';
import { addSubtaskInTree, countSubtasks, toggleSubtaskInTree } from './taskFilters';
import type { SubtaskNode } from '../types';

test('computes daily, weekly, monthly, and after-completion recurrences', () => {
  assert.equal(
    computeNextOccurrence('2026-12-07', { type: 'daily', interval: 2 }, '2026-12-07'),
    '2026-12-09'
  );

  // 2026-12-07 is Monday (day 1). Next Wednesday (day 3) is 2026-12-09.
  assert.equal(
    computeNextOccurrence(
      '2026-12-07',
      { type: 'weekly', interval: 1, weekdays: [3, 5] },
      '2026-12-07'
    ),
    '2026-12-09'
  );

  // Monthly preserves day or clamps to month length
  assert.equal(
    computeNextOccurrence('2026-01-31', { type: 'monthly', interval: 1, monthDay: 31 }, '2026-01-31'),
    '2026-02-28'
  );

  // After completion computes relative to completionDateISO
  assert.equal(
    computeNextOccurrence(
      '2026-12-01',
      { type: 'after_completion', interval: 5, customUnit: 'days' },
      '2026-12-10'
    ),
    '2026-12-15'
  );
});

test('nested subtask tree helpers add, toggle, and count recursively', () => {
  let tree: SubtaskNode[] = [
    { id: 's1', title: 'Parent', completed: false, children: [] },
  ];
  tree = addSubtaskInTree(tree, 's1', {
    id: 's2',
    title: 'Child',
    completed: false,
    children: [],
  });
  tree = toggleSubtaskInTree(tree, 's2');
  const counts = countSubtasks(tree);
  assert.deepEqual(counts, { total: 2, done: 1 });
});
