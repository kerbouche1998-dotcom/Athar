import type {
  FocusSession,
  HistoryEntry,
  Priority,
  RoutineCompletion,
  Task,
} from '../types';

export interface LevelInfo {
  level: number;
  minXP: number;
  nameAr: string;
  nameEn: string;
}

export const LEVEL_TABLE: LevelInfo[] = [
  { level: 1, minXP: 0, nameAr: 'بداية الأثر', nameEn: 'Seedling' },
  { level: 2, minXP: 100, nameAr: 'خطوة واثقة', nameEn: 'Explorer' },
  { level: 3, minXP: 250, nameAr: 'مثابر', nameEn: 'Steady' },
  { level: 4, minXP: 500, nameAr: 'منضبط', nameEn: 'Disciplined' },
  { level: 5, minXP: 850, nameAr: 'منجز', nameEn: 'Achiever' },
  { level: 6, minXP: 1300, nameAr: 'متقن', nameEn: 'Craftsman' },
  { level: 7, minXP: 1900, nameAr: 'صاحب همة', nameEn: 'Driven' },
  { level: 8, minXP: 2600, nameAr: 'رائد الإنتاجية', nameEn: 'Pioneer' },
  { level: 9, minXP: 3500, nameAr: 'صاحب أثر', nameEn: 'Impact Maker' },
  { level: 10, minXP: 5000, nameAr: 'حكيم الوقت', nameEn: 'Time Master' },
];

export function getTaskPriorityXP(priority: Priority): number {
  switch (priority) {
    case 1:
      return 40;
    case 2:
      return 30;
    case 3:
      return 20;
    default:
      return 15;
  }
}

export const ROUTINE_CHECKIN_XP = 15;
export const FOCUS_MINUTE_XP = 2;

export interface BadgeStatus {
  id: string;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  unlocked: boolean;
  progress: number;
  target: number;
}

export interface MotivationProfile {
  totalXP: number;
  level: LevelInfo;
  nextLevel: LevelInfo | null;
  xpIntoLevel: number;
  xpNeededForNext: number;
  levelProgressPct: number;
  badges: BadgeStatus[];
  unlockedCount: number;
}

export function getLevelForXP(xp: number): {
  level: LevelInfo;
  nextLevel: LevelInfo | null;
  xpIntoLevel: number;
  xpNeededForNext: number;
  levelProgressPct: number;
} {
  let current = LEVEL_TABLE[0];
  let next: LevelInfo | null = LEVEL_TABLE[1] ?? null;

  for (let i = 0; i < LEVEL_TABLE.length; i++) {
    if (xp >= LEVEL_TABLE[i].minXP) {
      current = LEVEL_TABLE[i];
      next = LEVEL_TABLE[i + 1] ?? null;
    }
  }

  if (!next) {
    return {
      level: current,
      nextLevel: null,
      xpIntoLevel: xp - current.minXP,
      xpNeededForNext: 0,
      levelProgressPct: 100,
    };
  }

  const span = Math.max(1, next.minXP - current.minXP);
  const into = Math.max(0, xp - current.minXP);
  return {
    level: current,
    nextLevel: next,
    xpIntoLevel: into,
    xpNeededForNext: Math.max(0, next.minXP - xp),
    levelProgressPct: Math.min(100, Math.round((into / span) * 100)),
  };
}

export function computeMotivationProfile(params: {
  tasks: Task[];
  history: HistoryEntry[];
  routineCompletions: RoutineCompletion[];
  focusSessions: FocusSession[];
  bestStreak: number;
}): MotivationProfile {
  const { tasks, history, routineCompletions, focusSessions, bestStreak } = params;
  const taskMap = new Map(tasks.map((t) => [t.id, t]));

  let taskXP = 0;
  for (const h of history) {
    const p: Priority = h.priority ?? taskMap.get(h.taskId)?.priority ?? 4;
    taskXP += getTaskPriorityXP(p);
  }

  const routineCount = routineCompletions.filter((c) => c.status === 'done').length;
  const routineXP = routineCount * ROUTINE_CHECKIN_XP;

  const focusOnly = focusSessions.filter((s) => s.phase === 'focus' && s.durationMinutes > 0);
  const totalFocusMinutes = focusOnly.reduce((sum, s) => sum + s.durationMinutes, 0);
  const focusXP = totalFocusMinutes * FOCUS_MINUTE_XP;

  const totalXP = taskXP + routineXP + focusXP;
  const levelData = getLevelForXP(totalXP);

  const completedTasksCount = history.length;
  const completedFocusCount = focusOnly.length;

  const badges: BadgeStatus[] = [
    {
      id: 'first_task',
      titleAr: 'أول خطوة',
      titleEn: 'First Step',
      descAr: 'أنجز مهمتك الأولى',
      descEn: 'Complete your first task',
      unlocked: completedTasksCount >= 1,
      progress: Math.min(1, completedTasksCount),
      target: 1,
    },
    {
      id: 'first_focus',
      titleAr: 'جلسة تركيز أولى',
      titleEn: 'First Focus',
      descAr: 'أكمل أول جلسة بومودورو',
      descEn: 'Complete your first focus session',
      unlocked: completedFocusCount >= 1,
      progress: Math.min(1, completedFocusCount),
      target: 1,
    },
    {
      id: 'streak_7',
      titleAr: 'التزام أسبوعي',
      titleEn: '7-Day Streak',
      descAr: 'حافظ على نشاطك ٧ أيام متتالية',
      descEn: 'Maintain a 7-day activity streak',
      unlocked: bestStreak >= 7,
      progress: Math.min(7, bestStreak),
      target: 7,
    },
    {
      id: 'tasks_25',
      titleAr: 'منجز نشيط',
      titleEn: 'Task Sprinter',
      descAr: 'أنجز ٢٥ مهمة',
      descEn: 'Complete 25 tasks',
      unlocked: completedTasksCount >= 25,
      progress: Math.min(25, completedTasksCount),
      target: 25,
    },
    {
      id: 'routine_30',
      titleAr: 'صانع العادة',
      titleEn: 'Habit Builder',
      descAr: 'سجّل ٣٠ إنجازاً في الروتين اليومي',
      descEn: 'Log 30 daily routine check-ins',
      unlocked: routineCount >= 30,
      progress: Math.min(30, routineCount),
      target: 30,
    },
    {
      id: 'focus_10h',
      titleAr: '١٠ ساعات تركيز',
      titleEn: '10 Focus Hours',
      descAr: 'اجمع ٦٠٠ دقيقة من التركيز العميق',
      descEn: 'Accumulate 600 focus minutes',
      unlocked: totalFocusMinutes >= 600,
      progress: Math.min(600, totalFocusMinutes),
      target: 600,
    },
    {
      id: 'tasks_100',
      titleAr: 'المئوية الذهبية',
      titleEn: 'Century Club',
      descAr: 'أنجز ١٠٠ مهمة',
      descEn: 'Complete 100 tasks',
      unlocked: completedTasksCount >= 100,
      progress: Math.min(100, completedTasksCount),
      target: 100,
    },
    {
      id: 'streak_30',
      titleAr: 'شهر من الأثر',
      titleEn: '30-Day Streak',
      descAr: 'استمر ٣٠ يوماً متتالياً من الإنجاز',
      descEn: 'Maintain a 30-day activity streak',
      unlocked: bestStreak >= 30,
      progress: Math.min(30, bestStreak),
      target: 30,
    },
  ];

  return {
    totalXP,
    ...levelData,
    badges,
    unlockedCount: badges.filter((b) => b.unlocked).length,
  };
}
