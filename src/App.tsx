import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  BarChart3,
  BellRing,
  CheckSquare,
  Download,
  History,
  Keyboard,
  LayoutGrid,
  Maximize2,
  Minimize2,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Tag,
  X,
} from 'lucide-react';
import { ArchiveView } from './components/ArchiveView';
import { BoardAnalytics } from './components/BoardAnalytics';
import { BulkActionBar } from './components/BulkActionBar';
import { KanbanColumn } from './components/KanbanColumn';
import { PriorityIndicator } from './components/PriorityIndicator';
import { RecentActivityPanel } from './components/RecentActivityPanel';
import { SearchBar } from './components/SearchBar';
import { ShortcutsModal } from './components/ShortcutsModal';
import { TaskModal } from './components/TaskModal';
import { useKanbanBoard } from './hooks/useKanbanBoard';
import { useRecentSearches } from './hooks/useRecentSearches';
import { useTaskTemplates } from './hooks/useTaskTemplates';
import {
  COLUMNS,
  ColumnId,
  PRIORITY_ORDER,
  Priority,
  Task,
} from './types/kanban';
import {
  addDaysLocalISO,
  getReminderDisplay,
  parseLocalDateTime,
} from './utils/dateUtils';
import { exportBoardToJSON } from './utils/exportBoard';
import { getTagTextColorClass } from './utils/tagUtils';

const THEME_STORAGE_KEY = 'cadence_theme_v1';
const FOCUS_STORAGE_KEY = 'cadence_focus_mode_v1';

function getInitialDarkMode(): boolean {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  } catch {
    return false;
  }
}

function getInitialFocusMode(): boolean {
  try {
    return window.localStorage.getItem(FOCUS_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const {
    tasks,
    columnSorts,
    activities,
    canUndo,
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
  } = useKanbanBoard();

  const {
    templates,
    saveTemplate,
    deleteTemplate,
    restoreDefaultTemplates,
  } = useTaskTemplates();

  const {
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
  } = useRecentSearches();

  const [isDark, setIsDark] = useState<boolean>(getInitialDarkMode);
  const [activeView, setActiveView] = useState<'board' | 'archive'>('board');
  const [isArchiveDragOver, setIsArchiveDragOver] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');
  const [tagFilter, setTagFilter] = useState<string | null>(null);
  const [dueTodayFilter, setDueTodayFilter] = useState(false);

  const [focusedColumnId, setFocusedColumnId] = useState<ColumnId>(ColumnId.Today);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [quickAddColumnId, setQuickAddColumnId] = useState<ColumnId | null>(null);

  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const [isActivityOpen, setIsActivityOpen] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(true);
  const [isFocusMode, setIsFocusMode] = useState<boolean>(getInitialFocusMode);
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(() => new Set());
  const [activeReminderTask, setActiveReminderTask] = useState<Task | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const dismissedRemindersRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      window.localStorage.setItem(
        FOCUS_STORAGE_KEY,
        isFocusMode ? 'true' : 'false'
      );
    } catch {
      // Ignore storage errors
    }
  }, [isFocusMode]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [isDark]);

  // Monitor active task reminders and surface due reminders cleanly
  useEffect(() => {
    const evaluateReminders = () => {
      const nowMs = Date.now();
      const dueTask = tasks.find((task) => {
        if (task.columnId === ColumnId.Done || task.columnId === ColumnId.Archive) {
          return false;
        }
        if (!task.reminder) return false;
        const parsed = parseLocalDateTime(task.reminder);
        if (!parsed || parsed.getTime() > nowMs) return false;
        const key = `${task.id}::${task.reminder}`;
        return !dismissedRemindersRef.current.has(key);
      });

      setActiveReminderTask(dueTask ?? null);
    };

    evaluateReminders();
    const interval = window.setInterval(evaluateReminders, 15_000);
    return () => window.clearInterval(interval);
  }, [tasks]);

  const allTags = useMemo(() => {
    const tagSet = new Set<string>();
    for (const task of tasks) {
      for (const tag of task.tags ?? []) {
        tagSet.add(tag);
      }
    }
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  }, [tasks]);

  const existingTaskIds = useMemo(
    () => new Set(tasks.map((t) => t.id)),
    [tasks]
  );

  const taskMap = useMemo(
    () => new Map(tasks.map((t) => [t.id, t])),
    [tasks]
  );

  const todayISO = addDaysLocalISO(0);
  const isFiltered =
    searchQuery.trim().length > 0 ||
    priorityFilter !== 'all' ||
    tagFilter !== null ||
    dueTodayFilter;

  const filteredTasks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase().replace(/^#/, '');
    return tasks.filter((task) => {
      if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
        return false;
      }
      if (tagFilter !== null && !(task.tags ?? []).includes(tagFilter)) {
        return false;
      }
      if (dueTodayFilter) {
        if (
          !task.dueDate ||
          task.columnId === ColumnId.Done ||
          task.columnId === ColumnId.Archive ||
          task.dueDate > todayISO
        ) {
          return false;
        }
      }
      if (query) {
        const tagText = (task.tags ?? []).join(' ');
        const subtaskText = (task.subtasks ?? []).map((s) => s.title).join(' ');
        const hay = `${task.title} ${task.description} ${task.priority} ${tagText} ${subtaskText}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [tasks, searchQuery, priorityFilter, tagFilter, dueTodayFilter, todayISO]);

  const tasksByColumn = useMemo(() => {
    const grouped: Record<ColumnId, Task[]> = {
      [ColumnId.Backlog]: [],
      [ColumnId.Today]: [],
      [ColumnId.InProgress]: [],
      [ColumnId.Done]: [],
      [ColumnId.Archive]: [],
    };
    for (const task of filteredTasks) {
      grouped[task.columnId]?.push(task);
    }
    return grouped;
  }, [filteredTasks]);

  const totalByColumn = useMemo(() => {
    const counts: Record<ColumnId, number> = {
      [ColumnId.Backlog]: 0,
      [ColumnId.Today]: 0,
      [ColumnId.InProgress]: 0,
      [ColumnId.Done]: 0,
      [ColumnId.Archive]: 0,
    };
    for (const task of tasks) {
      counts[task.columnId] = (counts[task.columnId] ?? 0) + 1;
    }
    return counts;
  }, [tasks]);

  const boardFilteredCount =
    tasksByColumn[ColumnId.Backlog].length +
    tasksByColumn[ColumnId.Today].length +
    tasksByColumn[ColumnId.InProgress].length +
    tasksByColumn[ColumnId.Done].length;

  const boardTotalCount =
    totalByColumn[ColumnId.Backlog] +
    totalByColumn[ColumnId.Today] +
    totalByColumn[ColumnId.InProgress] +
    totalByColumn[ColumnId.Done];

  const validSelectedTaskIds = useMemo(() => {
    const next = new Set<string>();
    for (const id of selectedTaskIds) {
      if (existingTaskIds.has(id)) next.add(id);
    }
    return next;
  }, [selectedTaskIds, existingTaskIds]);

  const activeFocusColumn =
    COLUMNS.find((c) => c.id === focusedColumnId) ?? COLUMNS[1];

  const visibleTaskIds = useMemo(() => {
    if (isFocusMode) {
      return tasksByColumn[activeFocusColumn.id].map((t) => t.id);
    }
    if (activeView === 'archive') {
      return tasksByColumn[ColumnId.Archive].map((t) => t.id);
    }
    return COLUMNS.flatMap((c) => tasksByColumn[c.id].map((t) => t.id));
  }, [isFocusMode, activeFocusColumn.id, activeView, tasksByColumn]);

  const allVisibleSelected =
    visibleTaskIds.length > 0 &&
    visibleTaskIds.every((id) => validSelectedTaskIds.has(id));

  const archivableSelectedCount = useMemo(
    () =>
      tasks.filter(
        (t) =>
          validSelectedTaskIds.has(t.id) && t.columnId !== ColumnId.Archive
      ).length,
    [tasks, validSelectedTaskIds]
  );

  const toggleSelectionMode = useCallback(() => {
    setIsSelectionMode((prev) => {
      const next = !prev;
      if (!next) {
        setSelectedTaskIds(new Set());
      }
      return next;
    });
  }, []);

  const exitSelectionMode = useCallback(() => {
    setIsSelectionMode(false);
    setSelectedTaskIds(new Set());
  }, []);

  const toggleMultiSelectTask = useCallback((taskId: string) => {
    setIsSelectionMode(true);
    setSelectedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) {
        next.delete(taskId);
      } else {
        next.add(taskId);
      }
      return next;
    });
  }, []);

  const toggleSelectTaskGroup = useCallback((taskIds: string[]) => {
    if (taskIds.length === 0) return;
    setSelectedTaskIds((prev) => {
      const allSelected = taskIds.every((id) => prev.has(id));
      const next = new Set(prev);
      if (allSelected) {
        for (const id of taskIds) next.delete(id);
      } else {
        for (const id of taskIds) next.add(id);
      }
      return next;
    });
  }, []);

  const handleBulkDelete = useCallback(() => {
    const ids = Array.from(validSelectedTaskIds);
    if (ids.length === 0) return;
    bulkDeleteTasks(ids);
    exitSelectionMode();
  }, [validSelectedTaskIds, bulkDeleteTasks, exitSelectionMode]);

  const handleBulkArchive = useCallback(() => {
    const ids = Array.from(validSelectedTaskIds);
    if (ids.length === 0) return;
    bulkArchiveTasks(ids);
    exitSelectionMode();
  }, [validSelectedTaskIds, bulkArchiveTasks, exitSelectionMode]);

  const handleBulkChangePriority = useCallback(
    (priority: Priority) => {
      const ids = Array.from(validSelectedTaskIds);
      if (ids.length === 0) return;
      bulkSetPriority(ids, priority);
    },
    [validSelectedTaskIds, bulkSetPriority]
  );

  const handleBulkMoveToColumn = useCallback(
    (columnId: ColumnId) => {
      const ids = Array.from(validSelectedTaskIds);
      if (ids.length === 0) return;
      bulkMoveTasks(ids, columnId);
    },
    [validSelectedTaskIds, bulkMoveTasks]
  );

  const clearAllFilters = useCallback(() => {
    if (searchQuery.trim()) {
      addRecentSearch(searchQuery);
    }
    setSearchQuery('');
    setPriorityFilter('all');
    setTagFilter(null);
    setDueTodayFilter(false);
  }, [searchQuery, addRecentSearch]);

  const toggleFocusMode = useCallback(() => {
    setIsFocusMode((prev) => {
      const next = !prev;
      if (next) {
        setActiveView('board');
        setFocusedColumnId((col) =>
          col === ColumnId.Archive ? ColumnId.Today : col
        );
      }
      return next;
    });
  }, []);

  const handleTagClick = useCallback((tag: string) => {
    setTagFilter((prev) => (prev === tag ? null : tag));
  }, []);

  const handleExportBoard = useCallback(() => {
    const filename = exportBoardToJSON(tasks);
    notify(`Exported ${tasks.length} tasks to ${filename}`);
  }, [tasks, notify]);

  const openCreateModal = useCallback(
    (colId?: ColumnId) => {
      if (colId) setFocusedColumnId(colId);
      setEditingTask(null);
      setIsTaskModalOpen(true);
    },
    []
  );

  const openEditModal = useCallback((task: Task) => {
    setSelectedTaskId(task.id);
    setFocusedColumnId(task.columnId);
    setEditingTask(task);
    setIsTaskModalOpen(true);
  }, []);

  const handleSelectTask = useCallback(
    (taskId: string) => {
      const found = tasks.find((t) => t.id === taskId);
      if (found) {
        setFocusedColumnId(found.columnId);
      }
      setSelectedTaskId(taskId);
    },
    [tasks]
  );

  const handleSelectTaskFromActivity = useCallback(
    (taskId: string) => {
      const found = tasks.find((t) => t.id === taskId);
      setIsActivityOpen(false);
      if (!found) return;
      if (found.columnId === ColumnId.Archive) {
        setIsFocusMode(false);
        setActiveView('archive');
      } else {
        setActiveView('board');
        setFocusedColumnId(found.columnId);
      }
      setSelectedTaskId(found.id);
    },
    [tasks]
  );

  const handleDeleteTask = useCallback(
    (taskId: string) => {
      const target = tasks.find((t) => t.id === taskId);
      if (target && selectedTaskId === taskId) {
        const colTasks = tasksByColumn[target.columnId];
        const idx = colTasks.findIndex((t) => t.id === taskId);
        const fallback = colTasks[idx + 1] ?? colTasks[idx - 1] ?? null;
        setSelectedTaskId(fallback ? fallback.id : null);
      }
      deleteTask(taskId);
    },
    [tasks, tasksByColumn, selectedTaskId, deleteTask]
  );

  const handleDragStartTask = useCallback(
    (e: React.DragEvent<HTMLDivElement>, task: Task) => {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', task.id);
      setDraggingTaskId(task.id);
      setSelectedTaskId(task.id);
    },
    []
  );

  const handleDragEndTask = useCallback(() => {
    setDraggingTaskId(null);
    setIsArchiveDragOver(false);
  }, []);

  const handleArchiveTask = useCallback(
    (taskId: string) => {
      if (selectedTaskId === taskId) {
        const colTasks = tasksByColumn[ColumnId.Done];
        const idx = colTasks.findIndex((t) => t.id === taskId);
        const fallback = colTasks[idx + 1] ?? colTasks[idx - 1] ?? null;
        setSelectedTaskId(fallback ? fallback.id : null);
      }
      archiveTask(taskId);
    },
    [archiveTask, selectedTaskId, tasksByColumn]
  );

  const handleRestoreTask = useCallback(
    (taskId: string, targetColumnId: ColumnId = ColumnId.Done) => {
      if (selectedTaskId === taskId) {
        const archivedTasks = tasksByColumn[ColumnId.Archive];
        const idx = archivedTasks.findIndex((t) => t.id === taskId);
        const fallback = archivedTasks[idx + 1] ?? archivedTasks[idx - 1] ?? null;
        setSelectedTaskId(fallback ? fallback.id : null);
      }
      restoreTask(taskId, targetColumnId);
    },
    [restoreTask, selectedTaskId, tasksByColumn]
  );

  const handleDropInColumn = useCallback(
    (taskId: string, targetColumnId: ColumnId, targetVisibleIndex: number) => {
      setDraggingTaskId(null);
      const visibleColTasks = tasksByColumn[targetColumnId];
      if (!isFiltered) {
        moveTask(taskId, targetColumnId, targetVisibleIndex);
      } else {
        // Translate visible filtered index to full column index
        const allColTasks = tasks.filter(
          (t) => t.columnId === targetColumnId && t.id !== taskId
        );
        if (targetVisibleIndex >= visibleColTasks.length) {
          moveTask(taskId, targetColumnId, allColTasks.length);
        } else {
          const anchor = visibleColTasks[targetVisibleIndex];
          const fullIdx = allColTasks.findIndex((t) => t.id === anchor?.id);
          moveTask(
            taskId,
            targetColumnId,
            fullIdx === -1 ? allColTasks.length : fullIdx
          );
        }
      }
      setFocusedColumnId(targetColumnId);
      setSelectedTaskId(taskId);
    },
    [tasks, tasksByColumn, isFiltered, moveTask]
  );

  // Global keyboard navigation and task shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable;

      // Global Cmd/Ctrl + A selects all visible tasks in selection mode
      if (
        isSelectionMode &&
        (e.metaKey || e.ctrlKey) &&
        e.key.toLowerCase() === 'a' &&
        !isTyping
      ) {
        e.preventDefault();
        setSelectedTaskIds(new Set(visibleTaskIds));
        return;
      }

      // Global Undo with Ctrl/Cmd + Z when not typing
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !isTyping) {
        e.preventDefault();
        undo();
        return;
      }

      if (isTaskModalOpen || isShortcutsOpen) {
        return;
      }

      if (isActivityOpen) {
        if (
          !isTyping &&
          !e.metaKey &&
          !e.ctrlKey &&
          !e.altKey &&
          (e.key === 'y' || e.key === 'Escape')
        ) {
          e.preventDefault();
          setIsActivityOpen(false);
        }
        return;
      }

      // Escape inside search clears/blurs
      if (e.key === 'Escape') {
        if (target === searchInputRef.current) {
          e.preventDefault();
          if (searchQuery) {
            setSearchQuery('');
          } else {
            searchInputRef.current?.blur();
          }
          return;
        }
        if (quickAddColumnId) {
          setQuickAddColumnId(null);
          return;
        }
        if (isSelectionMode) {
          exitSelectionMode();
          return;
        }
        if (selectedTaskId) {
          setSelectedTaskId(null);
          return;
        }
        if (isFocusMode) {
          setIsFocusMode(false);
          return;
        }
        return;
      }

      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      // '?' opens shortcuts modal
      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsOpen(true);
        return;
      }

      // 'm' toggles multi-select mode
      if (e.key === 'm') {
        e.preventDefault();
        toggleSelectionMode();
        return;
      }

      // 'y' toggles Recent Activity panel
      if (e.key === 'y') {
        e.preventDefault();
        setIsActivityOpen(true);
        return;
      }

      // '/' focuses search (exits Focus Mode if hidden)
      if (e.key === '/') {
        e.preventDefault();
        if (isFocusMode) {
          setIsFocusMode(false);
          window.requestAnimationFrame(() => {
            searchInputRef.current?.focus();
            searchInputRef.current?.select();
          });
        } else {
          searchInputRef.current?.focus();
          searchInputRef.current?.select();
        }
        return;
      }

      // 'f' toggles Focus Mode
      if (e.key === 'f') {
        e.preventDefault();
        toggleFocusMode();
        return;
      }

      // 'c' opens inline quick-add in active column
      if (e.key === 'c') {
        e.preventDefault();
        setActiveView('board');
        setQuickAddColumnId(
          focusedColumnId === ColumnId.Archive ? ColumnId.Today : focusedColumnId
        );
        return;
      }

      // 'n' opens full new task modal
      if (e.key === 'n') {
        e.preventDefault();
        openCreateModal(
          focusedColumnId === ColumnId.Archive ? ColumnId.Today : focusedColumnId
        );
        return;
      }

      // 'z' undoes last change
      if (e.key === 'z') {
        e.preventDefault();
        if (canUndo) undo();
        return;
      }

      // 'a' toggles analytics dashboard section (exiting Focus Mode if active)
      if (e.key === 'a') {
        e.preventDefault();
        if (isFocusMode) {
          setIsFocusMode(false);
          setShowAnalytics(true);
        } else {
          setShowAnalytics((prev) => !prev);
        }
        return;
      }

      // 'v' or '5' toggles Archive view
      if (e.key === 'v' || e.key === '5') {
        e.preventDefault();
        setIsFocusMode(false);
        setActiveView((prev) => {
          const next = prev === 'board' ? 'archive' : 'board';
          if (next === 'archive') {
            setSelectedTaskId(tasksByColumn[ColumnId.Archive][0]?.id ?? null);
          } else {
            const targetCol =
              focusedColumnId === ColumnId.Archive ? ColumnId.Today : focusedColumnId;
            setFocusedColumnId(targetCol);
            setSelectedTaskId(tasksByColumn[targetCol][0]?.id ?? null);
          }
          return next;
        });
        return;
      }

      // '1'-'4' jumps to board column
      if (['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        const col = COLUMNS[Number(e.key) - 1];
        if (col) {
          setActiveView('board');
          setFocusedColumnId(col.id);
          const colTasks = tasksByColumn[col.id];
          setSelectedTaskId(colTasks[0]?.id ?? null);
        }
        return;
      }

      const selectedTask = selectedTaskId
        ? tasks.find((t) => t.id === selectedTaskId) ?? null
        : null;

      // 's' cycles column sort (Manual -> Due date -> Priority -> Manual)
      if (e.key === 's') {
        e.preventDefault();
        const targetCol =
          activeView === 'archive'
            ? ColumnId.Archive
            : selectedTask && selectedTask.columnId !== ColumnId.Archive
            ? selectedTask.columnId
            : focusedColumnId === ColumnId.Archive
            ? ColumnId.Today
            : focusedColumnId;
        cycleColumnSort(targetCol);
        return;
      }

      // Dedicated keyboard handling when viewing Archive
      if (activeView === 'archive') {
        const archiveTasks = tasksByColumn[ColumnId.Archive];
        const currentArchiveIdx = selectedTask
          ? archiveTasks.findIndex((t) => t.id === selectedTask.id)
          : -1;

        if (e.key === 'ArrowDown' || e.key === 'j') {
          e.preventDefault();
          if (archiveTasks.length === 0) return;
          const nextIdx =
            currentArchiveIdx === -1
              ? 0
              : Math.min(archiveTasks.length - 1, currentArchiveIdx + 1);
          setSelectedTaskId(archiveTasks[nextIdx].id);
          return;
        }

        if (e.key === 'ArrowUp' || e.key === 'k') {
          e.preventDefault();
          if (archiveTasks.length === 0) return;
          const prevIdx =
            currentArchiveIdx === -1
              ? archiveTasks.length - 1
              : Math.max(0, currentArchiveIdx - 1);
          setSelectedTaskId(archiveTasks[prevIdx].id);
          return;
        }

        if (selectedTask && selectedTask.columnId === ColumnId.Archive) {
          if (e.key === 'r') {
            e.preventDefault();
            handleRestoreTask(selectedTask.id, ColumnId.Done);
            return;
          }
          if (e.key === 'e' || e.key === 'Enter') {
            e.preventDefault();
            openEditModal(selectedTask);
            return;
          }
          if (e.key === 'p') {
            e.preventDefault();
            cycleTaskPriority(selectedTask.id);
            return;
          }
          if (e.key === 'Backspace' || e.key === 'Delete') {
            e.preventDefault();
            handleDeleteTask(selectedTask.id);
            return;
          }
        }
        return;
      }

      const activeColId =
        selectedTask && selectedTask.columnId !== ColumnId.Archive
          ? selectedTask.columnId
          : focusedColumnId === ColumnId.Archive
          ? ColumnId.Today
          : focusedColumnId;
      const activeColIdx = COLUMNS.findIndex((c) => c.id === activeColId);
      const colTasks = tasksByColumn[activeColId];
      const currentTaskIdx = selectedTask
        ? colTasks.findIndex((t) => t.id === selectedTask.id)
        : -1;

      // Move task across columns: Shift + ArrowLeft/ArrowRight or '[' / ']'
      if (
        selectedTask &&
        ((e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) ||
          e.key === '[' ||
          e.key === ']')
      ) {
        e.preventDefault();
        const delta = e.key === 'ArrowLeft' || e.key === '[' ? -1 : 1;
        const nextCol = COLUMNS[activeColIdx + delta];
        if (nextCol) {
          const targetColTasks = tasksByColumn[nextCol.id];
          const nextIdx = Math.min(Math.max(0, currentTaskIdx), targetColTasks.length);
          moveTask(selectedTask.id, nextCol.id, nextIdx);
          setFocusedColumnId(nextCol.id);
        }
        return;
      }

      // Reorder task within column: Shift + ArrowUp/ArrowDown
      if (selectedTask && e.shiftKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        moveTaskStepInColumn(selectedTask.id, e.key === 'ArrowUp' ? -1 : 1);
        return;
      }

      // Vertical navigation within column: ArrowUp/ArrowDown or k/j
      if (e.key === 'ArrowDown' || e.key === 'j') {
        e.preventDefault();
        if (colTasks.length === 0) return;
        const nextIdx =
          currentTaskIdx === -1 ? 0 : Math.min(colTasks.length - 1, currentTaskIdx + 1);
        setSelectedTaskId(colTasks[nextIdx].id);
        setFocusedColumnId(activeColId);
        return;
      }

      if (e.key === 'ArrowUp' || e.key === 'k') {
        e.preventDefault();
        if (colTasks.length === 0) return;
        const prevIdx =
          currentTaskIdx === -1 ? colTasks.length - 1 : Math.max(0, currentTaskIdx - 1);
        setSelectedTaskId(colTasks[prevIdx].id);
        setFocusedColumnId(activeColId);
        return;
      }

      // Horizontal navigation across columns: ArrowLeft/ArrowRight or h/l
      if (e.key === 'ArrowLeft' || e.key === 'h' || e.key === 'ArrowRight' || e.key === 'l') {
        e.preventDefault();
        const delta = e.key === 'ArrowLeft' || e.key === 'h' ? -1 : 1;
        const nextCol = COLUMNS[activeColIdx + delta];
        if (!nextCol) return;
        setFocusedColumnId(nextCol.id);
        const nextTasks = tasksByColumn[nextCol.id];
        if (nextTasks.length > 0) {
          const clampedIdx =
            currentTaskIdx === -1 ? 0 : Math.min(currentTaskIdx, nextTasks.length - 1);
          setSelectedTaskId(nextTasks[clampedIdx].id);
        } else {
          setSelectedTaskId(null);
        }
        return;
      }

      // Selected task actions
      if (selectedTask) {
        if (e.key === 'x') {
          e.preventDefault();
          handleArchiveTask(selectedTask.id);
          return;
        }
        if (e.key === 'e' || e.key === 'Enter') {
          e.preventDefault();
          openEditModal(selectedTask);
          return;
        }
        if (e.key === 'p') {
          e.preventDefault();
          cycleTaskPriority(selectedTask.id);
          return;
        }
        if (e.key === 'Backspace' || e.key === 'Delete') {
          e.preventDefault();
          handleDeleteTask(selectedTask.id);
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    activeView,
    canUndo,
    cycleColumnSort,
    cycleTaskPriority,
    exitSelectionMode,
    focusedColumnId,
    handleArchiveTask,
    handleDeleteTask,
    handleRestoreTask,
    isActivityOpen,
    isFocusMode,
    isSelectionMode,
    isShortcutsOpen,
    isTaskModalOpen,
    moveTask,
    moveTaskStepInColumn,
    openCreateModal,
    openEditModal,
    quickAddColumnId,
    searchQuery,
    selectedTaskId,
    tasks,
    tasksByColumn,
    toggleFocusMode,
    toggleSelectionMode,
    undo,
    visibleTaskIds,
  ]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 transition-colors duration-150 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar */}
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-8 px-6 py-3.5">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              Cadence
            </span>
            <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
              /
            </span>
            <span className="text-sm font-medium text-slate-500 dark:text-slate-400">
              Product Board
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsActivityOpen((prev) => !prev)}
              aria-expanded={isActivityOpen}
              title="Recent Activity (Y)"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                isActivityOpen
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Activity</span>
              <kbd className="hidden sm:inline font-mono text-[11px] text-slate-400">Y</kbd>
            </button>

            <button
              type="button"
              onClick={() => setIsShortcutsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Shortcuts</span>
              <kbd className="hidden sm:inline font-mono text-[11px] text-slate-400">?</kbd>
            </button>

            <button
              type="button"
              onClick={() => openCreateModal(focusedColumnId)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-indigo-700 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-600"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>New Task</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Filter & Search Toolbar (hidden in Focus Mode) */}
      {!isFocusMode && (
        <div className="border-b border-slate-200/80 bg-white/70 dark:border-slate-800/80 dark:bg-slate-900/50">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-6 py-3">
          {/* Search Input + Recent Searches Dropdown + Live Count */}
          <div className="flex flex-1 items-center gap-3 min-w-[240px] max-w-md">
            <SearchBar
              inputRef={searchInputRef}
              value={searchQuery}
              onChange={setSearchQuery}
              recentSearches={recentSearches}
              onCommitSearch={addRecentSearch}
              onRemoveRecent={removeRecentSearch}
              onClearRecent={clearRecentSearches}
            />

            <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap shrink-0 dark:text-slate-400">
              {activeView === 'archive'
                ? isFiltered
                  ? `${tasksByColumn[ColumnId.Archive].length} of ${totalByColumn[ColumnId.Archive]} archived`
                  : `${totalByColumn[ColumnId.Archive]} archived`
                : isFiltered
                ? `${boardFilteredCount} of ${boardTotalCount} tasks`
                : `${boardTotalCount} tasks`}
            </span>
          </div>

          {/* Priority & Due Date Filters + View Switcher + Theme Toggle */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div
              role="group"
              aria-label="Filter by priority"
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950"
            >
              <button
                type="button"
                onClick={() => setPriorityFilter('all')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  priorityFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                All
              </button>
              {PRIORITY_ORDER.map((p) => {
                const active = priorityFilter === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriorityFilter(active ? 'all' : p)}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white shadow-xs dark:bg-slate-800'
                        : 'opacity-75 hover:opacity-100'
                    }`}
                  >
                    <PriorityIndicator priority={p} />
                  </button>
                );
              })}
            </div>

            {activeView === 'board' && (
              <button
                type="button"
                onClick={() => setDueTodayFilter((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  dueTodayFilter
                    ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                Due today & overdue
              </button>
            )}

            {isFiltered && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="px-2 py-1.5 text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 dark:text-indigo-400 dark:hover:text-indigo-300"
              >
                Reset
              </button>
            )}

            {/* Board / Archive View Switcher (Archive tab also accepts drops) */}
            <div
              role="group"
              aria-label="Workspace view"
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-950"
            >
              <button
                type="button"
                onClick={() => setActiveView('board')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  activeView === 'board'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Board</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveView('archive')}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  setIsArchiveDragOver(true);
                }}
                onDragLeave={() => setIsArchiveDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsArchiveDragOver(false);
                  const taskId = e.dataTransfer.getData('text/plain') || draggingTaskId;
                  setDraggingTaskId(null);
                  if (taskId) {
                    handleArchiveTask(taskId);
                  }
                }}
                title="View Archive column (V or 5) · Drop tasks here to archive"
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  isArchiveDragOver
                    ? 'bg-indigo-600 text-white shadow-xs dark:bg-indigo-500'
                    : activeView === 'archive'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                    : draggingTaskId
                    ? 'border border-dashed border-indigo-400 text-indigo-600 dark:border-indigo-500 dark:text-indigo-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isArchiveDragOver ? 'Drop to Archive' : 'Archive'}</span>
                <span className="font-mono text-[11px] opacity-75 tabular-nums">
                  {totalByColumn[ColumnId.Archive]}
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowAnalytics((v) => !v)}
              aria-expanded={showAnalytics}
              title="Toggle analytics overview (A)"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                showAnalytics
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Overview</span>
            </button>

            <button
              type="button"
              onClick={toggleSelectionMode}
              aria-pressed={isSelectionMode}
              title="Toggle multi-select mode (M)"
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                isSelectionMode
                  ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              }`}
            >
              <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Select</span>
            </button>

            <button
              type="button"
              onClick={toggleFocusMode}
              aria-pressed={isFocusMode}
              title="Focus Mode — show only active column (F)"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Focus Mode</span>
            </button>

            <button
              type="button"
              onClick={handleExportBoard}
              title="Export board data as JSON"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
              title={isDark ? 'Light theme' : 'Dark theme'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Custom Labels Filter Row */}
        {allTags.length > 0 && (
          <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto border-t border-slate-200/70 px-6 py-2 dark:border-slate-800/70">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 whitespace-nowrap shrink-0 dark:text-slate-400">
              <Tag className="h-3 w-3" aria-hidden="true" />
              <span>Labels</span>
            </span>
            <div
              role="group"
              aria-label="Filter by label"
              className="flex items-center gap-1"
            >
              <button
                type="button"
                onClick={() => setTagFilter(null)}
                className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  tagFilter === null
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'
                }`}
              >
                All
              </button>
              {allTags.map((tag) => {
                const active = tagFilter === tag;
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleTagClick(tag)}
                    className={`rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                      active
                        ? 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-300 dark:bg-indigo-950/70 dark:text-indigo-300 dark:ring-indigo-700'
                        : `${getTagTextColorClass(
                            tag
                          )} hover:bg-slate-100 dark:hover:bg-slate-800`
                    }`}
                  >
                    #{tag}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        </div>
      )}

      {/* Main Board Canvas */}
      <main
        className={`mx-auto max-w-[1440px] px-6 py-5 ${
          isSelectionMode ? 'pb-24' : ''
        }`}
      >
        {!isFocusMode && showAnalytics && (
          <BoardAnalytics
            tasks={isFiltered ? filteredTasks : tasks}
            isDark={isDark}
          />
        )}

        {isFocusMode ? (
          <div className="mx-auto max-w-2xl py-2">
            {/* Minimal Focus Mode Control Strip */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div
                role="group"
                aria-label="Select active column"
                className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-100/80 p-1 dark:border-slate-800 dark:bg-slate-900"
              >
                {COLUMNS.map((col) => {
                  const active = activeFocusColumn.id === col.id;
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => {
                        setFocusedColumnId(col.id);
                        setSelectedTaskId(tasksByColumn[col.id][0]?.id ?? null);
                      }}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                        active
                          ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      <span>{col.title}</span>
                      <span className="font-mono text-[11px] opacity-70 tabular-nums">
                        {tasksByColumn[col.id].length}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isFiltered && (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="px-2 py-1 text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 dark:text-indigo-400 dark:hover:text-indigo-300"
                  >
                    Clear filters
                  </button>
                )}
                <button
                  type="button"
                  onClick={toggleSelectionMode}
                  aria-pressed={isSelectionMode}
                  title="Toggle multi-select mode (M)"
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                    isSelectionMode
                      ? 'border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Select</span>
                </button>
                <button
                  type="button"
                  onClick={toggleFocusMode}
                  aria-pressed={true}
                  title="Exit Focus Mode (F or Esc)"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
                >
                  <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Exit Focus</span>
                  <kbd className="font-mono text-[10px] opacity-75">F</kbd>
                </button>
              </div>
            </div>

            <KanbanColumn
              key={activeFocusColumn.id}
              column={activeFocusColumn}
              tasks={tasksByColumn[activeFocusColumn.id]}
              taskMap={taskMap}
              totalColumnCount={totalByColumn[activeFocusColumn.id]}
              doneTaskCount={totalByColumn[ColumnId.Done]}
              totalActiveTasks={boardTotalCount}
              isColumnFocused={true}
              isFiltered={isFiltered}
              sortBy={columnSorts[activeFocusColumn.id] ?? 'manual'}
              selectedTaskId={selectedTaskId}
              draggingTaskId={draggingTaskId}
              isSelectionMode={isSelectionMode}
              selectedTaskIds={validSelectedTaskIds}
              activeTagFilter={tagFilter}
              isQuickAddOpen={quickAddColumnId === activeFocusColumn.id}
              onSortChange={sortColumn}
              onOpenQuickAdd={(colId) => {
                setFocusedColumnId(colId);
                setQuickAddColumnId(colId);
              }}
              onCloseQuickAdd={() => setQuickAddColumnId(null)}
              onCreateTask={(input) => {
                const created = addTask(input);
                setSelectedTaskId(created.id);
              }}
              onSelectTask={handleSelectTask}
              onToggleMultiSelect={toggleMultiSelectTask}
              onSelectColumnTasks={toggleSelectTaskGroup}
              onFocusColumn={(colId) => setFocusedColumnId(colId)}
              onEditTask={openEditModal}
              onDeleteTask={handleDeleteTask}
              onArchiveTask={
                activeFocusColumn.id === ColumnId.Done
                  ? handleArchiveTask
                  : undefined
              }
              onArchiveCompleted={
                activeFocusColumn.id === ColumnId.Done
                  ? archiveCompletedTasks
                  : undefined
              }
              onTagClick={handleTagClick}
              onCyclePriority={cycleTaskPriority}
              onDragStartTask={handleDragStartTask}
              onDragEndTask={handleDragEndTask}
              onDropInColumn={handleDropInColumn}
            />
          </div>
        ) : activeView === 'board' ? (
          <>
            {isFiltered && boardFilteredCount === 0 && (
              <div className="mb-4 flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm dark:border-slate-800 dark:bg-slate-900">
                <p className="text-slate-600 dark:text-slate-300">
                  No active board tasks match your search or filter criteria.
                </p>
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  Clear filters
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              {COLUMNS.map((col) => (
                <KanbanColumn
                  key={col.id}
                  column={col}
                  tasks={tasksByColumn[col.id]}
                  taskMap={taskMap}
                  totalColumnCount={totalByColumn[col.id]}
                  doneTaskCount={totalByColumn[ColumnId.Done]}
                  totalActiveTasks={boardTotalCount}
                  isColumnFocused={focusedColumnId === col.id}
                  isFiltered={isFiltered}
                  sortBy={columnSorts[col.id] ?? 'manual'}
                  selectedTaskId={selectedTaskId}
                  draggingTaskId={draggingTaskId}
                  isSelectionMode={isSelectionMode}
                  selectedTaskIds={validSelectedTaskIds}
                  activeTagFilter={tagFilter}
                  isQuickAddOpen={quickAddColumnId === col.id}
                  onSortChange={sortColumn}
                  onOpenQuickAdd={(colId) => {
                    setFocusedColumnId(colId);
                    setQuickAddColumnId(colId);
                  }}
                  onCloseQuickAdd={() => setQuickAddColumnId(null)}
                  onCreateTask={(input) => {
                    const created = addTask(input);
                    setSelectedTaskId(created.id);
                  }}
                  onSelectTask={handleSelectTask}
                  onToggleMultiSelect={toggleMultiSelectTask}
                  onSelectColumnTasks={toggleSelectTaskGroup}
                  onFocusColumn={(colId) => setFocusedColumnId(colId)}
                  onEditTask={openEditModal}
                  onDeleteTask={handleDeleteTask}
                  onArchiveTask={
                    col.id === ColumnId.Done ? handleArchiveTask : undefined
                  }
                  onArchiveCompleted={
                    col.id === ColumnId.Done ? archiveCompletedTasks : undefined
                  }
                  onTagClick={handleTagClick}
                  onCyclePriority={cycleTaskPriority}
                  onDragStartTask={handleDragStartTask}
                  onDragEndTask={handleDragEndTask}
                  onDropInColumn={handleDropInColumn}
                />
              ))}
            </div>
          </>
        ) : (
          <ArchiveView
            tasks={tasksByColumn[ColumnId.Archive]}
            taskMap={taskMap}
            totalArchivedCount={totalByColumn[ColumnId.Archive]}
            isFiltered={isFiltered}
            sortBy={columnSorts[ColumnId.Archive] ?? 'manual'}
            selectedTaskId={selectedTaskId}
            draggingTaskId={draggingTaskId}
            isSelectionMode={isSelectionMode}
            selectedTaskIds={validSelectedTaskIds}
            activeTagFilter={tagFilter}
            onSelectTask={handleSelectTask}
            onToggleMultiSelect={toggleMultiSelectTask}
            onSelectColumnTasks={toggleSelectTaskGroup}
            onEditTask={openEditModal}
            onDeleteTask={handleDeleteTask}
            onRestoreTask={handleRestoreTask}
            onTagClick={handleTagClick}
            onCyclePriority={cycleTaskPriority}
            onClearArchive={clearArchive}
            onSortChange={(nextSort) => sortColumn(ColumnId.Archive, nextSort)}
            onBackToBoard={() => setActiveView('board')}
            onDragStartTask={handleDragStartTask}
            onDragEndTask={handleDragEndTask}
          />
        )}

        {/* Quiet keyboard hint line */}
        <div
          className={`mt-5 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400 ${
            isFocusMode ? 'mx-auto max-w-2xl' : ''
          }`}
        >
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">↑↓←→</kbd> navigate
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">Shift + ←→</kbd> move column
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">C</kbd> quick add
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">S</kbd> sort column
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">F</kbd>{' '}
              {isFocusMode ? 'exit focus' : 'focus mode'}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">M</kbd> select
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">Y</kbd> activity
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <kbd className="font-mono text-slate-700 dark:text-slate-300">?</kbd> all shortcuts
            </span>
          </p>
        </div>
      </main>

      {/* Active Reminder Alert */}
      {activeReminderTask && (
        <div
          role="alert"
          className="fixed bottom-5 left-5 z-40 flex max-w-sm items-start gap-3 rounded-xl border border-amber-300 bg-white p-3.5 text-xs shadow-lg dark:border-amber-700/80 dark:bg-slate-900"
        >
          <BellRing
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <p className="font-display font-semibold text-slate-900 dark:text-slate-100">
              Task Reminder
            </p>
            <p className="mt-0.5 truncate font-medium text-slate-700 dark:text-slate-200">
              {activeReminderTask.title}
            </p>
            {activeReminderTask.reminder && (
              <p className="mt-0.5 font-mono text-[11px] text-amber-700 tabular-nums dark:text-amber-400">
                {getReminderDisplay(activeReminderTask.reminder, false)?.label}
              </p>
            )}
            <div className="mt-2.5 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const key = `${activeReminderTask.id}::${activeReminderTask.reminder}`;
                  dismissedRemindersRef.current.add(key);
                  setActiveView('board');
                  openEditModal(activeReminderTask);
                  setActiveReminderTask(null);
                }}
                className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
              >
                Open
              </button>
              <button
                type="button"
                onClick={() => {
                  snoozeTaskReminder(activeReminderTask.id, 15);
                  setActiveReminderTask(null);
                }}
                className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Snooze 15m
              </button>
              <button
                type="button"
                onClick={() => {
                  const key = `${activeReminderTask.id}::${activeReminderTask.reminder}`;
                  dismissedRemindersRef.current.add(key);
                  setActiveReminderTask(null);
                }}
                className="px-1.5 py-1 text-[11px] text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-200"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Notification / Undo Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-800 shadow-lg dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        >
          <span>{toast.message}</span>
          {toast.undoable && canUndo && (
            <button
              type="button"
              onClick={undo}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Undo</span>
            </button>
          )}
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="rounded p-0.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Create / Edit Task Modal */}
      <TaskModal
        isOpen={isTaskModalOpen}
        task={editingTask}
        defaultColumnId={
          focusedColumnId === ColumnId.Archive ? ColumnId.Today : focusedColumnId
        }
        availableTags={allTags}
        allTasks={tasks}
        templates={templates}
        onSaveTemplate={(tplInput) => {
          const saved = saveTemplate(tplInput);
          notify(`Saved template "${saved.name}"`);
          return saved;
        }}
        onDeleteTemplate={(tplId) => {
          const target = templates.find((t) => t.id === tplId);
          deleteTemplate(tplId);
          if (target) {
            notify(`Removed template "${target.name}"`);
          }
        }}
        onRestoreDefaultTemplates={() => {
          restoreDefaultTemplates();
          notify('Restored default task templates');
        }}
        onClose={() => setIsTaskModalOpen(false)}
        onSave={(data) => {
          if (editingTask) {
            updateTask(editingTask.id, data);
            setSelectedTaskId(editingTask.id);
            setFocusedColumnId(data.columnId);
            if (data.columnId === ColumnId.Archive) {
              setActiveView('archive');
            } else if (activeView === 'archive') {
              setActiveView('board');
            }
          } else {
            const created = addTask(data);
            setSelectedTaskId(created.id);
            setFocusedColumnId(created.columnId);
            if (created.columnId !== ColumnId.Archive) {
              setActiveView('board');
            }
          }
        }}
        onDelete={handleDeleteTask}
      />

      {/* Recent Activity Slide-Over Panel */}
      <RecentActivityPanel
        isOpen={isActivityOpen}
        activities={activities}
        existingTaskIds={existingTaskIds}
        onClose={() => setIsActivityOpen(false)}
        onSelectTask={handleSelectTaskFromActivity}
        onClearActivities={clearActivities}
      />

      {/* Floating Bulk Action Bar (Selection Mode) */}
      {isSelectionMode && (
        <BulkActionBar
          selectedCount={validSelectedTaskIds.size}
          visibleCount={visibleTaskIds.length}
          archivableCount={archivableSelectedCount}
          allVisibleSelected={allVisibleSelected}
          onToggleSelectAllVisible={() => toggleSelectTaskGroup(visibleTaskIds)}
          onClearSelection={() => setSelectedTaskIds(new Set())}
          onBulkChangePriority={handleBulkChangePriority}
          onBulkMoveToColumn={handleBulkMoveToColumn}
          onBulkArchive={handleBulkArchive}
          onBulkDelete={handleBulkDelete}
          onExitSelectionMode={exitSelectionMode}
        />
      )}

      {/* Keyboard Shortcuts Reference Modal */}
      <ShortcutsModal
        isOpen={isShortcutsOpen}
        onClose={() => setIsShortcutsOpen(false)}
      />
    </div>
  );
}
