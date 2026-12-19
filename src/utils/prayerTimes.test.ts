import test from 'node:test';
import assert from 'node:assert/strict';
import type { PrayerSettings } from '../types';
import { ALGERIA_WILAYA_CITIES } from './algeriaCities';
import {
  buildRollingPrayerNotifications,
  computeDailyPrayerTimes,
  formatPrayerAnchorLabel,
  getNextPrayerInfo,
  resolvePrayerAnchorMinutes,
  resolvePrayerAnchorTime24,
} from './prayerTimes';

const BASE_PRAYER_SETTINGS: PrayerSettings = {
  location: {
    name: 'الجزائر',
    latitude: 36.7538,
    longitude: 3.0588,
    source: 'city',
    cityCode: '16',
  },
  method: 'algeria',
  customFajrAngle: 18,
  customIshaAngle: 17,
  asrSchool: 'standard',
  adjustments: {
    fajr: 0,
    sunrise: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
  },
  notificationsEnabled: true,
  notificationMinutesBefore: 10,
  enabledPrayerNotifications: {
    fajr: true,
    sunrise: false,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
  },
};

test('dataset includes all 58 Algerian wilaya capitals with valid coordinates', () => {
  assert.equal(ALGERIA_WILAYA_CITIES.length, 58);
  const codes = new Set(ALGERIA_WILAYA_CITIES.map((c) => c.code));
  assert.equal(codes.size, 58);
  for (const city of ALGERIA_WILAYA_CITIES) {
    assert.ok(city.latitude > 18 && city.latitude < 38);
    assert.ok(city.longitude > -10 && city.longitude < 12);
  }
});

test('returns null when no location has been chosen yet', () => {
  const noLoc: PrayerSettings = { ...BASE_PRAYER_SETTINGS, location: null };
  assert.equal(computeDailyPrayerTimes('2026-06-21', noLoc), null);
  assert.equal(
    resolvePrayerAnchorTime24({ prayer: 'fajr', relation: 'after', offsetMinutes: 15 }, '2026-06-21', noLoc),
    null
  );
  assert.equal(getNextPrayerInfo(new Date('2026-06-21T10:00:00'), noLoc), null);
});

test('computes ordered daily prayer times and shifts seasonally between winter and summer', () => {
  const winter = computeDailyPrayerTimes('2026-12-21', BASE_PRAYER_SETTINGS);
  const summer = computeDailyPrayerTimes('2026-06-21', BASE_PRAYER_SETTINGS);
  assert.ok(winter && summer);

  assert.ok(winter.minutes.fajr < winter.minutes.sunrise);
  assert.ok(winter.minutes.sunrise < winter.minutes.dhuhr);
  assert.ok(winter.minutes.dhuhr < winter.minutes.asr);
  assert.ok(winter.minutes.asr < winter.minutes.maghrib);
  assert.ok(winter.minutes.maghrib < winter.minutes.isha);

  const winterAfterFajr = resolvePrayerAnchorMinutes(
    { prayer: 'fajr', relation: 'after', offsetMinutes: 20 },
    '2026-12-21',
    BASE_PRAYER_SETTINGS
  );
  const summerAfterFajr = resolvePrayerAnchorMinutes(
    { prayer: 'fajr', relation: 'after', offsetMinutes: 20 },
    '2026-06-21',
    BASE_PRAYER_SETTINGS
  );
  assert.ok(winterAfterFajr !== null && summerAfterFajr !== null);
  assert.notEqual(winterAfterFajr, summerAfterFajr);
  assert.equal(winterAfterFajr, winter.minutes.fajr + 20);
});

test('applies manual adjustments and Asr school', () => {
  const adjusted: PrayerSettings = {
    ...BASE_PRAYER_SETTINGS,
    asrSchool: 'hanafi',
    adjustments: { ...BASE_PRAYER_SETTINGS.adjustments, dhuhr: 5 },
  };
  const baseRes = computeDailyPrayerTimes('2026-04-15', BASE_PRAYER_SETTINGS)!;
  const adjRes = computeDailyPrayerTimes('2026-04-15', adjusted)!;
  assert.equal(adjRes.minutes.dhuhr - baseRes.minutes.dhuhr, 5);
  assert.ok(adjRes.minutes.asr > baseRes.minutes.asr);
});

test('builds 14-day rolling pre-prayer notifications only for enabled prayers', () => {
  const now = new Date('2026-05-01T00:05:00');
  const items = buildRollingPrayerNotifications(now, 14, BASE_PRAYER_SETTINGS);
  // 5 obligatory prayers enabled * 14 days = 70 notifications (sunrise is disabled)
  assert.equal(items.length, 70);
  assert.ok(items.every((item) => item.prayer !== 'sunrise'));
  assert.ok(items.every((item) => item.triggerAtMs > now.getTime()));
});

test('formats prayer anchor labels cleanly in Arabic and English', () => {
  assert.equal(
    formatPrayerAnchorLabel({ prayer: 'fajr', relation: 'after', offsetMinutes: 15 }, 'ar'),
    'بعد الفجر (+15 د)'
  );
  assert.equal(
    formatPrayerAnchorLabel({ prayer: 'dhuhr', relation: 'before', offsetMinutes: 10 }, 'en'),
    'Before Dhuhr (-10m)'
  );
});
