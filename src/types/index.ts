export type Language = 'ar' | 'en';
export type ThemeMode = 'light' | 'dark' | 'amoled' | 'auto';
export type FontSizeOption = 'sm' | 'md' | 'lg';
export type ListDensity = 'compact' | 'comfortable' | 'spacious';
export type Priority = 1 | 2 | 3 | 4;
export type TaskStatus = 'active' | 'completed' | 'someday' | 'archived';
export type EisenhowerQuadrant = 'do' | 'schedule' | 'delegate' | 'eliminate';
export type MoodEmoji = '😄' | '🙂' | '😐' | '😔' | '😫';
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
  endDate?: string | null; // optional inclusive YYYY-MM-DD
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

// --- Custom Fields ---
export type CustomFieldType =
  | 'text'
  | 'number'
  | 'single_select'
  | 'multi_select'
  | 'date'
  | 'checkbox'
  | 'url'
  | 'rating';

export interface CustomFieldOption {
  id: string;
  label: string;
  color: string;
}

export interface CustomFieldDefinition {
  id: string;
  name: string;
  type: CustomFieldType;
  projectIds: string[]; // empty = global across all projects
  options: CustomFieldOption[]; // used by single_select and multi_select
  showOnCard: boolean;
  order: number;
  isSample?: boolean;
  createdAt: string;
}

export type CustomFieldValue = string | number | boolean | string[] | null;

export type PrayerName = 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
export type PrayerAnchorRelation = 'before' | 'after';

export interface PrayerAnchor {
  prayer: PrayerName;
  relation: PrayerAnchorRelation;
  offsetMinutes: number; // >= 0
}

export type PrayerCalculationMethodId =
  | 'algeria'
  | 'mwl'
  | 'egyptian'
  | 'makkah'
  | 'karachi'
  | 'tehran'
  | 'turkey'
  | 'dubai'
  | 'kuwait'
  | 'qatar'
  | 'singapore'
  | 'north_america'
  | 'moonsighting'
  | 'custom';

export type PrayerAsrSchool = 'standard' | 'hanafi';

export interface PrayerLocation {
  name: string;
  latitude: number;
  longitude: number;
  source: 'city' | 'manual' | 'gps';
  cityCode?: string;
}

export interface PrayerSettings {
  location: PrayerLocation | null;
  method: PrayerCalculationMethodId;
  customFajrAngle: number;
  customIshaAngle: number;
  asrSchool: PrayerAsrSchool;
  adjustments: Record<PrayerName, number>;
  notificationsEnabled: boolean;
  notificationMinutesBefore: number;
  enabledPrayerNotifications: Record<PrayerName, boolean>;
}

export interface CountdownItem {
  id: string;
  title: string;
  targetDate: string; // YYYY-MM-DD
  icon: string;
  color: string;
  direction: 'countdown' | 'countup';
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BackupSafetySettings {
  reminderEnabled: boolean;
  reminderWeekday: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  warnAfterDays: number;
  lastBackupAt: string | null;
  dismissedBannerDateISO?: string | null;
}

// --- Templates ---
export interface TaskTemplate {
  id: string;
  name: string;
  title: string;
  notes: string;
  subtasks: SubtaskNode[];
  checklist: ChecklistItem[];
  labelIds: string[];
  priority: Priority;
  estimatedMinutes: number | null;
  prayerAnchor?: PrayerAnchor | null;
  projectId?: string | null;
  customFields?: Record<string, CustomFieldValue>;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectTemplateSection {
  key: string;
  title: string;
  order: number;
}

export interface ProjectTemplateTask {
  title: string;
  notes: string;
  sectionKey: string | null;
  offsetDays: number | null; // relative to project start date, e.g. 0, +3, +7
  dueTime: string | null;
  priority: Priority;
  labelIds: string[];
  estimatedMinutes: number | null;
  subtasks: SubtaskNode[];
  checklist: ChecklistItem[];
  customFields?: Record<string, CustomFieldValue>;
}

export interface ProjectTemplate {
  id: string;
  name: string;
  projectName: string;
  color: string;
  icon: string;
  viewMode: ProjectViewMode;
  boardColumns?: BoardColumn[];
  sections: ProjectTemplateSection[];
  tasks: ProjectTemplateTask[];
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Saved Filters & Smart Lists ---
export type FilterGroupOperator = 'AND' | 'OR';

export type FilterConditionField =
  | 'project'
  | 'label'
  | 'priority'
  | 'status'
  | 'dueDate'
  | 'hasReminder'
  | 'hasSubtasks'
  | 'estimatedDuration'
  | 'isRoutine'
  | 'customField';

export type FilterDueDateMode =
  | 'today'
  | 'next_7_days'
  | 'overdue'
  | 'no_date'
  | 'custom_range';

export interface FilterCondition {
  id: string;
  field: FilterConditionField;
  operator:
    | 'is'
    | 'is_not'
    | 'includes'
    | 'excludes'
    | 'lte'
    | 'gte'
    | 'contains'
    | 'equals'
    | 'gt'
    | 'lt'
    | 'is_set'
    | 'is_empty'
    | 'none';
  value?: string | number | boolean | null;
  dueDateMode?: FilterDueDateMode;
  dateFrom?: string | null;
  dateTo?: string | null;
  customFieldId?: string;
}

export interface FilterGroup {
  id: string;
  operator: FilterGroupOperator;
  conditions: FilterCondition[];
}

export type FilterSortBy =
  | 'order'
  | 'dueDate'
  | 'priority'
  | 'title'
  | 'createdAt'
  | 'customField';

export type FilterGroupBy =
  | 'none'
  | 'dueDate'
  | 'priority'
  | 'project'
  | 'label'
  | 'customField';

export interface SavedFilter {
  id: string;
  name: string;
  icon: string;
  color: string;
  rootOperator: FilterGroupOperator;
  groups: FilterGroup[];
  sortBy: FilterSortBy;
  sortFieldId?: string | null;
  sortDir: 'asc' | 'desc';
  groupBy: FilterGroupBy;
  groupFieldId?: string | null;
  pinToSidebar: boolean;
  pinToBottomNav: boolean;
  showOnToday: boolean;
  order: number;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

// --- Board Columns ---
export interface BoardColumn {
  id: string;
  title: string;
  color: string;
  order: number;
  isDone: boolean;
}

export interface Task {
  id: string;
  title: string;
  notes: string;
  status: TaskStatus;
  dueDate: string | null; // YYYY-MM-DD
  dueTime: string | null; // HH:mm
  prayerAnchor?: PrayerAnchor | null;
  isEvening: boolean;
  priority: Priority;
  projectId: string | null;
  sectionId: string | null;
  boardColumnId?: string | null;
  labelIds: string[];
  subtasks: SubtaskNode[];
  checklist: ChecklistItem[];
  reminders: Reminder[];
  recurrence: RecurrenceRule | null;
  estimatedMinutes: number | null;
  eisenhowerOverride?: EisenhowerQuadrant | null;
  pinned?: boolean;
  customFields?: Record<string, CustomFieldValue>;
  order: number;
  isSample?: boolean;
  isTestData?: boolean;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface DailyLog {
  dateISO: string; // primary key YYYY-MM-DD
  note: string;
  mood: MoodEmoji | null;
  topPriorityTaskIds: string[];
  morningPlanCompletedAt: string | null;
  eveningReviewCompletedAt: string | null;
  isSample?: boolean;
  updatedAt: string;
}

export interface PlanningSettings {
  availableHoursPerDay: number;
  dayStartHour: number;
  dayEndHour: number;
  morningReminderTime: string; // HH:mm
  eveningReminderTime: string; // HH:mm
  morningReminderEnabled: boolean;
  eveningReminderEnabled: boolean;
}

export interface Project {
  id: string;
  name: string;
  color: string;
  icon: string;
  archived: boolean;
  order: number;
  viewMode: ProjectViewMode;
  boardColumns?: BoardColumn[];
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
  priority?: Priority;
  completedAt: string;
}

export type FocusPhase = 'focus' | 'short_break' | 'long_break';

export interface FocusSession {
  id: string;
  taskId: string | null;
  taskTitle: string | null;
  projectId: string | null;
  phase: FocusPhase;
  startedAt: string; // ISO timestamp
  endedAt: string; // ISO timestamp
  durationMinutes: number;
  plannedMinutes: number;
  completed: boolean;
  isSample?: boolean;
}

export interface PomodoroSettings {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
}

export type StatsPeriod = 'today' | 'week' | 'month' | 'year';

export type RoutineRepeatType = 'daily' | 'weekdays' | 'interval';
export type RoutineDurationType = 'days' | 'until' | 'forever';
export type RoutineDayStatus = 'done' | 'missed' | 'not_yet' | 'not_scheduled';

export interface RoutineRuleSegment {
  fromDate: string;
  toDate: string | null;
  repeatType: RoutineRepeatType;
  weekdays: number[]; // 0..6
  intervalDays: number;
  anchorDate: string;
}

export interface Routine {
  id: string;
  title: string;
  notes: string;
  repeatType: RoutineRepeatType;
  weekdays: number[];
  intervalDays: number;
  startDate: string; // YYYY-MM-DD
  durationType: RoutineDurationType;
  durationDays: number | null;
  endDate: string | null; // inclusive YYYY-MM-DD or null for forever
  ruleEffectiveFrom: string;
  historySegments: RoutineRuleSegment[];
  timeOfDay: string | null; // HH:mm
  prayerAnchor?: PrayerAnchor | null;
  reminderOffsetMinutes: number | null; // null = no daily reminder, 0 = at time, etc.
  projectId: string | null;
  labelIds: string[];
  priority: Priority;
  archived: boolean;
  order: number;
  isSample?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoutineCompletion {
  id: string; // `${routineId}__${dateISO}`
  routineId: string;
  dateISO: string; // YYYY-MM-DD
  status: 'done';
  completedAt: string;
}

export interface FeatureFlags {
  quickAddNlp: boolean;
  dailyRoutines: boolean;
  focusMode: boolean;
  statsView: boolean;
  motivation: boolean;
  morningPlanning: boolean;
  eveningReview: boolean;
  timeBlocking: boolean;
  eisenhowerMatrix: boolean;
  weekPlanner: boolean;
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
  customFields: boolean;
  templates: boolean;
  savedFilters: boolean;
  customTodayLayout: boolean;
  customBoardColumns: boolean;
  customGesturesAndDefaults: boolean;
  prayerTimes: boolean;
  voiceInput: boolean;
  starterPacks: boolean;
  countdowns: boolean;
  backupSafety: boolean;
}

export type BottomTabId =
  | 'today'
  | 'inbox'
  | 'upcoming'
  | 'calendar'
  | 'projects'
  | 'filters'
  | 'templates'
  | 'packs'
  | 'countdowns'
  | 'planner'
  | 'matrix'
  | 'stats'
  | 'journal'
  | 'anytime'
  | 'search'
  | 'history'
  | 'trash'
  | 'guide'
  | 'settings';

export type TodayWidgetId =
  | 'topPriorities'
  | 'prayerTimes'
  | 'countdowns'
  | 'routines'
  | 'overdue'
  | 'today'
  | 'evening'
  | 'completed'
  | 'dailyGoal'
  | 'focusQuickStart'
  | 'dailyNote'
  | 'next3Days'
  | 'personalMotto'
  | `filter:${string}`;

export type TodaySectionId = TodayWidgetId;

export type TodayWidgetSize = 'compact' | 'normal';

export interface BottomTabConfig {
  id: BottomTabId;
  visible: boolean;
}

export interface TodaySectionConfig {
  id: TodayWidgetId;
  visible: boolean;
  size?: TodayWidgetSize;
}

export type SwipeActionType =
  | 'complete'
  | 'postpone'
  | 'schedule'
  | 'delete'
  | 'pin'
  | 'none';

export interface SwipeActionsConfig {
  left: SwipeActionType;
  right: SwipeActionType;
}

export interface NewTaskDefaults {
  projectId: string | null;
  priority: Priority;
  reminderOffsetMinutes: number | null;
  estimatedMinutes: number | null;
}

export interface PriorityStyle {
  customLabel: string;
  color: string;
}

export type PriorityStylesConfig = Record<Priority, PriorityStyle>;

export type DayStartTime = '00:00' | '01:00' | '02:00' | '03:00' | '04:00' | '05:00' | '06:00';

export type AppLockDelayMinutes = 0 | 1 | 5 | 15;

export interface AppLockSettings {
  enabled: boolean;
  pinHash: string | null;
  pinSalt: string | null;
  iterations: number;
  lockDelayMinutes: AppLockDelayMinutes;
}

export interface AccessibilitySettings {
  fontScale: number; // 80..150 (percentage)
  highContrast: boolean;
  reduceMotion: boolean;
  largerTouchTargets: boolean;
}

export interface AppSettings {
  language: Language;
  theme: ThemeMode;
  accentColor: string;
  fontSize: FontSizeOption;
  density: ListDensity;
  weekStartDay: 0 | 1 | 5 | 6; // 6 = Saturday, 0 = Sunday, 1 = Monday, 5 = Friday
  dayStartsAt: DayStartTime;
  useHijri: boolean;
  onboardingCompleted: boolean;
  hapticsEnabled: boolean;
  appLock: AppLockSettings;
  pomodoro: PomodoroSettings;
  dailyGoal: number;
  planning: PlanningSettings;
  featureFlags: FeatureFlags;
  bottomTabs: BottomTabConfig[];
  todaySections: TodaySectionConfig[];
  personalMottoText: string;
  swipeActions: SwipeActionsConfig;
  newTaskDefaults: NewTaskDefaults;
  priorityStyles: PriorityStylesConfig;
  prayer: PrayerSettings;
  backupSafety: BackupSafetySettings;
  trashRetentionDays: number;
  accessibility: AccessibilitySettings;
  dismissedTips: string[];
}

export interface ParsedQuickAdd {
  raw: string;
  title: string;
  dueDate: string | null;
  dueTime: string | null;
  prayerAnchor: PrayerAnchor | null;
  isEvening: boolean;
  recurrence: RecurrenceRule | null;
  projectName: string | null;
  labelNames: string[];
  priority: Priority;
  estimatedMinutes: number | null;
  isRoutine: boolean;
  routineRepeatType: RoutineRepeatType;
  routineWeekdays: number[];
  routineIntervalDays: number;
  routineDurationType: RoutineDurationType;
  routineDurationDays: number | null;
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
  routines?: Routine[];
  routineCompletions?: RoutineCompletion[];
  focusSessions?: FocusSession[];
  dailyLogs?: DailyLog[];
  customFields?: CustomFieldDefinition[];
  taskTemplates?: TaskTemplate[];
  projectTemplates?: ProjectTemplate[];
  savedFilters?: SavedFilter[];
  countdowns?: CountdownItem[];
  trash?: TrashItem[];
  settings: Omit<AppSettings, 'appLock'> & { appLock?: AppSettings['appLock'] };
}

// --- Trash (Soft Delete) ---
export type TrashEntityType =
  | 'task'
  | 'project'
  | 'routine'
  | 'taskTemplate'
  | 'projectTemplate'
  | 'savedFilter'
  | 'customField';

export interface TrashRelatedData {
  sections?: ProjectSection[];
  tasks?: Task[];
  routineCompletions?: RoutineCompletion[];
}

export interface TrashItem {
  id: string;
  entityType: TrashEntityType;
  entityId: string;
  label: string;
  originalParentId?: string | null;
  deletedAt: string; // ISO timestamp
  purgeAfter: string; // YYYY-MM-DD local calendar date
  batchId?: string | null;
  payload:
    | Task
    | Project
    | Routine
    | TaskTemplate
    | ProjectTemplate
    | SavedFilter
    | CustomFieldDefinition;
  related?: TrashRelatedData;
}

// --- Local Snapshots ---
export type SnapshotKind =
  | 'daily'
  | 'weekly'
  | 'pre_migration'
  | 'pre_import'
  | 'pre_restore'
  | 'manual';

export interface LocalSnapshotMeta {
  id: string;
  kind: SnapshotKind;
  dateISO: string; // local YYYY-MM-DD
  createdAt: string; // ISO timestamp
  sizeBytes: number;
  schemaVersion: number;
  label?: string;
}

export interface LocalSnapshotRecord extends LocalSnapshotMeta {
  payload: AtharExportPayload;
}

// --- Diagnostics Error Log ---
export interface ErrorLogEntry {
  id: string;
  timestamp: string; // ISO timestamp
  message: string;
  screen: string;
  stack?: string;
}

