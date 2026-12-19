import test from 'node:test';
import assert from 'node:assert/strict';
import { computeBackupSafetyStatus } from './backupSafety';
import type { BackupSafetySettings } from '../types';

test('flags never backed up and computes days since last backup', () => {
  const never: BackupSafetySettings = {
    reminderEnabled: true,
    reminderWeekday: 5, // Friday
    warnAfterDays: 7,
    lastBackupAt: null,
  };
  const nowThursday = new Date('2026-12-10T10:00:00'); // Thursday (4)
  const stNever = computeBackupSafetyStatus(never, nowThursday, '2026-12-10');
  assert.equal(stNever.isNeverBackedUp, true);
  assert.equal(stNever.isOverdueWarning, true);
  assert.equal(stNever.shouldShowBanner, false);

  const nowFriday = new Date('2026-12-11T10:00:00'); // Friday (5)
  const stFriday = computeBackupSafetyStatus(never, nowFriday, '2026-12-11');
  assert.equal(stFriday.isWeeklyReminderDay, true);
  assert.equal(stFriday.shouldShowBanner, true);

  const oldBackup: BackupSafetySettings = {
    ...never,
    lastBackupAt: '2026-12-01T12:00:00.000Z',
  };
  const stOld = computeBackupSafetyStatus(oldBackup, nowThursday, '2026-12-10');
  assert.equal(stOld.daysSinceBackup, 9);
  assert.equal(stOld.isOverdueWarning, true);
  assert.equal(stOld.shouldShowBanner, true);

  const freshBackup: BackupSafetySettings = {
    ...never,
    lastBackupAt: '2026-12-10T09:00:00.000Z',
  };
  const stFresh = computeBackupSafetyStatus(freshBackup, nowThursday, '2026-12-10');
  assert.equal(stFresh.daysSinceBackup, 0);
  assert.equal(stFresh.isOverdueWarning, false);
  assert.equal(stFresh.shouldShowBanner, false);
});
