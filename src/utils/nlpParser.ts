import type {
  ParsedQuickAdd,
  PrayerAnchor,
  PrayerAnchorRelation,
  PrayerName,
  Priority,
  RecurrenceRule,
  RoutineDurationType,
  RoutineRepeatType,
} from '../types';
import { addDaysISO, getTodayISO, parseDateISO } from './dates';

const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
};

export function normalizeArabicDigits(text: string): string {
  return text.replace(/[٠-٩]/g, (d) => ARABIC_DIGITS[d] ?? d);
}

const WEEKDAY_MAP: Array<{ patterns: string[]; day: number }> = [
  { patterns: ['الأحد', 'الاحد', 'أحد', 'احد', 'sunday', 'sun'], day: 0 },
  { patterns: ['الإثنين', 'الاثنين', 'إثنين', 'اثنين', 'monday', 'mon'], day: 1 },
  { patterns: ['الثلاثاء', 'ثلاثاء', 'tuesday', 'tue', 'tues'], day: 2 },
  { patterns: ['الأربعاء', 'الاربعاء', 'أربعاء', 'اربعاء', 'wednesday', 'wed'], day: 3 },
  { patterns: ['الخميس', 'خميس', 'thursday', 'thu', 'thur'], day: 4 },
  { patterns: ['الجمعة', 'جمعة', 'جمعه', 'friday', 'fri'], day: 5 },
  { patterns: ['السبت', 'سبت', 'saturday', 'sat'], day: 6 },
];

function nextDateForWeekday(targetDay: number, baseISO: string): string {
  const dt = parseDateISO(baseISO);
  const current = dt.getDay();
  let delta = (targetDay - current + 7) % 7;
  if (delta === 0) delta = 7;
  return addDaysISO(baseISO, delta);
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function parseQuickAddInput(
  rawInput: string,
  referenceDateISO: string = getTodayISO()
): ParsedQuickAdd {
  let working = normalizeArabicDigits(rawInput).trim();

  let priority: Priority = 4;
  let projectName: string | null = null;
  const labelNames: string[] = [];
  let dueDate: string | null = null;
  let dueTime: string | null = null;
  let prayerAnchor: PrayerAnchor | null = null;
  let isEvening = false;
  let recurrence: RecurrenceRule | null = null;
  let estimatedMinutes: number | null = null;

  // Routine parsing fields
  let isRoutine = false;
  let routineRepeatType: RoutineRepeatType = 'daily';
  let routineWeekdays: number[] = [];
  let routineIntervalDays = 1;
  let routineDurationType: RoutineDurationType = 'days';
  let routineDurationDays: number | null = null;

  // 1. Priority: !1..4 or p1..p4
  working = working.replace(/(?:^|\s)(?:!([1-4])|p([1-4]))(?=\s|$)/gi, (_, a, b) => {
    const val = Number(a || b);
    if (val >= 1 && val <= 4) priority = val as Priority;
    return ' ';
  });

  // 2. Project: #word
  working = working.replace(/(?:^|\s)#([^\s#@!~]+)/g, (_, name) => {
    if (!projectName) projectName = name;
    return ' ';
  });

  // 3. Labels: @word
  working = working.replace(/(?:^|\s)@([^\s#@!~]+)/g, (_, name) => {
    if (!labelNames.includes(name)) labelNames.push(name);
    return ' ';
  });

  // 4. Routine duration phrases ("لمدة 30 يوم", "لمدة أسبوعين", "for 2 weeks", "for 14 days", "لمدة شهر", "بلا نهاية", "forever")
  const arDurationMatch = working.match(
    /(?:^|\s)لمدة\s+(?:(\d+)\s*(أيام|يوم|أسابيع|اسابيع|أسبوع|اسبوع|أشهر|اشهر|شهر)|(يومين|أسبوعين|اسبوعين|أسبوع|اسبوع|شهرين|شهر))(?=\s|$)/i
  );
  if (arDurationMatch) {
    isRoutine = true;
    routineDurationType = 'days';
    if (arDurationMatch[1]) {
      const n = Math.max(1, Number(arDurationMatch[1]));
      const unit = arDurationMatch[2];
      if (unit.includes('سبوع')) routineDurationDays = n * 7;
      else if (unit.includes('شهر')) routineDurationDays = n * 30;
      else routineDurationDays = n;
    } else if (arDurationMatch[3]) {
      const word = arDurationMatch[3];
      if (word === 'يومين') routineDurationDays = 2;
      else if (word.includes('سبوعين')) routineDurationDays = 14;
      else if (word.includes('سبوع')) routineDurationDays = 7;
      else if (word === 'شهرين') routineDurationDays = 60;
      else if (word === 'شهر') routineDurationDays = 30;
    }
    working = working.replace(arDurationMatch[0], ' ');
  }

  const enDurationMatch = working.match(
    /(?:^|\s)for\s+(\d+)\s+(days?|weeks?|months?)(?=\s|$)/i
  );
  if (enDurationMatch) {
    isRoutine = true;
    routineDurationType = 'days';
    const n = Math.max(1, Number(enDurationMatch[1]));
    const unit = enDurationMatch[2].toLowerCase();
    if (unit.startsWith('week')) routineDurationDays = n * 7;
    else if (unit.startsWith('month')) routineDurationDays = n * 30;
    else routineDurationDays = n;
    working = working.replace(enDurationMatch[0], ' ');
  }

  if (/(?:^|\s)(?:روتين|routine)(?=\s|$)/i.test(working)) {
    isRoutine = true;
    working = working.replace(/(?:^|\s)(?:روتين|routine)(?=\s|$)/gi, ' ');
  }

  if (/(?:^|\s)(?:دائماً|دائما|بلا\s*نهاية|forever)(?=\s|$)/i.test(working)) {
    if (isRoutine) {
      routineDurationType = 'forever';
      routineDurationDays = null;
      working = working.replace(/(?:^|\s)(?:دائماً|دائما|بلا\s*نهاية|forever)(?=\s|$)/gi, ' ');
    }
  }

  // 4.5 Prayer anchor extraction ("بعد الفجر", "قبل الظهر بـ 15 دقيقة", "after Fajr + 20 min", "before Maghrib - 10m")
  const PRAYER_WORDS: Array<{ prayer: PrayerName; pat: string }> = [
    { prayer: 'fajr', pat: '(?:صلاة\\s*)?(?:الفجر|فجر|fajr)' },
    { prayer: 'sunrise', pat: '(?:الشروق|شروق|sunrise)' },
    { prayer: 'dhuhr', pat: '(?:صلاة\\s*)?(?:الظهر|ظهر|dhuhr|zuhr)' },
    { prayer: 'asr', pat: '(?:صلاة\\s*)?(?:العصر|عصر|asr)' },
    { prayer: 'maghrib', pat: '(?:صلاة\\s*)?(?:المغرب|مغرب|maghrib)' },
    { prayer: 'isha', pat: '(?:صلاة\\s*)?(?:العشاء|عشاء|isha)' },
  ];

  for (const entry of PRAYER_WORDS) {
    const arRe = new RegExp(
      `(?:^|\\s)(بعد|قبل)\\s+${entry.pat}(?:\\s*(?:بـ|ب|\\+|-)\\s*(\\d+)\\s*(?:دقيقة|دقائق|د|m|min|mins)?)?(?=\\s|$)`,
      'i'
    );
    const arMatch = working.match(arRe);
    if (arMatch) {
      const relation: PrayerAnchorRelation = arMatch[1] === 'قبل' ? 'before' : 'after';
      const offsetMinutes = arMatch[2] ? Math.max(0, Number(arMatch[2])) : 0;
      prayerAnchor = { prayer: entry.prayer, relation, offsetMinutes };
      if (entry.prayer === 'maghrib' || entry.prayer === 'isha') {
        isEvening = true;
      }
      working = working.replace(arMatch[0], ' ');
      break;
    }

    const enRe = new RegExp(
      `(?:^|\\s)(after|before)\\s+${entry.pat}(?:\\s*(?:by|\\+|-)\\s*(\\d+)\\s*(?:minutes?|mins?|m)?)?(?=\\s|$)`,
      'i'
    );
    const enMatch = working.match(enRe);
    if (enMatch) {
      const relation: PrayerAnchorRelation =
        enMatch[1].toLowerCase() === 'before' ? 'before' : 'after';
      const offsetMinutes = enMatch[2] ? Math.max(0, Number(enMatch[2])) : 0;
      prayerAnchor = { prayer: entry.prayer, relation, offsetMinutes };
      if (entry.prayer === 'maghrib' || entry.prayer === 'isha') {
        isEvening = true;
      }
      working = working.replace(enMatch[0], ' ');
      break;
    }
  }

  // 5. Estimated duration: ~30m, ~2h, 30د, 30 دقيقة
  working = working.replace(
    /(?:^|\s)~?(\d+)\s*(m|min|mins|h|hr|hrs|د|دقيقة|دقائق)(?=\s|$)/gi,
    (full, numStr, unit) => {
      if (
        !full.trim().startsWith('~') &&
        !['د', 'دقيقة', 'دقائق', 'm', 'min', 'mins', 'h', 'hr', 'hrs'].includes(
          unit.toLowerCase()
        )
      ) {
        return full;
      }
      const n = Number(numStr);
      if (n > 0) {
        const lower = unit.toLowerCase();
        estimatedMinutes = lower.startsWith('h') ? n * 60 : n;
        return ' ';
      }
      return full;
    }
  );

  // 6. Explicit Date extraction
  const isoMatch = working.match(/(?:^|\s)(\d{4}-\d{2}-\d{2})(?=\s|$)/);
  if (isoMatch) {
    dueDate = isoMatch[1];
    working = working.replace(isoMatch[0], ' ');
  }

  if (
    !dueDate &&
    /(?:^|\s)(?:بعد\s*غد|بعد\s*بكرة|day\s*after\s*tomorrow)(?=\s|$)/i.test(working)
  ) {
    dueDate = addDaysISO(referenceDateISO, 2);
    working = working.replace(
      /(?:^|\s)(?:بعد\s*غد|بعد\s*بكرة|day\s*after\s*tomorrow)(?=\s|$)/gi,
      ' '
    );
  }

  if (
    !dueDate &&
    /(?:^|\s)(?:غداً|غدا|بكرة|بكره|tomorrow|tmr)(?=\s|$)/i.test(working)
  ) {
    dueDate = addDaysISO(referenceDateISO, 1);
    working = working.replace(
      /(?:^|\s)(?:غداً|غدا|بكرة|بكره|tomorrow|tmr)(?=\s|$)/gi,
      ' '
    );
  }

  if (!dueDate && /(?:^|\s)(?:اليوم|today)(?=\s|$)/i.test(working)) {
    dueDate = referenceDateISO;
    working = working.replace(/(?:^|\s)(?:اليوم|today)(?=\s|$)/gi, ' ');
  }

  if (/(?:^|\s)(?:هذا\s*المساء|مساءً|tonight|evening)(?=\s|$)/i.test(working)) {
    isEvening = true;
    if (!dueDate) dueDate = referenceDateISO;
    working = working.replace(/(?:^|\s)(?:هذا\s*المساء|مساءً|tonight|evening)(?=\s|$)/gi, ' ');
  }

  // 7. Recurrence & Routine Repeat phrases
  if (/(?:بعد\s*الإنجاز|بعد\s*الانجاز|after\s*completion)/i.test(working)) {
    recurrence = { type: 'after_completion', interval: 1, customUnit: 'days' };
    working = working.replace(/(?:بعد\s*الإنجاز|بعد\s*الانجاز|after\s*completion)/gi, ' ');
  }

  if (!recurrence && /(?:كل\s*يومين|every\s*2\s*days|every\s*other\s*day)/i.test(working)) {
    recurrence = { type: 'custom', interval: 2, customUnit: 'days' };
    routineRepeatType = 'interval';
    routineIntervalDays = 2;
    working = working.replace(
      /(?:كل\s*يومين|every\s*2\s*days|every\s*other\s*day)/gi,
      ' '
    );
  }

  if (!recurrence && /(?:كل\s*يوم|يومياً|يوميا|every\s*day|daily)/i.test(working)) {
    recurrence = { type: 'daily', interval: 1 };
    routineRepeatType = 'daily';
    routineIntervalDays = 1;
    working = working.replace(/(?:كل\s*يوم|يومياً|يوميا|every\s*day|daily)/gi, ' ');
  }

  if (
    !recurrence &&
    /(?:كل\s*(?:أسبوع|اسبوع)|أسبوعياً|اسبوعيا|every\s*week|weekly)/i.test(working)
  ) {
    recurrence = { type: 'weekly', interval: 1 };
    routineRepeatType = 'interval';
    routineIntervalDays = 7;
    working = working.replace(
      /(?:كل\s*(?:أسبوع|اسبوع)|أسبوعياً|اسبوعيا|every\s*week|weekly)/gi,
      ' '
    );
  }

  if (!recurrence && /(?:كل\s*شهر|شهرياً|شهريا|every\s*month|monthly)/i.test(working)) {
    recurrence = { type: 'monthly', interval: 1 };
    working = working.replace(/(?:كل\s*شهر|شهرياً|شهريا|every\s*month|monthly)/gi, ' ');
  }

  if (!recurrence) {
    for (const entry of WEEKDAY_MAP) {
      for (const pat of entry.patterns) {
        const re = new RegExp(`(?:^|\\s)(?:كل|every)\\s+${pat}(?=\\s|$)`, 'i');
        if (re.test(working)) {
          recurrence = { type: 'weekly', interval: 1, weekdays: [entry.day] };
          routineRepeatType = 'weekdays';
          routineWeekdays = [entry.day];
          working = working.replace(re, ' ');
          if (!dueDate && !isRoutine) {
            dueDate = nextDateForWeekday(entry.day, referenceDateISO);
          }
          break;
        }
      }
      if (recurrence) break;
    }
  }

  if (!recurrence) {
    const customMatch = working.match(
      /(?:^|\s)(?:كل|every)\s+(\d+)\s+(أيام|يوم|أسابيع|اسابيع|أسبوع|اسبوع|أشهر|اشهر|شهر|days?|weeks?|months?)(?=\s|$)/i
    );
    if (customMatch) {
      const interval = Math.max(1, Number(customMatch[1]));
      const unitRaw = customMatch[2].toLowerCase();
      let customUnit: 'days' | 'weeks' | 'months' = 'days';
      if (unitRaw.includes('week') || unitRaw.includes('سبوع')) customUnit = 'weeks';
      else if (unitRaw.includes('month') || unitRaw.includes('شهر')) customUnit = 'months';
      recurrence = { type: 'custom', interval, customUnit };
      if (customUnit === 'days') {
        routineRepeatType = 'interval';
        routineIntervalDays = interval;
      } else if (customUnit === 'weeks') {
        routineRepeatType = 'interval';
        routineIntervalDays = interval * 7;
      }
      working = working.replace(customMatch[0], ' ');
    }
  }

  // 8. Time extraction (skipped if prayerAnchor was matched)
  const timeMatch = !prayerAnchor
    ? working.match(
        /(?:^|\s)(?:الساعة\s*)?(\d{1,2})(?::(\d{2}))?\s*(مساءً|مساء|صباحاً|صباحا|م|ص|pm|am)?(?=\s|$)/i
      )
    : null;
  if (timeMatch) {
    const hourRaw = Number(timeMatch[1]);
    const minRaw = timeMatch[2] ? Number(timeMatch[2]) : 0;
    const meridiem = (timeMatch[3] || '').toLowerCase();
    const hasExplicitMinutes = Boolean(timeMatch[2]);
    const hasMeridiem = Boolean(meridiem);

    if (
      (hasExplicitMinutes || hasMeridiem) &&
      hourRaw >= 0 &&
      hourRaw <= 23 &&
      minRaw >= 0 &&
      minRaw <= 59
    ) {
      let hour = hourRaw;
      if (meridiem === 'pm' || meridiem === 'م' || meridiem.startsWith('مساء')) {
        if (hour < 12) hour += 12;
        if (hour >= 17) isEvening = true;
      } else if (meridiem === 'am' || meridiem === 'ص' || meridiem.startsWith('صباح')) {
        if (hour === 12) hour = 0;
      } else if (hour >= 17) {
        isEvening = true;
      }
      dueTime = `${pad2(hour)}:${pad2(minRaw)}`;
      working = working.replace(timeMatch[0], ' ');
    }
  }

  // Standalone weekday name without "كل/every"
  if (!dueDate && !isRoutine) {
    for (const entry of WEEKDAY_MAP) {
      for (const pat of entry.patterns) {
        const re = new RegExp(`(?:^|\\s)${pat}(?=\\s|$)`, 'i');
        if (re.test(working)) {
          dueDate = nextDateForWeekday(entry.day, referenceDateISO);
          working = working.replace(re, ' ');
          break;
        }
      }
      if (dueDate) break;
    }
  }

  if ((dueTime || prayerAnchor) && !dueDate && !isRoutine) {
    dueDate = referenceDateISO;
  }

  const title = working.replace(/\s+/g, ' ').trim();

  return {
    raw: rawInput,
    title,
    dueDate,
    dueTime,
    prayerAnchor,
    isEvening,
    recurrence,
    projectName,
    labelNames,
    priority,
    estimatedMinutes,
    isRoutine,
    routineRepeatType,
    routineWeekdays,
    routineIntervalDays,
    routineDurationType,
    routineDurationDays: isRoutine ? routineDurationDays ?? 30 : null,
  };
}
