import { create } from 'zustand';
import type {
  AppSettings,
  BottomTabConfig,
  BottomTabId,
  FeatureFlags,
  FontSizeOption,
  Language,
  ListDensity,
  ThemeMode,
  TodaySectionConfig,
  TodaySectionId,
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
  { id: 'anytime', visible: false },
  { id: 'search', visible: false },
  { id: 'history', visible: false },
  { id: 'settings', visible: false },
];

export const DEFAULT_TODAY_SECTIONS: TodaySectionConfig[] = [
  { id: 'overdue', visible: true },
  { id: 'today', visible: true },
  { id: 'evening', visible: true },
  { id: 'completed', visible: true },
];

export const DEFAULT_FEATURE_FLAGS: FeatureFlags = {
  quickAddNlp: true,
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
};

export const DEFAULT_SETTINGS: AppSettings = {
  language: 'ar',
  theme: 'light',
  accentColor: '#0f766e',
  fontSize: 'md',
  density: 'comfortable',
  weekStartDay: 6, // Saturday by default
  useHijri: true,
  onboardingCompleted: false,
  featureFlags: DEFAULT_FEATURE_FLAGS,
  bottomTabs: DEFAULT_BOTTOM_TABS,
  todaySections: DEFAULT_TODAY_SECTIONS,
};

function loadInitialSettings(): AppSettings {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...(parsed.featureFlags ?? {}) },
      bottomTabs: parsed.bottomTabs?.length ? parsed.bottomTabs : DEFAULT_BOTTOM_TABS,
      todaySections: parsed.todaySections?.length ? parsed.todaySections : DEFAULT_TODAY_SECTIONS,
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

  root.style.setProperty('--accent', settings.accentColor);
  root.style.setProperty('--accent-soft', hexToRgba(settings.accentColor, 0.13));

  const fontPx = settings.fontSize === 'sm' ? '14px' : settings.fontSize === 'lg' ? '17px' : '15.5px';
  root.style.fontSize = fontPx;
}

interface SettingsStoreState extends AppSettings {
  setLanguage: (lang: Language) => void;
  setTheme: (theme: ThemeMode) => void;
  setAccentColor: (color: string) => void;
  setFontSize: (size: FontSizeOption) => void;
  setDensity: (density: ListDensity) => void;
  setWeekStartDay: (day: 0 | 1 | 5 | 6) => void;
  setUseHijri: (useHijri: boolean) => void;
  setOnboardingCompleted: (completed: boolean) => void;
  toggleFeatureFlag: (flag: keyof FeatureFlags) => void;
  setTabVisibility: (id: BottomTabId, visible: boolean) => void;
  moveTab: (id: BottomTabId, direction: -1 | 1) => void;
  setTodaySectionVisibility: (id: TodaySectionId, visible: boolean) => void;
  moveTodaySection: (id: TodaySectionId, direction: -1 | 1) => void;
  replaceSettings: (next: AppSettings) => void;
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
    useHijri: state.useHijri,
    onboardingCompleted: state.onboardingCompleted,
    featureFlags: state.featureFlags,
    bottomTabs: state.bottomTabs,
    todaySections: state.todaySections,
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

  setUseHijri: (useHijri) => {
    set({ useHijri });
    persistSettings({ ...get(), useHijri });
  },

  setOnboardingCompleted: (onboardingCompleted) => {
    set({ onboardingCompleted });
    persistSettings({ ...get(), onboardingCompleted });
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
    const todaySections = get().todaySections.map((s) => (s.id === id ? { ...s, visible } : s));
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

  replaceSettings: (next) => {
    const merged: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...next,
      featureFlags: { ...DEFAULT_FEATURE_FLAGS, ...(next.featureFlags ?? {}) },
      bottomTabs: next.bottomTabs?.length ? next.bottomTabs : DEFAULT_BOTTOM_TABS,
      todaySections: next.todaySections?.length ? next.todaySections : DEFAULT_TODAY_SECTIONS,
    };
    set(merged);
    persistSettings(merged);
  },

  resetSettings: () => {
    set(DEFAULT_SETTINGS);
    persistSettings(DEFAULT_SETTINGS);
  },
}));
