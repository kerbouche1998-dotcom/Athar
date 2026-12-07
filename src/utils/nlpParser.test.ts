import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQuickAddInput } from './nlpParser';

test('parses full Arabic NLP input accurately', () => {
  const parsed = parseQuickAddInput(
    'اجتماع مع أحمد غدا 5 مساء كل أحد #عمل @مهم !1',
    '2026-12-07'
  );
  assert.equal(parsed.title, 'اجتماع مع أحمد');
  assert.equal(parsed.dueDate, '2026-12-08');
  assert.equal(parsed.dueTime, '17:00');
  assert.equal(parsed.isEvening, true);
  assert.deepEqual(parsed.recurrence, {
    type: 'weekly',
    interval: 1,
    weekdays: [0],
  });
  assert.equal(parsed.projectName, 'عمل');
  assert.deepEqual(parsed.labelNames, ['مهم']);
  assert.equal(parsed.priority, 1);
});

test('parses English NLP input with duration and multiple labels', () => {
  const parsed = parseQuickAddInput(
    'Review Q4 budget tomorrow 9:30am every week #Finance @review @urgent !2 ~45m',
    '2026-12-07'
  );
  assert.equal(parsed.title, 'Review Q4 budget');
  assert.equal(parsed.dueDate, '2026-12-08');
  assert.equal(parsed.dueTime, '09:30');
  assert.equal(parsed.isEvening, false);
  assert.equal(parsed.recurrence?.type, 'weekly');
  assert.equal(parsed.projectName, 'Finance');
  assert.deepEqual(parsed.labelNames, ['review', 'urgent']);
  assert.equal(parsed.priority, 2);
  assert.equal(parsed.estimatedMinutes, 45);
});

test('parses Arabic digits and after-completion recurrence', () => {
  const parsed = parseQuickAddInput(
    'سقي النباتات اليوم الساعة ٦ مساء بعد الإنجاز !٣',
    '2026-12-07'
  );
  assert.equal(parsed.title, 'سقي النباتات');
  assert.equal(parsed.dueDate, '2026-12-07');
  assert.equal(parsed.dueTime, '18:00');
  assert.equal(parsed.recurrence?.type, 'after_completion');
  assert.equal(parsed.priority, 3);
});
