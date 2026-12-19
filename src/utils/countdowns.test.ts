import test from 'node:test';
import assert from 'node:assert/strict';
import { computeCountdownDelta, sortCountdownsForDisplay } from './countdowns';
import type { CountdownItem } from '../types';

test('computes upcoming countdown days left accurately', () => {
  const res = computeCountdownDelta(
    { targetDate: '2026-12-20', direction: 'countdown' },
    '2026-12-10',
    'en'
  );
  assert.equal(res.state, 'upcoming');
  assert.equal(res.absDays, 10);
  assert.equal(res.caption, '10 days left');
});

test('computes today and count-up elapsed days accurately', () => {
  const todayRes = computeCountdownDelta(
    { targetDate: '2026-12-10', direction: 'countdown' },
    '2026-12-10',
    'ar'
  );
  assert.equal(todayRes.state, 'today');
  assert.equal(todayRes.caption, 'اليوم!');

  const countupRes = computeCountdownDelta(
    { targetDate: '2026-12-01', direction: 'countup' },
    '2026-12-10',
    'en'
  );
  assert.equal(countupRes.state, 'since');
  assert.equal(countupRes.absDays, 9);
  assert.equal(countupRes.caption, '9 days since');
});

test('sorts upcoming countdowns nearest first before past items', () => {
  const mk = (id: string, targetDate: string): CountdownItem => ({
    id,
    title: id,
    targetDate,
    icon: 'flag',
    color: '#0f766e',
    direction: 'countdown',
    createdAt: '',
    updatedAt: '',
  });
  const sorted = sortCountdownsForDisplay(
    [mk('past', '2026-12-05'), mk('far', '2026-12-30'), mk('soon', '2026-12-12')],
    '2026-12-10'
  );
  assert.deepEqual(
    sorted.map((s) => s.id),
    ['soon', 'far', 'past']
  );
});
