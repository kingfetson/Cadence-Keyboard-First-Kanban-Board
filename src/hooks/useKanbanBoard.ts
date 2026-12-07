import { useCallback, useEffect, useState } from 'react';
import { createInitialTasks } from '../data/initialTasks';
import {
  ALL_COLUMNS,
  ActivityActionType,
  ActivityEntry,
  ColumnId,
  ColumnSortOption,
  PRIORITY_CONFIG,
  Priority,
  RecurrenceFrequency,
  Subtask,
  Task,
} from '../types/kanban';
import {
  addDaysLocalISO,
  addMinutesLocalDateTimeISO,
  getNextRecurrenceDueDate,
  getNextRecurrenceReminder,
} from '../utils/dateUtils';
import { sanitizeBlockedBy, wouldCreateCycle } from '../utils/dependencyUtils';
import { getSortOptionLabel, sortColumnInTaskList } from '../utils/sortUtils';
import { sanitizeTags } from '../utils/tagUtils';

const STORAGE_KEY = 'cadence_kanban_tasks_v1';
const SORT_STORAGE_KEY = 'cadence_column_sorts_v1';
const ACTIVITY_STORAGE_KEY = 'cadence_activity_log_v1';
const MAX_HISTORY = 25;
const MAX_ACTIVITIES = 100;

export type ColumnSortsMap = Partial<Record<ColumnId, ColumnSortOption>>;

interface BoardState {
  tasks: Task[];
  columnSorts: ColumnSortsMap;
  activities: ActivityEntry[];
}

interface HistoryEntry {
  tasks: Task[];
  columnSorts: ColumnSortsMap;
  activities: ActivityEntry[];
  label: string;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  columnId: ColumnId;
  priority: Priority;
  tags?: string[];
  subtasks?: Subtask[];
  blockedBy?: string[];
  dueDate: string | null;
  reminder?: string | null;
  recurrence?: RecurrenceFrequency | null;
}

export interface UpdateTaskInput {
  title: string;
  description: string;
  columnId: ColumnId;
  priority: Priority;
  tags?: string[];
  subtasks?: Subtask[];
  blockedBy?: string[];
  dueDate: string | null;
  reminder?: string | null;
  recurrence?: RecurrenceFrequency | null;
}

function sanitizeSubtasks(subtasks?: Subtask[]): Subtask[] {
  if (!Array.isArray(subtasks)) return [];
  const result: Subtask[] = [];
  for (let i = 0; i < subtasks.length; i += 1) {
    const item = subtasks[i];
    if (!item || typeof item.title !== 'string') continue;
    const cleanTitle = item.title.trim();
    if (!cleanTitle) continue;
    result.push({
      id:
        typeof item.id === 'string' && item.id.trim().length > 0
          ? item.id
          : `sub-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      title: cleanTitle,
      completed: Boolean(item.completed),
    });
  }
  return result;
}

function isCompletedColumn(columnId: ColumnId): boolean {
  return columnId === ColumnId.Done || columnId === ColumnId.Archive;
}

function loadSavedTasks(): Task[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return createInitialTasks();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((t: Task) =>
        t.columnId === ColumnId.Archive && !t.archivedAt
          ? { ...t, archivedAt: t.completedAt ?? t.updatedAt ?? new Date().toISOString() }
          : t
      );
    }
    return createInitialTasks();
  } catch {
    return createInitialTasks();
  }
}

function loadSavedColumnSorts(): ColumnSortsMap {
  try {
    const raw = window.localStorage.getItem(SORT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: ColumnSortsMap = {};
    for (const col of ALL_COLUMNS) {
      const val = parsed[col.id];
      if (val === 'dueDate' || val === 'priority') {
        result[col.id] = val;
      }
    }
    return result;
  } catch {
    return {};
  }
}

function createActivityEntry(params: {
  action: ActivityActionType;
  taskId: string;
  taskTitle: string;
  fromColumnId?: ColumnId | null;
  toColumnId?: ColumnId | null;
  detail?: string;
  timestamp?: string;
}): ActivityEntry {
  return {
    id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    action: params.action,
    taskId: params.taskId,
    taskTitle: params.taskTitle,
    fromColumnId: params.fromColumnId ?? null,
    toColumnId: params.toColumnId ?? null,
    detail: params.detail,
    timestamp: params.timestamp ?? new Date().toISOString(),
  };
}

function prependActivities(
  existing: ActivityEntry[],
  additions: ActivityEntry[]
): ActivityEntry[] {
  if (additions.length === 0) return existing;
  return [...additions, ...existing].slice(0, MAX_ACTIVITIES);
}

function toSortableTimestamp(raw: string, fallbackHour: number, fallbackMinute: number): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [y, m, d] = raw.split('-').map(Number);
    if (y && m && d) {
      return new Date(y, m - 1, d, fallbackHour, fallbackMinute, 0, 0).toISOString();
    }
  }
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

function seedActivitiesFromTasks(tasks: Task[]): ActivityEntry[] {
  const entries: ActivityEntry[] = [];

  for (const task of tasks) {
    if (task.createdAt) {
      entries.push({
        id: `seed-created-${task.id}`,
        action: 'created',
        taskId: task.id,
        taskTitle: task.title,
        toColumnId:
          task.columnId === ColumnId.Done || task.columnId === ColumnId.Archive
            ? ColumnId.Backlog
            : task.columnId,
        timestamp: toSortableTimestamp(task.createdAt, 9, 0),
      });
    }

    if (
      task.completedAt &&
      (task.columnId === ColumnId.Done || task.columnId === ColumnId.Archive)
    ) {
      entries.push({
        id: `seed-completed-${task.id}`,
        action: 'completed',
        taskId: task.id,
        taskTitle: task.title,
        fromColumnId: ColumnId.InProgress,
        toColumnId: ColumnId.Done,
        timestamp: toSortableTimestamp(task.completedAt, 16, 30),
      });
    }

    if (task.columnId === ColumnId.Archive && task.archivedAt) {
      entries.push({
        id: `seed-archived-${task.id}`,
        action: 'archived',
        taskId: task.id,
        taskTitle: task.title,
        fromColumnId: ColumnId.Done,
        toColumnId: ColumnId.Archive,
        timestamp: toSortableTimestamp(task.archivedAt, 17, 15),
      });
    }
  }

  return entries
    .sort(
      (a, b) =>
        new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
    .slice(0, MAX_ACTIVITIES);
}

function loadSavedActivities(tasks: Task[]): ActivityEntry[] {
  try {
    const raw = window.localStorage.getItem(ACTIVITY_STORAGE_KEY);
    if (raw === null) {
      return seedActivitiesFromTasks(tasks);
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, MAX_ACTIVITIES);
    }
    return seedActivitiesFromTasks(tasks);
  } catch {
    return seedActivitiesFromTasks(tasks);
  }
}

function loadInitialBoardState(): BoardState {
  let tasks = loadSavedTasks();
  const columnSorts = loadSavedColumnSorts();
  for (const col of ALL_COLUMNS) {
    const sortBy = columnSorts[col.id];
    if (sortBy && sortBy !== 'manual') {
      tasks = sortColumnInTaskList(tasks, col.id, sortBy);
    }
  }
  const activities = loadSavedActivities(tasks);
  return { tasks, columnSorts, activities };
}

export interface ToastState {
  message: string;
  undoable: boolean;
}

export function useKanbanBoard() {
  const [board, setBoard] = useState<BoardState>(loadInitialBoardState);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(board.tasks));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [board.tasks]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        SORT_STORAGE_KEY,
        JSON.stringify(board.columnSorts)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [board.columnSorts]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        ACTIVITY_STORAGE_KEY,
        JSON.stringify(board.activities)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [board.activities]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast(null);
    }, 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Automatic background process: re-adds completed recurring tasks to Backlog
  useEffect(() => {
    const processCompletedRecurringTasks = () => {
      const pending = board.tasks.filter(
        (t) =>
          isCompletedColumn(t.columnId) &&
          Boolean(t.recurrence) &&
          !t.recurrenceSpawnedAt
      );
      if (pending.length === 0) return;

      const now = new Date().toISOString();
      const todayISO = addDaysLocalISO(0);

      setBoard((prev) => {
        const currentPending = prev.tasks.filter(
          (t) =>
            isCompletedColumn(t.columnId) &&
            Boolean(t.recurrence) &&
            !t.recurrenceSpawnedAt
        );
        if (currentPending.length === 0) return prev;

        const pendingIds = new Set(currentPending.map((t) => t.id));
        const updatedExisting = prev.tasks.map((t) =>
          pendingIds.has(t.id)
            ? { ...t, recurrenceSpawnedAt: now, updatedAt: now }
            : t
        );

        const nextOccurrences: Task[] = currentPending.map((t, idx) => ({
          id: `task-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          title: t.title,
          description: t.description,
          columnId: ColumnId.Backlog,
          priority: t.priority,
          tags: sanitizeTags(t.tags ?? []),
          subtasks: sanitizeSubtasks(t.subtasks).map((s, sIdx) => ({
            id: `sub-${Date.now()}-${idx}-${sIdx}`,
            title: s.title,
            completed: false,
          })),
          dueDate: getNextRecurrenceDueDate(t.dueDate, t.recurrence!),
          reminder: getNextRecurrenceReminder(t.reminder, t.recurrence!),
          recurrence: t.recurrence ?? null,
          recurrenceSpawnedAt: null,
          completedAt: null,
          archivedAt: null,
          createdAt: todayISO,
          updatedAt: now,
        }));

        const backlogSort = prev.columnSorts[ColumnId.Backlog] ?? 'manual';
        const nextTasks = sortColumnInTaskList(
          [...nextOccurrences, ...updatedExisting],
          ColumnId.Backlog,
          backlogSort
        );

        const recurringEntries = nextOccurrences.map((occ) =>
          createActivityEntry({
            action: 'created',
            taskId: occ.id,
            taskTitle: occ.title,
            toColumnId: ColumnId.Backlog,
            detail: `Recurring (${occ.recurrence})`,
            timestamp: now,
          })
        );

        return {
          ...prev,
          tasks: nextTasks,
          activities: prependActivities(prev.activities, recurringEntries),
        };
      });

      const first = pending[0];
      setToast({
        message:
          pending.length === 1
            ? `Recurring (${first.recurrence}): added "${first.title}" to Backlog`
            : `Added ${pending.length} recurring tasks to Backlog`,
        undoable: false,
      });
    };

    const timeoutId = window.setTimeout(processCompletedRecurringTasks, 350);
    const intervalId = window.setInterval(processCompletedRecurringTasks, 5000);
    return () => {
      window.clearTimeout(timeoutId);
      window.clearInterval(intervalId);
    };
  }, [board.tasks]);

  const commitChange = useCallback(
    (
      updater: (prev: BoardState) => BoardState | null,
      actionLabel: string,
      showToast = true
    ) => {
      setBoard((prev) => {
        const next = updater(prev);
        if (!next || next === prev) return prev;
        setHistory((h) => [
          ...h.slice(-(MAX_HISTORY - 1)),
          {
            tasks: prev.tasks,
            columnSorts: prev.columnSorts,
            activities: prev.activities,
            label: actionLabel,
          },
        ]);
        if (showToast) {
          setToast({ message: actionLabel, undoable: true });
        }
        return next;
      });
    },
    []
  );

  const addTask = useCallback(
    (input: CreateTaskInput): Task => {
      const now = new Date().toISOString();
      const todayISO = addDaysLocalISO(0);
      const newTask: Task = {
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: input.title.trim(),
        description: (input.description ?? '').trim(),
        columnId: input.columnId,
        priority: input.priority,
        tags: sanitizeTags(input.tags ?? []),
        subtasks: sanitizeSubtasks(input.subtasks),
        blockedBy: sanitizeBlockedBy(input.blockedBy),
        dueDate: input.dueDate,
        reminder: input.reminder ?? null,
        recurrence: input.recurrence ?? null,
        recurrenceSpawnedAt: null,
        completedAt: isCompletedColumn(input.columnId) ? todayISO : null,
        archivedAt: input.columnId === ColumnId.Archive ? now : null,
        createdAt: todayISO,
        updatedAt: now,
      };
      const colTitle =
        ALL_COLUMNS.find((c) => c.id === input.columnId)?.title ?? 'Board';
      commitChange((prev) => {
        const existingIds = new Set(prev.tasks.map((t) => t.id));
        const safeNewTask: Task = {
          ...newTask,
          blockedBy: (newTask.blockedBy ?? []).filter((id) => existingIds.has(id)),
        };
        const activeSort = prev.columnSorts[input.columnId] ?? 'manual';
        const nextTasks = sortColumnInTaskList(
          [safeNewTask, ...prev.tasks],
          input.columnId,
          activeSort
        );
        const createdEntry = createActivityEntry({
          action: 'created',
          taskId: newTask.id,
          taskTitle: newTask.title,
          toColumnId: newTask.columnId,
          timestamp: now,
        });
        return {
          ...prev,
          tasks: nextTasks,
          activities: prependActivities(prev.activities, [createdEntry]),
        };
      }, `Added task to ${colTitle}`);
      return newTask;
    },
    [commitChange]
  );

  const updateTask = useCallback(
    (taskId: string, input: UpdateTaskInput) => {
      const todayISO = addDaysLocalISO(0);
      const now = new Date().toISOString();
      commitChange(
        (prev) => {
          const prevTask = prev.tasks.find((t) => t.id === taskId);
          if (!prevTask) return null;

          const updatedTasks = prev.tasks.map((t) => {
            if (t.id !== taskId) return t;
            const completed = isCompletedColumn(input.columnId);
            const nextCompletedAt = completed ? t.completedAt ?? todayISO : null;
            const nextArchivedAt =
              input.columnId === ColumnId.Archive
                ? t.archivedAt ?? now
                : null;
            const nextRecurrence =
              input.recurrence !== undefined
                ? input.recurrence
                : t.recurrence ?? null;
            const existingIds = new Set(prev.tasks.map((t) => t.id));
            const nextBlockedBy =
              input.blockedBy !== undefined
                ? sanitizeBlockedBy(input.blockedBy, taskId).filter(
                    (id) =>
                      existingIds.has(id) &&
                      !wouldCreateCycle(taskId, id, prev.tasks)
                  )
                : sanitizeBlockedBy(t.blockedBy, taskId);
            return {
              ...t,
              title: input.title.trim(),
              description: input.description.trim(),
              columnId: input.columnId,
              priority: input.priority,
              tags: sanitizeTags(input.tags ?? t.tags ?? []),
              subtasks:
                input.subtasks !== undefined
                  ? sanitizeSubtasks(input.subtasks)
                  : sanitizeSubtasks(t.subtasks),
              blockedBy: nextBlockedBy,
              dueDate: input.dueDate,
              reminder:
                input.reminder !== undefined ? input.reminder : t.reminder ?? null,
              recurrence: nextRecurrence,
              recurrenceSpawnedAt: completed
                ? t.recurrenceSpawnedAt ?? null
                : null,
              completedAt: nextCompletedAt,
              archivedAt: nextArchivedAt,
              updatedAt: now,
            };
          });
          const activeSort = prev.columnSorts[input.columnId] ?? 'manual';
          const sortedTasks = sortColumnInTaskList(
            updatedTasks,
            input.columnId,
            activeSort
          );

          let activityAction: ActivityActionType = 'updated';
          if (prevTask.columnId !== input.columnId) {
            if (input.columnId === ColumnId.Archive) {
              activityAction = 'archived';
            } else if (prevTask.columnId === ColumnId.Archive) {
              activityAction = 'restored';
            } else if (input.columnId === ColumnId.Done) {
              activityAction = 'completed';
            } else {
              activityAction = 'moved';
            }
          }

          const entry = createActivityEntry({
            action: activityAction,
            taskId,
            taskTitle: input.title.trim() || prevTask.title,
            fromColumnId:
              prevTask.columnId !== input.columnId ? prevTask.columnId : null,
            toColumnId: input.columnId,
            timestamp: now,
          });

          return {
            ...prev,
            tasks: sortedTasks,
            activities: prependActivities(prev.activities, [entry]),
          };
        },
        'Updated task',
        false
      );
    },
    [commitChange]
  );

  const snoozeTaskReminder = useCallback(
    (taskId: string, minutes = 15) => {
      const nextReminder = addMinutesLocalDateTimeISO(minutes);
      const now = new Date().toISOString();
      commitChange(
        (prev) => {
          const target = prev.tasks.find((t) => t.id === taskId);
          if (!target) return null;
          const entry = createActivityEntry({
            action: 'updated',
            taskId,
            taskTitle: target.title,
            toColumnId: target.columnId,
            detail: `Snoozed reminder +${minutes}m`,
            timestamp: now,
          });
          return {
            ...prev,
            tasks: prev.tasks.map((t) =>
              t.id === taskId
                ? {
                    ...t,
                    reminder: nextReminder,
                    updatedAt: now,
                  }
                : t
            ),
            activities: prependActivities(prev.activities, [entry]),
          };
        },
        `Snoozed reminder ${minutes}m`
      );
    },
    [commitChange]
  );

  const deleteTask = useCallback(
    (taskId: string) => {
      commitChange((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target) return null;
        const nextTasks = prev.tasks
          .filter((t) => t.id !== taskId)
          .map((t) =>
            t.blockedBy?.includes(taskId)
              ? { ...t, blockedBy: t.blockedBy.filter((id) => id !== taskId) }
              : t
          );
        const entry = createActivityEntry({
          action: 'deleted',
          taskId,
          taskTitle: target.title,
          fromColumnId: target.columnId,
        });
        return {
          ...prev,
          tasks: nextTasks,
          activities: prependActivities(prev.activities, [entry]),
        };
      }, 'Deleted task');
    },
    [commitChange]
  );

  const cycleTaskPriority = useCallback(
    (taskId: string) => {
      const order: Priority[] = [
        Priority.Low,
        Priority.Medium,
        Priority.High,
        Priority.Urgent,
      ];
      commitChange(
        (prev) => {
          const target = prev.tasks.find((t) => t.id === taskId);
          if (!target) return null;
          const now = new Date().toISOString();
          const nextPriority =
            order[(order.indexOf(target.priority) + 1) % order.length];
          const updated = prev.tasks.map((t) =>
            t.id === taskId
              ? {
                  ...t,
                  priority: nextPriority,
                  updatedAt: now,
                }
              : t
          );
          const activeSort = prev.columnSorts[target.columnId] ?? 'manual';
          const entry = createActivityEntry({
            action: 'updated',
            taskId,
            taskTitle: target.title,
            toColumnId: target.columnId,
            detail: `Priority → ${PRIORITY_CONFIG[nextPriority].label}`,
            timestamp: now,
          });
          return {
            ...prev,
            tasks: sortColumnInTaskList(updated, target.columnId, activeSort),
            activities: prependActivities(prev.activities, [entry]),
          };
        },
        'Changed priority',
        false
      );
    },
    [commitChange]
  );

  const moveTask = useCallback(
    (taskId: string, targetColumnId: ColumnId, targetIndex?: number) => {
      const todayISO = addDaysLocalISO(0);
      commitChange((prev) => {
        const taskIndex = prev.tasks.findIndex((t) => t.id === taskId);
        if (taskIndex === -1) return null;

        const movingTask = prev.tasks[taskIndex];
        const withoutTask = prev.tasks.filter((t) => t.id !== taskId);

        const targetColumnTasks = withoutTask.filter(
          (t) => t.columnId === targetColumnId
        );
        const clampedIndex =
          targetIndex === undefined
            ? targetColumnTasks.length
            : Math.max(0, Math.min(targetIndex, targetColumnTasks.length));

        const now = new Date().toISOString();
        const nextCompletedAt = isCompletedColumn(targetColumnId)
          ? movingTask.completedAt ?? todayISO
          : null;
        const nextArchivedAt =
          targetColumnId === ColumnId.Archive
            ? movingTask.archivedAt ?? now
            : null;

        const updatedTask: Task = {
          ...movingTask,
          columnId: targetColumnId,
          completedAt: nextCompletedAt,
          archivedAt: nextArchivedAt,
          recurrenceSpawnedAt: isCompletedColumn(targetColumnId)
            ? movingTask.recurrenceSpawnedAt ?? null
            : null,
          updatedAt: now,
        };

        let insertAtFlatIndex = withoutTask.length;
        if (targetColumnTasks.length === 0) {
          insertAtFlatIndex = withoutTask.length;
        } else if (clampedIndex >= targetColumnTasks.length) {
          const lastInCol = targetColumnTasks[targetColumnTasks.length - 1];
          insertAtFlatIndex =
            withoutTask.findIndex((t) => t.id === lastInCol.id) + 1;
        } else {
          const anchorTask = targetColumnTasks[clampedIndex];
          insertAtFlatIndex = withoutTask.findIndex(
            (t) => t.id === anchorTask.id
          );
        }

        const nextTasks = [...withoutTask];
        nextTasks.splice(insertAtFlatIndex, 0, updatedTask);

        // If the user explicitly placed the task at a target index, switch column to manual order;
        // otherwise keep active auto-sort if present.
        const nextSorts = { ...prev.columnSorts };
        if (targetIndex !== undefined) {
          delete nextSorts[targetColumnId];
        }
        const activeSort = nextSorts[targetColumnId] ?? 'manual';

        let nextActivities = prev.activities;
        if (movingTask.columnId !== targetColumnId) {
          let action: ActivityActionType = 'moved';
          if (targetColumnId === ColumnId.Archive) {
            action = 'archived';
          } else if (movingTask.columnId === ColumnId.Archive) {
            action = 'restored';
          } else if (targetColumnId === ColumnId.Done) {
            action = 'completed';
          }
          nextActivities = prependActivities(prev.activities, [
            createActivityEntry({
              action,
              taskId,
              taskTitle: movingTask.title,
              fromColumnId: movingTask.columnId,
              toColumnId: targetColumnId,
              timestamp: now,
            }),
          ]);
        }

        return {
          tasks: sortColumnInTaskList(nextTasks, targetColumnId, activeSort),
          columnSorts: nextSorts,
          activities: nextActivities,
        };
      }, `Moved to ${ALL_COLUMNS.find((c) => c.id === targetColumnId)?.title ?? 'column'}`);
    },
    [commitChange]
  );

  const archiveTask = useCallback(
    (taskId: string) => {
      const todayISO = addDaysLocalISO(0);
      commitChange((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target || target.columnId === ColumnId.Archive) return null;
        const without = prev.tasks.filter((t) => t.id !== taskId);
        const now = new Date().toISOString();
        const archived: Task = {
          ...target,
          columnId: ColumnId.Archive,
          completedAt: target.completedAt ?? todayISO,
          archivedAt: now,
          updatedAt: now,
        };
        const activeSort = prev.columnSorts[ColumnId.Archive] ?? 'manual';
        const entry = createActivityEntry({
          action: 'archived',
          taskId,
          taskTitle: target.title,
          fromColumnId: target.columnId,
          toColumnId: ColumnId.Archive,
          timestamp: now,
        });
        return {
          ...prev,
          tasks: sortColumnInTaskList(
            [archived, ...without],
            ColumnId.Archive,
            activeSort
          ),
          activities: prependActivities(prev.activities, [entry]),
        };
      }, 'Archived task');
    },
    [commitChange]
  );

  const archiveCompletedTasks = useCallback(() => {
    const todayISO = addDaysLocalISO(0);
    const doneCount = board.tasks.filter(
      (t) => t.columnId === ColumnId.Done
    ).length;
    commitChange((prev) => {
      const doneTasks = prev.tasks.filter((t) => t.columnId === ColumnId.Done);
      if (doneTasks.length === 0) return null;
      const now = new Date().toISOString();
      const remaining = prev.tasks.filter((t) => t.columnId !== ColumnId.Done);
      const newlyArchived = doneTasks.map((t) => ({
        ...t,
        columnId: ColumnId.Archive,
        completedAt: t.completedAt ?? todayISO,
        archivedAt: now,
        updatedAt: now,
      }));
      const activeSort = prev.columnSorts[ColumnId.Archive] ?? 'manual';
      const entries = doneTasks.map((t) =>
        createActivityEntry({
          action: 'archived',
          taskId: t.id,
          taskTitle: t.title,
          fromColumnId: ColumnId.Done,
          toColumnId: ColumnId.Archive,
          timestamp: now,
        })
      );
      return {
        ...prev,
        tasks: sortColumnInTaskList(
          [...newlyArchived, ...remaining],
          ColumnId.Archive,
          activeSort
        ),
        activities: prependActivities(prev.activities, entries),
      };
    }, `Archived ${doneCount} completed ${doneCount === 1 ? 'task' : 'tasks'}`);
  }, [commitChange, board.tasks]);

  const restoreTask = useCallback(
    (taskId: string, targetColumnId: ColumnId = ColumnId.Done) => {
      const todayISO = addDaysLocalISO(0);
      const colTitle =
        ALL_COLUMNS.find((c) => c.id === targetColumnId)?.title ?? 'Board';
      commitChange((prev) => {
        const target = prev.tasks.find((t) => t.id === taskId);
        if (!target || target.columnId !== ColumnId.Archive) return null;
        const without = prev.tasks.filter((t) => t.id !== taskId);
        const now = new Date().toISOString();
        const restored: Task = {
          ...target,
          columnId: targetColumnId,
          completedAt: isCompletedColumn(targetColumnId)
            ? target.completedAt ?? todayISO
            : null,
          archivedAt:
            targetColumnId === ColumnId.Archive
              ? target.archivedAt ?? now
              : null,
          recurrenceSpawnedAt: isCompletedColumn(targetColumnId)
            ? target.recurrenceSpawnedAt ?? null
            : null,
          updatedAt: now,
        };
        const activeSort = prev.columnSorts[targetColumnId] ?? 'manual';
        const entry = createActivityEntry({
          action: 'restored',
          taskId,
          taskTitle: target.title,
          fromColumnId: ColumnId.Archive,
          toColumnId: targetColumnId,
          timestamp: now,
        });
        return {
          ...prev,
          tasks: sortColumnInTaskList(
            [restored, ...without],
            targetColumnId,
            activeSort
          ),
          activities: prependActivities(prev.activities, [entry]),
        };
      }, `Restored to ${colTitle}`);
    },
    [commitChange]
  );

  const clearArchive = useCallback(() => {
    commitChange((prev) => {
      const archivedTasks = prev.tasks.filter(
        (t) => t.columnId === ColumnId.Archive
      );
      if (archivedTasks.length === 0) return null;
      const archivedIds = new Set(archivedTasks.map((t) => t.id));
      const now = new Date().toISOString();
      const entries = archivedTasks.map((t) =>
        createActivityEntry({
          action: 'deleted',
          taskId: t.id,
          taskTitle: t.title,
          fromColumnId: ColumnId.Archive,
          detail: 'Cleared archive',
          timestamp: now,
        })
      );
      return {
        ...prev,
        tasks: prev.tasks
          .filter((t) => t.columnId !== ColumnId.Archive)
          .map((t) =>
            t.blockedBy?.some((id) => archivedIds.has(id))
              ? {
                  ...t,
                  blockedBy: t.blockedBy.filter((id) => !archivedIds.has(id)),
                }
              : t
          ),
        activities: prependActivities(prev.activities, entries),
      };
    }, 'Cleared archive');
  }, [commitChange]);

  const moveTaskStepInColumn = useCallback(
    (taskId: string, direction: -1 | 1) => {
      commitChange(
        (prev) => {
          const currentTask = prev.tasks.find((t) => t.id === taskId);
          if (!currentTask) return null;
          const colTasks = prev.tasks.filter(
            (t) => t.columnId === currentTask.columnId
          );
          const idxInCol = colTasks.findIndex((t) => t.id === taskId);
          const targetIdx = idxInCol + direction;
          if (targetIdx < 0 || targetIdx >= colTasks.length) return null;

          const swapTarget = colTasks[targetIdx];
          const flatIdxA = prev.tasks.findIndex((t) => t.id === taskId);
          const flatIdxB = prev.tasks.findIndex((t) => t.id === swapTarget.id);

          const nextTasks = [...prev.tasks];
          nextTasks[flatIdxA] = prev.tasks[flatIdxB];
          nextTasks[flatIdxB] = prev.tasks[flatIdxA];

          const nextSorts = { ...prev.columnSorts };
          delete nextSorts[currentTask.columnId];

          return {
            ...prev,
            tasks: nextTasks,
            columnSorts: nextSorts,
          };
        },
        'Reordered task',
        false
      );
    },
    [commitChange]
  );

  const sortColumn = useCallback(
    (columnId: ColumnId, sortBy: ColumnSortOption) => {
      const colTitle =
        ALL_COLUMNS.find((c) => c.id === columnId)?.title ?? 'Column';
      const label =
        sortBy === 'manual'
          ? `${colTitle}: Manual order`
          : `Sorted ${colTitle} by ${getSortOptionLabel(sortBy).toLowerCase()}`;

      commitChange((prev) => {
        const prevSort = prev.columnSorts[columnId] ?? 'manual';
        const nextTasks = sortColumnInTaskList(prev.tasks, columnId, sortBy);
        if (prevSort === sortBy && nextTasks === prev.tasks) {
          return null;
        }
        const nextSorts = { ...prev.columnSorts };
        if (sortBy === 'manual') {
          delete nextSorts[columnId];
        } else {
          nextSorts[columnId] = sortBy;
        }
        return {
          ...prev,
          tasks: nextTasks,
          columnSorts: nextSorts,
        };
      }, label);
    },
    [commitChange]
  );

  const cycleColumnSort = useCallback(
    (columnId: ColumnId) => {
      const order: ColumnSortOption[] = ['manual', 'dueDate', 'priority'];
      const current = board.columnSorts[columnId] ?? 'manual';
      const next = order[(order.indexOf(current) + 1) % order.length];
      sortColumn(columnId, next);
    },
    [board.columnSorts, sortColumn]
  );

  const bulkDeleteTasks = useCallback(
    (taskIds: string[]) => {
      const idSet = new Set(taskIds);
      if (idSet.size === 0) return;
      const matchCount = board.tasks.filter((t) => idSet.has(t.id)).length;
      if (matchCount === 0) return;

      commitChange((prev) => {
        const targets = prev.tasks.filter((t) => idSet.has(t.id));
        if (targets.length === 0) return null;
        const targetIds = new Set(targets.map((t) => t.id));
        const now = new Date().toISOString();
        const nextTasks = prev.tasks
          .filter((t) => !targetIds.has(t.id))
          .map((t) =>
            t.blockedBy?.some((id) => targetIds.has(id))
              ? {
                  ...t,
                  blockedBy: t.blockedBy.filter((id) => !targetIds.has(id)),
                }
              : t
          );
        const entries = targets.map((t) =>
          createActivityEntry({
            action: 'deleted',
            taskId: t.id,
            taskTitle: t.title,
            fromColumnId: t.columnId,
            timestamp: now,
          })
        );
        return {
          ...prev,
          tasks: nextTasks,
          activities: prependActivities(prev.activities, entries),
        };
      }, `Deleted ${matchCount} ${matchCount === 1 ? 'task' : 'tasks'}`);
    },
    [board.tasks, commitChange]
  );

  const bulkArchiveTasks = useCallback(
    (taskIds: string[]) => {
      const idSet = new Set(taskIds);
      if (idSet.size === 0) return;
      const archivableCount = board.tasks.filter(
        (t) => idSet.has(t.id) && t.columnId !== ColumnId.Archive
      ).length;
      if (archivableCount === 0) return;

      const todayISO = addDaysLocalISO(0);
      commitChange((prev) => {
        const targets = prev.tasks.filter(
          (t) => idSet.has(t.id) && t.columnId !== ColumnId.Archive
        );
        if (targets.length === 0) return null;
        const targetIds = new Set(targets.map((t) => t.id));
        const now = new Date().toISOString();
        const remaining = prev.tasks.filter((t) => !targetIds.has(t.id));
        const archived = targets.map((t) => ({
          ...t,
          columnId: ColumnId.Archive,
          completedAt: t.completedAt ?? todayISO,
          archivedAt: now,
          updatedAt: now,
        }));
        const activeSort = prev.columnSorts[ColumnId.Archive] ?? 'manual';
        const entries = targets.map((t) =>
          createActivityEntry({
            action: 'archived',
            taskId: t.id,
            taskTitle: t.title,
            fromColumnId: t.columnId,
            toColumnId: ColumnId.Archive,
            timestamp: now,
          })
        );
        return {
          ...prev,
          tasks: sortColumnInTaskList(
            [...archived, ...remaining],
            ColumnId.Archive,
            activeSort
          ),
          activities: prependActivities(prev.activities, entries),
        };
      }, `Archived ${archivableCount} ${archivableCount === 1 ? 'task' : 'tasks'}`);
    },
    [board.tasks, commitChange]
  );

  const bulkSetPriority = useCallback(
    (taskIds: string[], priority: Priority) => {
      const idSet = new Set(taskIds);
      if (idSet.size === 0) return;
      const changeCount = board.tasks.filter(
        (t) => idSet.has(t.id) && t.priority !== priority
      ).length;
      if (changeCount === 0) return;

      const priorityLabel = PRIORITY_CONFIG[priority].label;
      commitChange((prev) => {
        const targets = prev.tasks.filter(
          (t) => idSet.has(t.id) && t.priority !== priority
        );
        if (targets.length === 0) return null;
        const targetIds = new Set(targets.map((t) => t.id));
        const now = new Date().toISOString();
        const affectedCols = new Set(targets.map((t) => t.columnId));

        let nextTasks = prev.tasks.map((t) =>
          targetIds.has(t.id)
            ? { ...t, priority, updatedAt: now }
            : t
        );

        for (const colId of affectedCols) {
          const activeSort = prev.columnSorts[colId] ?? 'manual';
          if (activeSort !== 'manual') {
            nextTasks = sortColumnInTaskList(nextTasks, colId, activeSort);
          }
        }

        const entries = targets.map((t) =>
          createActivityEntry({
            action: 'updated',
            taskId: t.id,
            taskTitle: t.title,
            toColumnId: t.columnId,
            detail: `Priority → ${priorityLabel}`,
            timestamp: now,
          })
        );

        return {
          ...prev,
          tasks: nextTasks,
          activities: prependActivities(prev.activities, entries),
        };
      }, `Set ${priorityLabel} priority on ${changeCount} ${changeCount === 1 ? 'task' : 'tasks'}`);
    },
    [board.tasks, commitChange]
  );

  const bulkMoveTasks = useCallback(
    (taskIds: string[], targetColumnId: ColumnId) => {
      const idSet = new Set(taskIds);
      if (idSet.size === 0) return;
      const moveCount = board.tasks.filter(
        (t) => idSet.has(t.id) && t.columnId !== targetColumnId
      ).length;
      if (moveCount === 0) return;

      const todayISO = addDaysLocalISO(0);
      const colTitle =
        ALL_COLUMNS.find((c) => c.id === targetColumnId)?.title ?? 'column';

      commitChange((prev) => {
        const targets = prev.tasks.filter(
          (t) => idSet.has(t.id) && t.columnId !== targetColumnId
        );
        if (targets.length === 0) return null;
        const targetIds = new Set(targets.map((t) => t.id));
        const now = new Date().toISOString();
        const remaining = prev.tasks.filter((t) => !targetIds.has(t.id));

        const moved = targets.map((t) => {
          const nextCompletedAt = isCompletedColumn(targetColumnId)
            ? t.completedAt ?? todayISO
            : null;
          const nextArchivedAt =
            targetColumnId === ColumnId.Archive
              ? t.archivedAt ?? now
              : null;
          return {
            ...t,
            columnId: targetColumnId,
            completedAt: nextCompletedAt,
            archivedAt: nextArchivedAt,
            recurrenceSpawnedAt: isCompletedColumn(targetColumnId)
              ? t.recurrenceSpawnedAt ?? null
              : null,
            updatedAt: now,
          };
        });

        const activeSort = prev.columnSorts[targetColumnId] ?? 'manual';
        const entries = targets.map((t) => {
          let action: ActivityActionType = 'moved';
          if (targetColumnId === ColumnId.Archive) {
            action = 'archived';
          } else if (t.columnId === ColumnId.Archive) {
            action = 'restored';
          } else if (targetColumnId === ColumnId.Done) {
            action = 'completed';
          }
          return createActivityEntry({
            action,
            taskId: t.id,
            taskTitle: t.title,
            fromColumnId: t.columnId,
            toColumnId: targetColumnId,
            timestamp: now,
          });
        });

        return {
          ...prev,
          tasks: sortColumnInTaskList(
            [...moved, ...remaining],
            targetColumnId,
            activeSort
          ),
          activities: prependActivities(prev.activities, entries),
        };
      }, `Moved ${moveCount} ${moveCount === 1 ? 'task' : 'tasks'} to ${colTitle}`);
    },
    [board.tasks, commitChange]
  );

  const clearActivities = useCallback(() => {
    setBoard((prev) => {
      if (prev.activities.length === 0) return prev;
      return { ...prev, activities: [] };
    });
    setToast({ message: 'Cleared recent activity', undoable: false });
  }, []);

  const undo = useCallback(() => {
    setHistory((prevHistory) => {
      if (prevHistory.length === 0) return prevHistory;
      const last = prevHistory[prevHistory.length - 1];
      setBoard({
        tasks: last.tasks,
        columnSorts: last.columnSorts,
        activities: last.activities,
      });
      setToast({ message: `Undid: ${last.label}`, undoable: false });
      return prevHistory.slice(0, -1);
    });
  }, []);

  const dismissToast = useCallback(() => {
    setToast(null);
  }, []);

  const notify = useCallback((message: string) => {
    setToast({ message, undoable: false });
  }, []);

  return {
    tasks: board.tasks,
    columnSorts: board.columnSorts,
    activities: board.activities,
    canUndo: history.length > 0,
    toast,
    addTask,
    updateTask,
    deleteTask,
    cycleTaskPriority,
    moveTask,
    archiveTask,
    archiveCompletedTasks,
    restoreTask,
    clearArchive,
    moveTaskStepInColumn,
    sortColumn,
    cycleColumnSort,
    snoozeTaskReminder,
    bulkDeleteTasks,
    bulkArchiveTasks,
    bulkSetPriority,
    bulkMoveTasks,
    clearActivities,
    undo,
    notify,
    dismissToast,
  };
}
