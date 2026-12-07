export enum ColumnId {
  Backlog = 'backlog',
  Today = 'today',
  InProgress = 'in_progress',
  Done = 'done',
  Archive = 'archive',
}

export enum Priority {
  Urgent = 'urgent',
  High = 'high',
  Medium = 'medium',
  Low = 'low',
}

export type RecurrenceFrequency = 'daily' | 'weekly' | 'monthly';

export const RECURRENCE_OPTIONS: Array<{
  id: RecurrenceFrequency | 'none';
  label: string;
}> = [
  { id: 'none', label: 'None' },
  { id: 'daily', label: 'Daily' },
  { id: 'weekly', label: 'Weekly' },
  { id: 'monthly', label: 'Monthly' },
];

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  columnId: ColumnId;
  priority: Priority;
  tags?: string[];
  subtasks?: Subtask[];
  blockedBy?: string[]; // IDs of prerequisite tasks that block this task
  dueDate: string | null; // Local YYYY-MM-DD
  reminder?: string | null; // Local YYYY-MM-DDTHH:mm
  recurrence?: RecurrenceFrequency | null;
  recurrenceSpawnedAt?: string | null; // ISO timestamp once next occurrence was added to Backlog
  completedAt?: string | null; // Local YYYY-MM-DD
  archivedAt?: string | null; // ISO 8601 timestamp
  createdAt: string;
  updatedAt: string;
}

export interface TaskTemplate {
  id: string;
  name: string;
  title: string;
  description: string;
  columnId: ColumnId;
  priority: Priority;
  tags: string[];
  subtasks?: Array<{ title: string; completed?: boolean }>;
  dueOffsetDays: number | null;
  recurrence?: RecurrenceFrequency | null;
  createdAt: string;
}

export type ColumnSortOption = 'manual' | 'dueDate' | 'priority';

export type ActivityActionType =
  | 'created'
  | 'moved'
  | 'completed'
  | 'archived'
  | 'restored'
  | 'updated'
  | 'deleted';

export interface ActivityEntry {
  id: string;
  action: ActivityActionType;
  taskId: string;
  taskTitle: string;
  fromColumnId?: ColumnId | null;
  toColumnId?: ColumnId | null;
  detail?: string;
  timestamp: string; // ISO 8601 timestamp
}

export interface ColumnDefinition {
  id: ColumnId;
  title: string;
  shortcutNumber: string;
}

export const COLUMNS: ColumnDefinition[] = [
  { id: ColumnId.Backlog, title: 'Backlog', shortcutNumber: '1' },
  { id: ColumnId.Today, title: 'Today', shortcutNumber: '2' },
  { id: ColumnId.InProgress, title: 'In Progress', shortcutNumber: '3' },
  { id: ColumnId.Done, title: 'Done', shortcutNumber: '4' },
];

export const ARCHIVE_COLUMN: ColumnDefinition = {
  id: ColumnId.Archive,
  title: 'Archive',
  shortcutNumber: '5',
};

export const ALL_COLUMNS: ColumnDefinition[] = [...COLUMNS, ARCHIVE_COLUMN];

export interface PriorityMeta {
  id: Priority;
  label: string;
  shortLabel: string;
  textClass: string;
  activeButtonClass: string;
  bars: number;
}

export const PRIORITY_CONFIG: Record<Priority, PriorityMeta> = {
  [Priority.Urgent]: {
    id: Priority.Urgent,
    label: 'Urgent',
    shortLabel: 'Urgent',
    textClass: 'text-red-600 dark:text-red-400',
    activeButtonClass:
      'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800/70',
    bars: 4,
  },
  [Priority.High]: {
    id: Priority.High,
    label: 'High',
    shortLabel: 'High',
    textClass: 'text-amber-600 dark:text-amber-400',
    activeButtonClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
    bars: 3,
  },
  [Priority.Medium]: {
    id: Priority.Medium,
    label: 'Medium',
    shortLabel: 'Medium',
    textClass: 'text-sky-600 dark:text-sky-400',
    activeButtonClass:
      'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-800/70',
    bars: 2,
  },
  [Priority.Low]: {
    id: Priority.Low,
    label: 'Low',
    shortLabel: 'Low',
    textClass: 'text-slate-500 dark:text-slate-400',
    activeButtonClass:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700',
    bars: 1,
  },
};

export const PRIORITY_ORDER: Priority[] = [
  Priority.Urgent,
  Priority.High,
  Priority.Medium,
  Priority.Low,
];
