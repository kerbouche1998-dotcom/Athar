import type { ParsedQuickAdd, Priority, RecurrenceRule } from '../types';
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
  let isEvening = false;
  let recurrence: RecurrenceRule | null = null;
  let estimatedMinutes: number | null = null;

  // 1. Priority: !1..4 or p1..p4
  working = working.replace(/(?:^|\s)(?:!([1-4])|p([1-4]))(?=\s|$)/gi, (_, a, b) => {
    const val = Number(a || b);
    if (val >= 1 && val <= 4) priority = val as Priority;
    return ' ';
  });

  // 2. Project: #word (supports Arabic & English & dashes/underscores)
  working = working.replace(/(?:^|\s)#([^\s#@!~]+)/g, (_, name) => {
    if (!projectName) projectName = name;
    return ' ';
  });

  // 3. Labels: @word
  working = working.replace(/(?:^|\s)@([^\s#@!~]+)/g, (_, name) => {
    if (!labelNames.includes(name)) labelNames.push(name);
    return ' ';
  });

  // 4. Estimated duration: ~30m, ~2h, 30د, 30 دقيقة, 2 ساعة
  working = working.replace(/(?:^|\s)~?(\d+)\s*(m|min|mins|h|hr|hrs|د|دقيقة|دقائق)(?=\s|$)/gi, (full, numStr, unit) => {
    if (!full.trim().startsWith('~') && !['د', 'دقيقة', 'دقائق', 'm', 'min', 'mins', 'h', 'hr', 'hrs'].includes(unit.toLowerCase())) {
      return full;
    }
    const n = Number(numStr);
    if (n > 0) {
      const lower = unit.toLowerCase();
      estimatedMinutes = lower.startsWith('h') ? n * 60 : n;
      return ' ';
    }
    return full;
  });

  // 5. Explicit Date extraction (runs before recurrence weekday fallback so "غدا ... كل أحد" uses غدا as start date and strips "غدا")
  // Explicit ISO date YYYY-MM-DD
  const isoMatch = working.match(/(?:^|\s)(\d{4}-\d{2}-\d{2})(?=\s|$)/);
  if (isoMatch) {
    dueDate = isoMatch[1];
    working = working.replace(isoMatch[0], ' ');
  }

  // "بعد غد" / "day after tomorrow"
  if (!dueDate && /(?:^|\s)(?:بعد\s*غد|بعد\s*بكرة|day\s*after\s*tomorrow)(?=\s|$)/i.test(working)) {
    dueDate = addDaysISO(referenceDateISO, 2);
    working = working.replace(/(?:^|\s)(?:بعد\s*غد|بعد\s*بكرة|day\s*after\s*tomorrow)(?=\s|$)/gi, ' ');
  }

  // "غدا" / "غداً" / "بكرة" / "tomorrow"
  if (!dueDate && /(?:^|\s)(?:غداً|غدا|بكرة|بكره|tomorrow|tmr)(?=\s|$)/i.test(working)) {
    dueDate = addDaysISO(referenceDateISO, 1);
    working = working.replace(/(?:^|\s)(?:غداً|غدا|بكرة|بكره|tomorrow|tmr)(?=\s|$)/gi, ' ');
  }

  // "اليوم" / "today"
  if (!dueDate && /(?:^|\s)(?:اليوم|today)(?=\s|$)/i.test(working)) {
    dueDate = referenceDateISO;
    working = working.replace(/(?:^|\s)(?:اليوم|today)(?=\s|$)/gi, ' ');
  }

  // "هذا المساء" / "evening" / "tonight"
  if (/(?:^|\s)(?:هذا\s*المساء|مساءً|tonight|evening)(?=\s|$)/i.test(working)) {
    isEvening = true;
    if (!dueDate) dueDate = referenceDateISO;
    working = working.replace(/(?:^|\s)(?:هذا\s*المساء|مساءً|tonight|evening)(?=\s|$)/gi, ' ');
  }

  // 6. Recurrence phrases (Arabic & English)
  // "بعد الإنجاز" / "after completion"
  if (/(?:بعد\s*الإنجاز|بعد\s*الانجاز|after\s*completion)/i.test(working)) {
    recurrence = { type: 'after_completion', interval: 1, customUnit: 'days' };
    working = working.replace(/(?:بعد\s*الإنجاز|بعد\s*الانجاز|after\s*completion)/gi, ' ');
  }

  // "كل يوم" / "يوميا" / "daily" / "every day"
  if (!recurrence && /(?:كل\s*يوم|يومياً|يوميا|every\s*day|daily)/i.test(working)) {
    recurrence = { type: 'daily', interval: 1 };
    working = working.replace(/(?:كل\s*يوم|يومياً|يوميا|every\s*day|daily)/gi, ' ');
  }

  // "كل أسبوع" / "أسبوعيا" / "weekly" / "every week"
  if (!recurrence && /(?:كل\s*(?:أسبوع|اسبوع)|أسبوعياً|اسبوعيا|every\s*week|weekly)/i.test(working)) {
    recurrence = { type: 'weekly', interval: 1 };
    working = working.replace(/(?:كل\s*(?:أسبوع|اسبوع)|أسبوعياً|اسبوعيا|every\s*week|weekly)/gi, ' ');
  }

  // "كل شهر" / "شهريا" / "monthly" / "every month"
  if (!recurrence && /(?:كل\s*شهر|شهرياً|شهريا|every\s*month|monthly)/i.test(working)) {
    recurrence = { type: 'monthly', interval: 1 };
    working = working.replace(/(?:كل\s*شهر|شهرياً|شهريا|every\s*month|monthly)/gi, ' ');
  }

  // "كل <weekday>" / "every <weekday>"
  if (!recurrence) {
    for (const entry of WEEKDAY_MAP) {
      for (const pat of entry.patterns) {
        const re = new RegExp(`(?:^|\\s)(?:كل|every)\\s+${pat}(?=\\s|$)`, 'i');
        if (re.test(working)) {
          recurrence = { type: 'weekly', interval: 1, weekdays: [entry.day] };
          working = working.replace(re, ' ');
          if (!dueDate) {
            dueDate = nextDateForWeekday(entry.day, referenceDateISO);
          }
          break;
        }
      }
      if (recurrence) break;
    }
  }

  // "كل N أيام/أسابيع/أشهر" or "every N days/weeks/months"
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
      working = working.replace(customMatch[0], ' ');
    }
  }

  // 7. Time extraction: "5 مساء", "5:30 م", "17:00", "5pm", "5:30 am", "الساعة 8 صباحا"
  const timeMatch = working.match(
    /(?:^|\s)(?:الساعة\s*)?(\d{1,2})(?::(\d{2}))?\s*(مساءً|مساء|صباحاً|صباحا|م|ص|pm|am)?(?=\s|$)/i
  );
  if (timeMatch) {
    const hourRaw = Number(timeMatch[1]);
    const minRaw = timeMatch[2] ? Number(timeMatch[2]) : 0;
    const meridiem = (timeMatch[3] || '').toLowerCase();
    const hasExplicitMinutes = Boolean(timeMatch[2]);
    const hasMeridiem = Boolean(meridiem);

    if ((hasExplicitMinutes || hasMeridiem) && hourRaw >= 0 && hourRaw <= 23 && minRaw >= 0 && minRaw <= 59) {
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
  if (!dueDate) {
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

  // If time was provided without any date, default to today
  if (dueTime && !dueDate) {
    dueDate = referenceDateISO;
  }

  const title = working.replace(/\s+/g, ' ').trim();

  return {
    raw: rawInput,
    title,
    dueDate,
    dueTime,
    isEvening,
    recurrence,
    projectName,
    labelNames,
    priority,
    estimatedMinutes,
  };
}
