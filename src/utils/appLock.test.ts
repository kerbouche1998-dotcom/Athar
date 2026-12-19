import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  APP_LOCK_COOLDOWN_MS,
  APP_LOCK_MAX_ATTEMPTS,
  constantTimeEqual,
  evaluateFailedPinAttempt,
  generatePinSalt,
  getRemainingLockoutSeconds,
  hashPinWithPbkdf2,
  isValidPinFormat,
  shouldLockAfterBackground,
  verifyPinAgainstRecord,
} from './appLock.ts';
import { classifyGeolocationError, GeolocationError } from '../services/geolocationService.ts';

describe('appLock helpers', () => {
  it('validates 4 to 6 digit numeric PIN format', () => {
    assert.equal(isValidPinFormat('1234'), true);
    assert.equal(isValidPinFormat('12345'), true);
    assert.equal(isValidPinFormat('098765'), true);
    assert.equal(isValidPinFormat('123'), false);
    assert.equal(isValidPinFormat('1234567'), false);
    assert.equal(isValidPinFormat('12ab'), false);
    assert.equal(isValidPinFormat(''), false);
  });

  it('generates distinct random salts', () => {
    const s1 = generatePinSalt();
    const s2 = generatePinSalt();
    assert.ok(s1.length >= 16);
    assert.notEqual(s1, s2);
  });

  it('hashes and verifies PIN using PBKDF2 with constant-time compare', async () => {
    const salt = generatePinSalt();
    const hash = await hashPinWithPbkdf2('4829', salt, 1000);
    assert.notEqual(hash, '4829');
    assert.equal(constantTimeEqual(hash, hash), true);
    assert.equal(constantTimeEqual(hash, hash.slice(0, -1) + (hash.endsWith('A') ? 'B' : 'A')), false);
    assert.equal(constantTimeEqual('abc', 'abcd'), false);

    const record = { pinHash: hash, pinSalt: salt, iterations: 1000 };
    assert.equal(await verifyPinAgainstRecord('4829', record), true);
    assert.equal(await verifyPinAgainstRecord('4820', record), false);
    assert.equal(await verifyPinAgainstRecord('12', record), false);
    assert.equal(await verifyPinAgainstRecord('4829', { pinHash: null, pinSalt: null, iterations: 1000 }), false);
  });

  it('decides when to re-lock based on background delay', () => {
    const t0 = 1_700_000_000_000;
    assert.equal(shouldLockAfterBackground(false, true, t0, t0 + 999_999, 0), false);
    assert.equal(shouldLockAfterBackground(true, false, t0, t0 + 999_999, 0), false);
    assert.equal(shouldLockAfterBackground(true, true, null, t0 + 999_999, 0), false);

    // 0 min: immediately
    assert.equal(shouldLockAfterBackground(true, true, t0, t0, 0), true);
    // 1 min delay
    assert.equal(shouldLockAfterBackground(true, true, t0, t0 + 59_999, 1), false);
    assert.equal(shouldLockAfterBackground(true, true, t0, t0 + 60_000, 1), true);
    // 5 min delay
    assert.equal(shouldLockAfterBackground(true, true, t0, t0 + 299_999, 5), false);
    assert.equal(shouldLockAfterBackground(true, true, t0, t0 + 300_000, 5), true);
    // 15 min delay
    assert.equal(shouldLockAfterBackground(true, true, t0, t0 + 899_999, 15), false);
    assert.equal(shouldLockAfterBackground(true, true, t0, t0 + 900_000, 15), true);
  });

  it('triggers 30s cooldown after 5 wrong attempts and computes remaining seconds', () => {
    const now = 1_700_000_000_000;
    let count = 0;
    for (let i = 1; i < APP_LOCK_MAX_ATTEMPTS; i += 1) {
      const res = evaluateFailedPinAttempt(count, now);
      assert.equal(res.triggeredCooldown, false);
      assert.equal(res.lockoutUntilMs, null);
      assert.equal(res.failedAttempts, i);
      count = res.failedAttempts;
    }

    const fifth = evaluateFailedPinAttempt(count, now);
    assert.equal(fifth.triggeredCooldown, true);
    assert.equal(fifth.failedAttempts, 0);
    assert.equal(fifth.lockoutUntilMs, now + APP_LOCK_COOLDOWN_MS);

    assert.equal(getRemainingLockoutSeconds(fifth.lockoutUntilMs, now), 30);
    assert.equal(getRemainingLockoutSeconds(fifth.lockoutUntilMs, now + 10_500), 20);
    assert.equal(getRemainingLockoutSeconds(fifth.lockoutUntilMs, now + APP_LOCK_COOLDOWN_MS), 0);
    assert.equal(getRemainingLockoutSeconds(null, now), 0);
  });
});

describe('classifyGeolocationError', () => {
  it('maps native/web geolocation errors cleanly', () => {
    assert.equal(classifyGeolocationError(new GeolocationError('denied')), 'denied');
    assert.equal(classifyGeolocationError(new GeolocationError('timeout')), 'timeout');
    assert.equal(classifyGeolocationError({ code: 1 }), 'denied');
    assert.equal(classifyGeolocationError({ message: 'User denied Geolocation' }), 'denied');
    assert.equal(classifyGeolocationError({ message: 'Location permission missing' }), 'denied');
    assert.equal(classifyGeolocationError({ code: 3 }), 'timeout');
    assert.equal(classifyGeolocationError({ message: 'Request timed out' }), 'timeout');
    assert.equal(classifyGeolocationError({ code: 2, message: 'Position unavailable' }), 'unavailable');
    assert.equal(classifyGeolocationError(null), 'unavailable');
  });
});
