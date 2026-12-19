import test from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_PACKS } from './starterPacks';

test('contains all 5 required starter packs with valid routines and templates', () => {
  const ids = STARTER_PACKS.map((p) => p.id);
  assert.deepEqual(ids, ['morning', 'evening', 'reading', 'exercise', 'quran_adhkar']);
  for (const pack of STARTER_PACKS) {
    assert.ok(pack.routines.length >= 2);
    assert.ok(pack.templates.length >= 1);
  }
  const quranPack = STARTER_PACKS.find((p) => p.id === 'quran_adhkar')!;
  assert.ok(quranPack.routines.some((r) => r.prayerAnchor?.prayer === 'fajr'));
  assert.ok(quranPack.routines.some((r) => r.prayerAnchor?.prayer === 'asr'));
});
