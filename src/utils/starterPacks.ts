import type { Language, PrayerAnchor, Priority, RoutineRepeatType } from '../types';

export interface StarterPackRoutineSeed {
  titleAr: string;
  titleEn: string;
  notesAr: string;
  notesEn: string;
  repeatType: RoutineRepeatType;
  weekdays: number[];
  intervalDays: number;
  timeOfDay: string | null;
  prayerAnchor?: PrayerAnchor | null;
  priority: Priority;
}

export interface StarterPackTemplateSeed {
  nameAr: string;
  nameEn: string;
  titleAr: string;
  titleEn: string;
  notesAr: string;
  notesEn: string;
  estimatedMinutes: number | null;
  priority: Priority;
  prayerAnchor?: PrayerAnchor | null;
}

export interface StarterPack {
  id: 'morning' | 'evening' | 'reading' | 'exercise' | 'quran_adhkar';
  icon: string;
  color: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  routines: StarterPackRoutineSeed[];
  templates: StarterPackTemplateSeed[];
}

export const STARTER_PACKS: StarterPack[] = [
  {
    id: 'morning',
    icon: 'sunrise',
    color: '#d97706',
    titleAr: 'روتين الصباح',
    titleEn: 'Morning routine',
    descriptionAr: 'مجموعة عادات صباحية لبدء اليوم بوضوح وهدوء دون تشتيت.',
    descriptionEn: 'Morning habits to start the day calmly with clear priorities.',
    routines: [
      {
        titleAr: 'شرب كوب ماء وتجديد النشاط',
        titleEn: 'Drink water and hydrate',
        notesAr: 'قبل القهوة أو الإفطار.',
        notesEn: 'Before coffee or breakfast.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '06:45',
        priority: 3,
      },
      {
        titleAr: 'ترتيب السرير وتهوية الغرفة',
        titleEn: 'Make bed and air out the room',
        notesAr: 'إنجاز سريع في دقيقتين لبدء اليوم بنظام.',
        notesEn: 'Quick 2-minute reset to start with order.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '07:00',
        priority: 4,
      },
      {
        titleAr: 'تحديد أهم ٣ أولويات لليوم',
        titleEn: 'Pick top 3 priorities for today',
        notesAr: 'مراجعة سريعة لقائمة اليوم قبل بدء العمل.',
        notesEn: 'Quick review of today list before starting work.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '07:30',
        priority: 2,
      },
    ],
    templates: [
      {
        nameAr: 'انطلاقة صباحية مركزة',
        nameEn: 'Focused morning kickoff',
        titleAr: 'جلسة التخطيط الصباحي',
        titleEn: 'Morning planning session',
        notesAr: 'مراجعة التقويم، المهام المتأخرة، واختيار أولويات اليوم.',
        notesEn: 'Check calendar, overdue tasks, and select today top priorities.',
        estimatedMinutes: 15,
        priority: 2,
      },
    ],
  },
  {
    id: 'evening',
    icon: 'moon',
    color: '#4338ca',
    titleAr: 'روتين المساء',
    titleEn: 'Evening routine',
    descriptionAr: 'خطوات بسيطة لإغلاق اليوم وتهيئة الغد لنوم مريح.',
    descriptionEn: 'Simple wind-down habits to close the day and prepare for tomorrow.',
    routines: [
      {
        titleAr: 'ترتيب المكتب وتجهيز أغراض الغد',
        titleEn: 'Clear desk and prep for tomorrow',
        notesAr: 'تجهيز الملابس والحقيبة أو مساحة العمل.',
        notesEn: 'Tidy workspace and prepare essentials for tomorrow.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '20:30',
        priority: 3,
      },
      {
        titleAr: 'مراجعة إنجازات اليوم وتدوين الملاحظة',
        titleEn: 'Evening review and daily note',
        notesAr: 'إغلاق المهام المفتوحة وتحديد مهام الغد.',
        notesEn: 'Close open tasks and roll unfinished items to tomorrow.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '21:00',
        priority: 2,
      },
      {
        titleAr: 'إبعاد الشاشات قبل النوم',
        titleEn: 'Screen-free wind-down before sleep',
        notesAr: 'آخر ٣٠ دقيقة بدون هاتف.',
        notesEn: 'Last 30 minutes away from screens.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '22:00',
        priority: 3,
      },
    ],
    templates: [
      {
        nameAr: 'إغلاق نهاية اليوم',
        nameEn: 'End-of-day shutdown',
        titleAr: 'إغلاق صندوق الوارد وتجهيز خطة الغد',
        titleEn: 'Clear inbox and plan tomorrow',
        notesAr: 'تفريغ الملاحظات السريعة وترحيل المهام غير المنجزة.',
        notesEn: 'Process quick notes and reschedule remaining items.',
        estimatedMinutes: 15,
        priority: 3,
      },
    ],
  },
  {
    id: 'reading',
    icon: 'book',
    color: '#0f766e',
    titleAr: 'القراءة اليومية',
    titleEn: 'Daily reading',
    descriptionAr: 'بناء عادة قراءة ثابتة مع تدوين الفوائد ومراجعة الملخصات.',
    descriptionEn: 'Build a steady reading habit with notes and weekly synthesis.',
    routines: [
      {
        titleAr: 'قراءة ٢٠ دقيقة من الكتاب الحالي',
        titleEn: 'Read for 20 minutes',
        notesAr: 'جلسة قراءة هادئة بدون مقاطعة.',
        notesEn: 'Quiet, uninterrupted reading session.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '20:00',
        priority: 3,
      },
      {
        titleAr: 'تدوين فكرة أو اقتباس من القراءة',
        titleEn: 'Capture one key takeaway from reading',
        notesAr: 'سطر واحد يلخص الفائدة العملية.',
        notesEn: 'Write one practical takeaway sentence.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '20:25',
        priority: 4,
      },
    ],
    templates: [
      {
        nameAr: 'ملخص كتاب جديد',
        nameEn: 'Book summary card',
        titleAr: 'تلخيص أهم أفكار الكتاب',
        titleEn: 'Summarize key book ideas',
        notesAr: 'الأفكار الرئيسية، التطبيقات العملية، والمراجع المقترحة.',
        notesEn: 'Main ideas, practical takeaways, and next books.',
        estimatedMinutes: 30,
        priority: 3,
      },
    ],
  },
  {
    id: 'exercise',
    icon: 'dumbbell',
    color: '#059669',
    titleAr: 'الرياضة والحركة',
    titleEn: 'Exercise',
    descriptionAr: 'حفاظ يومي على الحركة وتمارين القوة والإطالة بشكل متوازن.',
    descriptionEn: 'Balanced weekly movement, stretching, and strength routines.',
    routines: [
      {
        titleAr: 'مشي نشط ٢٠–٣٠ دقيقة',
        titleEn: 'Brisk walk (20–30 min)',
        notesAr: 'في الهواء الطلق أو بعد العصر.',
        notesEn: 'Outdoors walk to refresh energy.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '17:30',
        priority: 2,
      },
      {
        titleAr: 'تمارين إطالة وتنفس',
        titleEn: 'Stretching and mobility',
        notesAr: '١٠ دقائق للظهر والكتفين.',
        notesEn: '10 minutes for back, neck, and shoulders.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '07:15',
        priority: 3,
      },
      {
        titleAr: 'تمرين قوة منزلي',
        titleEn: 'Strength workout',
        notesAr: '٣ أيام في الأسبوع.',
        notesEn: 'Three days per week.',
        repeatType: 'weekdays',
        weekdays: [0, 2, 4], // Sun, Tue, Thu
        intervalDays: 1,
        timeOfDay: '18:00',
        priority: 2,
      },
    ],
    templates: [
      {
        nameAr: 'حصة تمرين كاملة',
        nameEn: 'Full workout session',
        titleAr: 'حصة تمرين رياضي',
        titleEn: 'Complete workout session',
        notesAr: 'إحماء ٥ د + تمرين أساسي ٢٥ د + إطالة ٥ د.',
        notesEn: '5m warm-up + 25m workout + 5m cooldown.',
        estimatedMinutes: 35,
        priority: 2,
      },
    ],
  },
  {
    id: 'quran_adhkar',
    icon: 'sparkles',
    color: '#047857',
    titleAr: 'القرآن والأذكار اليومية',
    titleEn: 'Quran and daily adhkar',
    descriptionAr: 'عناوين ومواعيد مقترحة للورد والأذكار مرتبطة بأوقات الصلاة وقابلة للتعديل.',
    descriptionEn: 'Editable schedule titles for daily Quran portion and adhkar anchored around prayers.',
    routines: [
      {
        titleAr: 'أذكار الصباح',
        titleEn: 'Morning adhkar',
        notesAr: 'مربوطة بوقت الفجر.',
        notesEn: 'Scheduled relative to Fajr.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '05:30',
        prayerAnchor: { prayer: 'fajr', relation: 'after', offsetMinutes: 15 },
        priority: 1,
      },
      {
        titleAr: 'الورد اليومي من القرآن الكريم',
        titleEn: 'Daily Quran reading portion',
        notesAr: 'قراءة الورد المحدد يومياً.',
        notesEn: 'Complete daily Quran reading portion.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '05:45',
        prayerAnchor: { prayer: 'fajr', relation: 'after', offsetMinutes: 30 },
        priority: 1,
      },
      {
        titleAr: 'أذكار المساء',
        titleEn: 'Evening adhkar',
        notesAr: 'مربوطة بوقت العصر.',
        notesEn: 'Scheduled relative to Asr.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '16:30',
        prayerAnchor: { prayer: 'asr', relation: 'after', offsetMinutes: 15 },
        priority: 1,
      },
      {
        titleAr: 'أذكار النوم',
        titleEn: 'Bedtime adhkar',
        notesAr: 'قبل النوم مساءً.',
        notesEn: 'Before going to sleep.',
        repeatType: 'daily',
        weekdays: [],
        intervalDays: 1,
        timeOfDay: '22:15',
        priority: 2,
      },
    ],
    templates: [
      {
        nameAr: 'مراجعة الحفظ الأسبوعية',
        nameEn: 'Weekly memorization review',
        titleAr: 'مراجعة الورد الأسبوعي',
        titleEn: 'Weekly Quran review',
        notesAr: 'جلسة مراجعة وتثبيت.',
        notesEn: 'Focused revision session.',
        estimatedMinutes: 30,
        priority: 2,
        prayerAnchor: { prayer: 'maghrib', relation: 'after', offsetMinutes: 15 },
      },
    ],
  },
];

export function getStarterPackById(id: StarterPack['id']): StarterPack | undefined {
  return STARTER_PACKS.find((p) => p.id === id);
}

export function getStarterPackTitle(pack: StarterPack, lang: Language): string {
  return lang === 'ar' ? pack.titleAr : pack.titleEn;
}
