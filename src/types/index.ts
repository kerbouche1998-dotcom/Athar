export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark' | 'amoled' | 'auto';
export type FontSizeOption = 'sm' | 'md' | 'lg';
export type ListDensity = 'compact' | 'comfortable' | 'spacious';
export type Priority = 1 | 2 | 3 | 4;
export type TaskStatus = 'active' | 'completed' | 'someday';
export type ProjectViewMode = 'list' | 'kanban';
export type CalendarMode = 'day' | 'week' | 'month';

export type RecurrenceType =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'custom'
  | 'after_completion';

export type CustomUnit = 'days' | 'weeks' | 'months';

export interface RecurrenceRule {
  type: RecurrenceType;
  interval: number;
  weekdays?: number[]; // 0 = Sunday .. 6 = Saturday
  monthDay?: number; // 1..31
  customUnit?: CustomUnit;
}

export interface SubtaskNode {
  id: string;
  title: string;
  completed: boolean;
  children: SubtaskNode[];
}

export interface ChecklistItem {
  id: string;
  title: string;
  completed: boolean;
}

export interface Reminder {
  id: string;
  offsetMinutes: number; // 0 = at due time, 10 = 10m before, 60 = 1h before, 1440 = 1d before
  label?: string;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  dueDate: string | null; // YYYY-MM-DD
  dueTime: string | null; // HH:mm
  isEvening: boolean;
  priority: Priority;
  projectId: string | null;
  sectionId: string | null;
  labelIds: string[];
  subtasks: SubtaskNode[];
  checklist: ChecklistItem[];
  reminders: Reminder[];
  recurrence: RecurrenceRule | null;
  estimatedMinutes: number | null;
  order: number;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  icon: string;
  archived: boolean;
  order: number;
  viewMode: ProjectViewMode;
  isSample?: boolean;
  createdAt: string;
}

export interface ProjectSection {
  id: string;
  projectId: string;
  title: string;
  order: number;
  isSample?: boolean;
}

export interface Label {
  id: string;
  name: string;
  color: string;
  isSample?: boolean;
}

export interface HistoryEntry {
  id: string;
  taskId: string;
  title: string;
  projectId: string | null;
  completedAt: string;
}

export interface FeatureFlags {
  quickAddNlp: boolean;
  subtasks: boolean;
  checklist: boolean;
  recurrence: boolean;
  reminders: boolean;
  estimatedDuration: boolean;
  kanbanView: boolean;
  calendarView: boolean;
  eveningSection: boolean;
  hijriDates: boolean;
  swipeActions: boolean;
  somedayView: boolean;
  historyView: boolean;
}

export type BottomTabId =
  | 'today'
  | 'inbox'
  | 'upcoming'
  | 'calendar'
  | 'projects'
  | 'anytime'
  | 'search'
  | 'history'
  | 'settings';

export type TodaySectionId = 'overdue' | 'today' | 'evening' | 'completed';

export interface BottomTabConfig {
  id: BottomTabId;
  visible: boolean;
}

export interface TodaySectionConfig {
  id: TodaySectionId;
  visible: boolean;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  accentColor: string;
  fontSize: FontSizeOption;
  density: ListDensity;
  weekStartDay: 0 | 1 | 5 | 6; // 6 = Saturday, 0 = Sunday, 1 = Monday, 5 = Friday
  useHijri: boolean;
  onboardingCompleted: boolean;
  featureFlags: FeatureFlags;
  bottomTabs: BottomTabConfig[];
  todaySections: TodaySectionConfig[];
}

export interface ParsedQuickAdd {
  raw: string;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  isEvening: boolean;
  recurrence: RecurrenceRule | null;
  projectName: string | null;
  labelNames: string[];
  priority: Priority;
  estimatedMinutes: number | null;
}

export interface AtharExportPayload {
  version: number;
  exportedAt: string;
  app: 'athar';
  tasks: Task[];
  projects: Project[];
  sections: ProjectSection[];
  labels: Label[];
  history: HistoryEntry[];
  settings: AppSettings;
}
