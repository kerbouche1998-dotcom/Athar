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

test('parses Arabic daily routine phrase with duration in days', () => {
  const parsed = parseQuickAddInput(
    'اقرأ ورد القرآن كل يوم لمدة 30 يوم',
    '2026-12-07'
  );
  assert.equal(parsed.title, 'اقرأ ورد القرآن');
  assert.equal(parsed.isRoutine, true);
  assert.equal(parsed.routineRepeatType, 'daily');
  assert.equal(parsed.routineDurationType, 'days');
  assert.equal(parsed.routineDurationDays, 30);
});

test('parses English daily routine phrase with duration in weeks', () => {
  const parsed = parseQuickAddInput(
    'Morning walk every day for 2 weeks 7am #Health',
    '2026-12-07'
  );
  assert.equal(parsed.title, 'Morning walk');
  assert.equal(parsed.isRoutine, true);
  assert.equal(parsed.routineRepeatType, 'daily');
  assert.equal(parsed.routineDurationType, 'days');
  assert.equal(parsed.routineDurationDays, 14);
  assert.equal(parsed.dueTime, '07:00');
  assert.equal(parsed.projectName, 'Health');
});

test('parses Arabic and English prayer anchors with offsets', () => {
  const ar = parseQuickAddInput(
    'قراءة ورد القرآن بعد الفجر بـ 15 دقيقة كل يوم لمدة 30 يوم',
    '2026-12-07'
  );
  assert.equal(ar.title, 'قراءة ورد القرآن');
  assert.deepEqual(ar.prayerAnchor, {
    prayer: 'fajr',
    relation: 'after',
    offsetMinutes: 15,
  });
  assert.equal(ar.isRoutine, true);
  assert.equal(ar.routineDurationDays, 30);

  const en = parseQuickAddInput(
    'Prepare lunch before Dhuhr - 20 min tomorrow !2',
    '2026-12-07'
  );
  assert.equal(en.title, 'Prepare lunch');
  assert.equal(en.dueDate, '2026-12-08');
  assert.equal(en.priority, 2);
  assert.deepEqual(en.prayerAnchor, {
    prayer: 'dhuhr',
    relation: 'before',
    offsetMinutes: 20,
  });

  const maghrib = parseQuickAddInput('مراجعة سريعة بعد المغرب', '2026-12-07');
  assert.equal(maghrib.title, 'مراجعة سريعة');
  assert.equal(maghrib.isEvening, true);
  assert.deepEqual(maghrib.prayerAnchor, {
    prayer: 'maghrib',
    relation: 'after',
    offsetMinutes: 0,
  });
});

