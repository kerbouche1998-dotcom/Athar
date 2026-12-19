import { create } from 'zustand';
import { syncStatusBarWithTheme } from '../services/statusBarService';
import type {
  AccessibilitySettings,
  AppLockSettings,
  AppSettings,
  BackupSafetySettings,
  BottomTabConfig,
  BottomTabId,
  DayStartTime,
  FeatureFlags,
  FontSizeOption,
  Language,
  ListDensity,
  NewTaskDefaults,
  PlanningSettings,
  PomodoroSettings,
  PrayerSettings,
  Priority,
  PriorityStyle,
  PriorityStylesConfig,
  SwipeActionsConfig,
  ThemeMode,
  TodaySectionConfig,
  TodaySectionId,
  TodayWidgetSize,
} from '../types';

const STORAGE_KEY = 'athar_settings_v1';

export const ACCENT_PRESETS = [
  { name: 'Teal', value: '#0f766e' },
  { name: 'Indigo', value: '#4338ca' },
  { name: 'Sapphire', value: '#1d4ed8' },
  { name: 'Amber', value: '#b45309' },
  { name: 'Rose', value: '#be123c' },
  { name: 'Emerald', value: '#047857' },
  { name: 'Slate', value: '#334155' },
];

export const DEFAULT_BOTTOM_TABS: BottomTabConfig[] = [
  { id: 'today', visible: true },
  { id: 'inbox', visible: true },
  { id: 'upcoming', visible: true },
  { id: 'calendar', visible: true },
  { id: 'projects', visible: true },
  { id: 'filters', visible: false },
  { id: 'templates', visible: false },
  { id: 'packs', visible: false },
  { id: 'countdowns', visible: false },
  { id: 'planner', visible: false },
  { id: 'matrix', visible: false },
  { id: 'stats', visible: false },
  { id: 'journal', visible: false },
  { id: 'anytime', visible: false },
  { id: 'search', visible: false },
  { id: 'history', visible: false },
  { id: 'trash', visible: false },
  { id: 'guide', visible: false },
  { id: 'settings', visible: false },
];

export const DEFAULT_TODAY_SECTIONS: TodaySectionConfig[] = [
  { id: 'prayerTimes', visible: true, size: 'compact' },
  { id: 'topPriorities', visible: true, size: 'normal' },
  { id: 'dailyGoal', visible: true, size: 'normal' },
  { id: 'routines', visible: true, size: 'normal' },
  { id: 'overdue', visible: true, size: 'normal' },
  { id: 'today', visible: true, size: 'normal' },
  { id: 'evening', visible: true, size: 'normal' },
  { id: 'countdowns', visible: true, size: 'compact' },
  { id: 'completed', visible: true, size: 'normal' },
  { id: 'focusQuickStart', visible: false, size: 'compact' },
  { id: 'dailyNote', visible: false, size: 'compact' },
  { id: 'next3Days', visible: false, size: 'normal' },
  { id: 'personalMotto', visible: false, size: 'compact' },
];

export const DEFAULT_POMODORO: PomodoroSettings = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsBeforeLongBreak: 4,
};

export const DEFAULT_PLANNING: PlanningSettings = {
  availableHoursPerDay: 8,
  dayStartHour: 6,
  dayEndHour: 22,
  morningReminderTime: '08:00',
  eveningReminderTime: '20:00',
  morningReminderEnabled: true,
  eveningReminderEnabled: true,
};

export const DEFAULT_SWIPE_ACTIONS: SwipeActionsConfig = {
  right: 'complete',
  left: 'postpone',
};

export const DEFAULT_NEW_TASK_DEFAULTS: NewTaskDefaults = {
  projectId: null,
  priority: 4,
  reminderOffsetMinutes: null,
  estimatedMinutes: null,
};

export const DEFAULT_PRIORITY_STYLES: PriorityStylesConfig = {
  1: { customLabel: '', color: '#dc2626' },
  2: { customLabel: '', color: '#ea580c' },
  3: { customLabel: '', color: '#2563eb' },
  4: { customLabel: '', color: '#94a3b8' },
};

export const DEFAULT_PRAYER_SETTINGS: PrayerSettings = {
  location: null, // Must be chosen by the user on first use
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
  notificationsEnabled: false,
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

export const DEFAULT_BACKUP_SAFETY: BackupSafetySettings = {
  reminderEnabled: true,
  reminderWeekday: 5, // Friday
  warnAfterDays: 7,
  lastBackupAt: null,
  dismissedBannerDateISO: null,
};

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  quickAddNlp: true,
  dailyRoutines: true,
  focusMode: true,
  statsView: true,
  motivation: true,
  morningPlanning: true,
  eveningReview: true,
  timeBlocking: true,
  eisenhowerMatrix: true,
  weekPlanner: true,
  subtasks: true,
  checklist: true,
  recurrence: true,
  reminders: true,
  estimatedDuration: true,
  kanbanView: true,
  calendarView: true,
  eveningSection: true,
  hijriDates: true,
  swipeActions: true,
  somedayView: true,
  historyView: true,
  customFields: true,
  templates: true,
  savedFilters: true,
  customTodayLayout: true,
  customBoardColumns: true,
  customGesturesAndDefaults: true,
  prayerTimes: true,
  voiceInput: true,
  starterPacks: true,
  countdowns: true,
  backupSafety: true,
};

export const DEFAULT_APP_LOCK: AppLockSettings = {
  enabled: false,
  pinHash: null,
  pinSalt: null,
  iterations: 100_000,
  lockDelayMinutes: 0,
};

export const DEFAULT_ACCESSIBILITY: AccessibilitySettings = {
  fontScale: 100,
  highContrast: false,
  reduceMotion: false,
  largerTouchTargets: false,
};

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'light',
  accentColor: '#0f766e',
  fontSize: 'md',
  density: 'comfortable',
  weekStartDay: 6, // Saturday by default
  dayStartsAt: '00:00',
  useHijri: true,
  onboardingCompleted: false,
  hapticsEnabled: true,
  appLock: DEFAULT_APP_LOCK,
  pomodoro: DEFAULT_POMODORO,
  dailyGoal: 5,
  planning: DEFAULT_PLANNING,
  featureFlags: DEFAULT_FEATURE_FLAGS,
  bottomTabs: DEFAULT_BOTTOM_TABS,
  todaySections: DEFAULT_TODAY_SECTIONS,
  personalMottoText: '',
  swipeActions: DEFAULT_SWIPE_ACTIONS,
  newTaskDefaults: DEFAULT_NEW_TASK_DEFAULTS,
  priorityStyles: DEFAULT_PRIORITY_STYLES,
  prayer: DEFAULT_PRAYER_SETTINGS,
  backupSafety: DEFAULT_BACKUP_SAFETY,
  trashRetentionDays: 30,
  accessibility: DEFAULT_ACCESSIBILITY,
  dismissedTips: [],
};

function mergeTodaySections(incoming?: TodaySectionConfig[]): TodaySectionConfig[] {
  if (!incoming?.length) return DEFAULT_TODAY_SECTIONS.map((s) => ({ ...s }));
  const result: TodaySectionConfig[] = incoming.map((s) => ({
    id: s.id,
    visible: Boolean(s.visible),
    size: (s.size === 'compact' ? 'compact' : 'normal') as TodayWidgetSize,
  }));
  const existingIds = new Set(result.map((s) => s.id));
  for (const def of DEFAULT_TODAY_SECTIONS) {
    if (!existingIds.has(def.id)) {
      if (def.id === 'prayerTimes' || def.id === 'topPriorities' || def.id === 'dailyGoal') {
        result.unshift({ ...def });
      } else {
        result.push({ ...def });
      }
    }
  }
  return result;
}

function mergeBottomTabs(incoming?: BottomTabConfig[]): BottomTabConfig[] {
  if (!incoming?.length) return DEFAULT_BOTTOM_TABS.map((t) => ({ ...t }));
  const result = [...incoming];
  const ensureTab = (id: BottomTabId, afterId: BottomTabId) => {
    if (result.some((t) => t.id === id)) return;
    const idx = result.findIndex((t) => t.id === afterId);
    if (idx >= 0) {
      result.splice(idx + 1, 0, { id, visible: false });
    } else {
      result.push({ id, visible: false });
    }
  };
  ensureTab('filters', 'projects');
  ensureTab('templates', 'filters');
  ensureTab('packs', 'templates');
  ensureTab('countdowns', 'packs');
  ensureTab('stats', 'countdowns');
  ensureTab('planner', 'projects');
  ensureTab('matrix', 'planner');
  ensureTab('journal', 'stats');
  ensureTab('trash', 'history');
  ensureTab('guide', 'trash');
  return result;
}

function mergePrayerSettings(incoming?: Partial<PrayerSettings>): PrayerSettings {
  return {
    ...DEFAULT_PRAYER_SETTINGS,
    ...(incoming ?? {}),
    location: incoming?.location ?? null,
    adjustments: {
      ...DEFAULT_PRAYER_SETTINGS.adjustments,
      ...(incoming?.adjustments ?? {}),
    },
    enabledPrayerNotifications: {
      ...DEFAULT_PRAYER_SETTINGS.enabledPrayerNotifications,
      ...(incoming?.enabledPrayerNotifications ?? {}),
    },
  };
}

function mergeBackupSafety(incoming?: Partial<BackupSafetySettings>): BackupSafetySettings {
  return {
    ...DEFAULT_BACKUP_SAFETY,
    ...(incoming ?? {}),
  };
}

function mergePriorityStyles(
  incoming?: Partial<PriorityStylesConfig>
): PriorityStylesConfig {
  return {
    1: { ...DEFAULT_PRIORITY_STYLES[1], ...(incoming?.[1] ?? {}) },
    2: { ...DEFAULT_PRIORITY_STYLES[2], ...(incoming?.[2] ?? {}) },
    3: { ...DEFAULT_PRIORITY_STYLES[3], ...(incoming?.[3] ?? {}) },
    4: { ...DEFAULT_PRIORITY_STYLES[4], ...(incoming?.[4] ?? {}) },
  };
}

function mergeAppLock(incoming?: Partial<AppLockSettings>): AppLockSettings {
  const allowedDelays = [0, 1, 5, 15];
  const delay = incoming?.lockDelayMinutes;
  return {
    ...DEFAULT_APP_LOCK,
    ...(incoming ?? {}),
    enabled: Boolean(incoming?.enabled && incoming?.pinHash && incoming?.pinSalt),
    pinHash: typeof incoming?.pinHash === 'string' ? incoming.pinHash : null,
    pinSalt: typeof incoming?.pinSalt === 'string' ? incoming.pinSalt : null,
    iterations:
      typeof incoming?.iterations === 'number' && incoming.iterations >= 10_000
        ? incoming.iterations
        : 100_000,
    lockDelayMinutes:
      typeof delay === 'number' && allowedDelays.includes(delay)
        ? (delay as AppLockSettings['lockDelayMinutes'])
        : 0,
  };
}

function loadInitialSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      hapticsEnabled: parsed.hapticsEnabled !== false,
      appLock: mergeAppLock(parsed.appLock),
      pomodoro: { ...DEFAULT_POMODORO, ...(parsed.pomodoro ?? {}) },
      dailyGoal: typeof parsed.dailyGoal === 'number' && parsed.dailyGoal > 0 ? parsed.dailyGoal : 5,
      planning: { ...DEFAULT_PLANNING, ...(parsed.planning ?? {}) },
      featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...(parsed.featureFlags ?? {}) },
      bottomTabs: mergeBottomTabs(parsed.bottomTabs),
      todaySections: mergeTodaySections(parsed.todaySections),
      personalMottoText: parsed.personalMottoText ?? '',
      swipeActions: { ...DEFAULT_SWIPE_ACTIONS, ...(parsed.swipeActions ?? {}) },
      newTaskDefaults: { ...DEFAULT_NEW_TASK_DEFAULTS, ...(parsed.newTaskDefaults ?? {}) },
      priorityStyles: mergePriorityStyles(parsed.priorityStyles),
      prayer: mergePrayerSettings(parsed.prayer),
      backupSafety: mergeBackupSafety(parsed.backupSafety),
      trashRetentionDays:
        typeof parsed.trashRetentionDays === 'number' && parsed.trashRetentionDays >= 1
          ? Math.min(365, Math.round(parsed.trashRetentionDays))
          : 30,
      accessibility: {
        ...DEFAULT_ACCESSIBILITY,
        ...(parsed.accessibility ?? {}),
        fontScale:
          typeof parsed.accessibility?.fontScale === 'number'
            ? Math.max(80, Math.min(150, Math.round(parsed.accessibility.fontScale)))
            : 100,
      },
      dismissedTips: Array.isArray(parsed.dismissedTips) ? parsed.dismissedTips : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(15, 118, 110, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function applySettingsToDom(settings: AppSettings): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.lang = settings.language;
  root.dir = settings.language === 'ar' ? 'rtl' : 'ltr';

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;

  const isDark =
    settings.theme === 'dark' ||
    settings.theme === 'amoled' ||
    (settings.theme === 'auto' && prefersDark);

  root.classList.toggle('dark', isDark);
  root.classList.toggle('amoled', settings.theme === 'amoled');

  const a11y = settings.accessibility ?? DEFAULT_ACCESSIBILITY;
  root.classList.toggle('high-contrast', Boolean(a11y.highContrast));
  root.classList.toggle('reduce-motion', Boolean(a11y.reduceMotion));
  root.classList.toggle('large-touch', Boolean(a11y.largerTouchTargets));

  root.style.setProperty('--accent', settings.accentColor);
  root.style.setProperty('--accent-soft', hexToRgba(settings.accentColor, 0.13));

  const basePx = settings.fontSize === 'sm' ? 14 : settings.fontSize === 'lg' ? 17 : 15.5;
  const scale = Math.max(80, Math.min(150, a11y.fontScale || 100)) / 100;
  root.style.fontSize = `${(basePx * scale).toFixed(2)}px`;

  const statusBg =
    settings.theme === 'amoled' ? '#000000' : isDark ? '#131b26' : '#ffffff';
  void syncStatusBarWithTheme(isDark, statusBg);
}

interface SettingsStoreState extends AppSettings {
  setLanguage: (lang: Language) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccentColor: (color: string) => void;
  setFontSize: (size: FontSizeOption) => void;
  setDensity: (density: ListDensity) => void;
  setWeekStartDay: (day: 0 | 1 | 5 | 6) => void;
  setDayStartsAt: (time: DayStartTime) => void;
  setUseHijri: (useHijri: boolean) => void;
  setOnboardingCompleted: (completed: boolean) => void;
  setHapticsEnabled: (enabled: boolean) => void;
  setAppLockSettings: (patch: Partial<AppLockSettings>) => void;
  setPomodoroSettings: (patch: Partial<PomodoroSettings>) => void;
  setDailyGoal: (goal: number) => void;
  setPlanningSettings: (patch: Partial<PlanningSettings>) => void;
  toggleFeatureFlag: (flag: keyof FeatureFlags) => void;
  setTabVisibility: (id: BottomTabId, visible: boolean) => void;
  moveTab: (id: BottomTabId, direction: -1 | 1) => void;
  setTodaySectionVisibility: (id: TodaySectionId, visible: boolean) => void;
  setTodaySectionSize: (id: TodaySectionId, size: TodayWidgetSize) => void;
  moveTodaySection: (id: TodaySectionId, direction: -1 | 1) => void;
  ensureTodayFilterWidget: (filterId: string, show: boolean) => void;
  removeTodayFilterWidget: (filterId: string) => void;
  resetTodayLayout: () => void;
  setPersonalMottoText: (text: string) => void;
  setSwipeActions: (patch: Partial<SwipeActionsConfig>) => void;
  setNewTaskDefaults: (patch: Partial<NewTaskDefaults>) => void;
  setPriorityStyle: (priority: Priority, patch: Partial<PriorityStyle>) => void;
  resetPriorityStyles: () => void;
  setPrayerSettings: (patch: Partial<PrayerSettings>) => void;
  setBackupSafety: (patch: Partial<BackupSafetySettings>) => void;
  markBackupCompleted: () => void;
  setTrashRetentionDays: (days: number) => void;
  setAccessibilitySettings: (patch: Partial<AccessibilitySettings>) => void;
  dismissTip: (tipId: string) => void;
  resetDismissedTips: () => void;
  replaceSettings: (next: Omit<AppSettings, 'appLock'> & { appLock?: AppLockSettings }) => void;
  resetSettings: () => void;
}

function persistSettings(state: AppSettings): void {
  if (typeof window === 'undefined') return;
  const clean: AppSettings = {
    language: state.language,
    theme: state.theme,
    accentColor: state.accentColor,
    fontSize: state.fontSize,
    density: state.density,
    weekStartDay: state.weekStartDay,
    dayStartsAt: state.dayStartsAt ?? '00:00',
    useHijri: state.useHijri,
    onboardingCompleted: state.onboardingCompleted,
    hapticsEnabled: state.hapticsEnabled !== false,
    appLock: state.appLock ?? DEFAULT_APP_LOCK,
    pomodoro: state.pomodoro ?? DEFAULT_POMODORO,
    dailyGoal: state.dailyGoal ?? 5,
    planning: state.planning ?? DEFAULT_PLANNING,
    featureFlags: state.featureFlags,
    bottomTabs: state.bottomTabs,
    todaySections: state.todaySections,
    personalMottoText: state.personalMottoText ?? '',
    swipeActions: state.swipeActions ?? DEFAULT_SWIPE_ACTIONS,
    newTaskDefaults: state.newTaskDefaults ?? DEFAULT_NEW_TASK_DEFAULTS,
    priorityStyles: state.priorityStyles ?? DEFAULT_PRIORITY_STYLES,
    prayer: state.prayer ?? DEFAULT_PRAYER_SETTINGS,
    backupSafety: state.backupSafety ?? DEFAULT_BACKUP_SAFETY,
    trashRetentionDays: state.trashRetentionDays ?? 30,
    accessibility: state.accessibility ?? DEFAULT_ACCESSIBILITY,
    dismissedTips: state.dismissedTips ?? [],
  };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  applySettingsToDom(clean);
}

const initial = loadInitialSettings();

export const useSettingsStore = create<SettingsStoreState>((set, get) => ({
  ...initial,

  setLanguage: (language) => {
    set({ language });
    persistSettings({ ...get(), language });
  },

  setTheme: (theme) => {
    set({ theme });
    persistSettings({ ...get(), theme });
  },

  setAccentColor: (accentColor) => {
    set({ accentColor });
    persistSettings({ ...get(), accentColor });
  },

  setFontSize: (fontSize) => {
    set({ fontSize });
    persistSettings({ ...get(), fontSize });
  },

  setDensity: (density) => {
    set({ density });
    persistSettings({ ...get(), density });
  },

  setWeekStartDay: (weekStartDay) => {
    set({ weekStartDay });
    persistSettings({ ...get(), weekStartDay });
  },

  setDayStartsAt: (dayStartsAt) => {
    set({ dayStartsAt });
    persistSettings({ ...get(), dayStartsAt });
  },

  setUseHijri: (useHijri) => {
    set({ useHijri });
    persistSettings({ ...get(), useHijri });
  },

  setOnboardingCompleted: (onboardingCompleted) => {
    set({ onboardingCompleted });
    persistSettings({ ...get(), onboardingCompleted });
  },

  setHapticsEnabled: (hapticsEnabled) => {
    set({ hapticsEnabled });
    persistSettings({ ...get(), hapticsEnabled });
  },

  setAppLockSettings: (patch) => {
    const appLock = mergeAppLock({ ...get().appLock, ...patch });
    set({ appLock });
    persistSettings({ ...get(), appLock });
  },

  setPomodoroSettings: (patch) => {
    const pomodoro = { ...get().pomodoro, ...patch };
    set({ pomodoro });
    persistSettings({ ...get(), pomodoro });
  },

  setDailyGoal: (goal) => {
    const dailyGoal = Math.max(1, Math.min(50, Math.round(goal)));
    set({ dailyGoal });
    persistSettings({ ...get(), dailyGoal });
  },

  setPlanningSettings: (patch) => {
    const prev = get().planning;
    const nextStart =
      patch.dayStartHour !== undefined
        ? Math.max(0, Math.min(12, Math.round(patch.dayStartHour)))
        : prev.dayStartHour;
    const nextEnd =
      patch.dayEndHour !== undefined
        ? Math.max(Math.max(13, nextStart + 1), Math.min(24, Math.round(patch.dayEndHour)))
        : prev.dayEndHour;
    const availableHoursPerDay =
      patch.availableHoursPerDay !== undefined
        ? Math.max(1, Math.min(16, Number(patch.availableHoursPerDay) || 8))
        : prev.availableHoursPerDay;
    const planning: PlanningSettings = {
      ...prev,
      ...patch,
      dayStartHour: nextStart,
      dayEndHour: nextEnd,
      availableHoursPerDay,
    };
    set({ planning });
    persistSettings({ ...get(), planning });
  },

  toggleFeatureFlag: (flag) => {
    const featureFlags = {
      ...get().featureFlags,
      [flag]: !get().featureFlags[flag],
    };
    set({ featureFlags });
    persistSettings({ ...get(), featureFlags });
  },

  setTabVisibility: (id, visible) => {
    const bottomTabs = get().bottomTabs.map((t) => (t.id === id ? { ...t, visible } : t));
    set({ bottomTabs });
    persistSettings({ ...get(), bottomTabs });
  },

  moveTab: (id, direction) => {
    const list = [...get().bottomTabs];
    const idx = list.findIndex((t) => t.id === id);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
    const [item] = list.splice(idx, 1);
    list.splice(nextIdx, 0, item);
    set({ bottomTabs: list });
    persistSettings({ ...get(), bottomTabs: list });
  },

  setTodaySectionVisibility: (id, visible) => {
    const exists = get().todaySections.some((s) => s.id === id);
    const todaySections = exists
      ? get().todaySections.map((s) => (s.id === id ? { ...s, visible } : s))
      : [...get().todaySections, { id, visible, size: 'normal' as const }];
    set({ todaySections });
    persistSettings({ ...get(), todaySections });
  },

  setTodaySectionSize: (id, size) => {
    const todaySections = get().todaySections.map((s) =>
      s.id === id ? { ...s, size } : s
    );
    set({ todaySections });
    persistSettings({ ...get(), todaySections });
  },

  moveTodaySection: (id, direction) => {
    const list = [...get().todaySections];
    const idx = list.findIndex((s) => s.id === id);
    const nextIdx = idx + direction;
    if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return;
    const [item] = list.splice(idx, 1);
    list.splice(nextIdx, 0, item);
    set({ todaySections: list });
    persistSettings({ ...get(), todaySections: list });
  },

  ensureTodayFilterWidget: (filterId, show) => {
    const widgetId: TodaySectionId = `filter:${filterId}`;
    const list = [...get().todaySections];
    const idx = list.findIndex((s) => s.id === widgetId);
    if (idx >= 0) {
      list[idx] = { ...list[idx], visible: show };
    } else if (show) {
      list.push({ id: widgetId, visible: true, size: 'normal' });
    }
    set({ todaySections: list });
    persistSettings({ ...get(), todaySections: list });
  },

  removeTodayFilterWidget: (filterId) => {
    const widgetId: TodaySectionId = `filter:${filterId}`;
    const todaySections = get().todaySections.filter((s) => s.id !== widgetId);
    set({ todaySections });
    persistSettings({ ...get(), todaySections });
  },

  resetTodayLayout: () => {
    const todaySections = DEFAULT_TODAY_SECTIONS.map((s) => ({ ...s }));
    set({ todaySections });
    persistSettings({ ...get(), todaySections });
  },

  setPersonalMottoText: (personalMottoText) => {
    set({ personalMottoText });
    persistSettings({ ...get(), personalMottoText });
  },

  setSwipeActions: (patch) => {
    const swipeActions = { ...get().swipeActions, ...patch };
    set({ swipeActions });
    persistSettings({ ...get(), swipeActions });
  },

  setNewTaskDefaults: (patch) => {
    const newTaskDefaults = { ...get().newTaskDefaults, ...patch };
    set({ newTaskDefaults });
    persistSettings({ ...get(), newTaskDefaults });
  },

  setPriorityStyle: (priority, patch) => {
    const priorityStyles: PriorityStylesConfig = {
      ...get().priorityStyles,
      [priority]: {
        ...get().priorityStyles[priority],
        ...patch,
      },
    };
    set({ priorityStyles });
    persistSettings({ ...get(), priorityStyles });
  },

  resetPriorityStyles: () => {
    const priorityStyles = mergePriorityStyles(DEFAULT_PRIORITY_STYLES);
    set({ priorityStyles });
    persistSettings({ ...get(), priorityStyles });
  },

  setPrayerSettings: (patch) => {
    const prev = get().prayer;
    const prayer: PrayerSettings = {
      ...prev,
      ...patch,
      adjustments: {
        ...prev.adjustments,
        ...(patch.adjustments ?? {}),
      },
      enabledPrayerNotifications: {
        ...prev.enabledPrayerNotifications,
        ...(patch.enabledPrayerNotifications ?? {}),
      },
    };
    set({ prayer });
    persistSettings({ ...get(), prayer });
  },

  setBackupSafety: (patch) => {
    const backupSafety: BackupSafetySettings = {
      ...get().backupSafety,
      ...patch,
    };
    set({ backupSafety });
    persistSettings({ ...get(), backupSafety });
  },

  markBackupCompleted: () => {
    const backupSafety: BackupSafetySettings = {
      ...get().backupSafety,
      lastBackupAt: new Date().toISOString(),
    };
    set({ backupSafety });
    persistSettings({ ...get(), backupSafety });
  },

  setTrashRetentionDays: (days) => {
    const trashRetentionDays = Math.max(1, Math.min(365, Math.round(days) || 30));
    set({ trashRetentionDays });
    persistSettings({ ...get(), trashRetentionDays });
  },

  setAccessibilitySettings: (patch) => {
    const prev = get().accessibility ?? DEFAULT_ACCESSIBILITY;
    const accessibility: AccessibilitySettings = {
      ...prev,
      ...patch,
      fontScale:
        patch.fontScale !== undefined
          ? Math.max(80, Math.min(150, Math.round(patch.fontScale)))
          : prev.fontScale,
    };
    set({ accessibility });
    persistSettings({ ...get(), accessibility });
  },

  dismissTip: (tipId) => {
    const current = get().dismissedTips ?? [];
    if (current.includes(tipId)) return;
    const dismissedTips = [...current, tipId];
    set({ dismissedTips });
    persistSettings({ ...get(), dismissedTips });
  },

  resetDismissedTips: () => {
    set({ dismissedTips: [] });
    persistSettings({ ...get(), dismissedTips: [] });
  },

  replaceSettings: (next) => {
    const merged: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...next,
      hapticsEnabled: next.hapticsEnabled !== false,
      appLock: get().appLock, // Preserve device's current lock state when importing backup JSON
      pomodoro: { ...DEFAULT_POMODORO, ...(next.pomodoro ?? {}) },
      dailyGoal: typeof next.dailyGoal === 'number' && next.dailyGoal > 0 ? next.dailyGoal : 5,
      planning: { ...DEFAULT_PLANNING, ...(next.planning ?? {}) },
      featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...(next.featureFlags ?? {}) },
      bottomTabs: mergeBottomTabs(next.bottomTabs),
      todaySections: mergeTodaySections(next.todaySections),
      personalMottoText: next.personalMottoText ?? '',
      swipeActions: { ...DEFAULT_SWIPE_ACTIONS, ...(next.swipeActions ?? {}) },
      newTaskDefaults: { ...DEFAULT_NEW_TASK_DEFAULTS, ...(next.newTaskDefaults ?? {}) },
      priorityStyles: mergePriorityStyles(next.priorityStyles),
      prayer: mergePrayerSettings(next.prayer),
      backupSafety: mergeBackupSafety(next.backupSafety),
      trashRetentionDays:
        typeof next.trashRetentionDays === 'number' && next.trashRetentionDays >= 1
          ? Math.min(365, Math.round(next.trashRetentionDays))
          : 30,
      accessibility: {
        ...DEFAULT_ACCESSIBILITY,
        ...(next.accessibility ?? {}),
        fontScale:
          typeof next.accessibility?.fontScale === 'number'
            ? Math.max(80, Math.min(150, Math.round(next.accessibility.fontScale)))
            : 100,
      },
      dismissedTips: Array.isArray(next.dismissedTips) ? next.dismissedTips : [],
    };
    set(merged);
    persistSettings(merged);
  },

  resetSettings: () => {
    const preserved: AppSettings = {
      ...DEFAULT_SETTINGS,
      onboardingCompleted: get().onboardingCompleted,
      appLock: get().appLock,
    };
    set(preserved);
    persistSettings(preserved);
  },
}));
