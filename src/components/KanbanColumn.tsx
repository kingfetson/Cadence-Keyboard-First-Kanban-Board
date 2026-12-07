import React, { useState } from 'react';
import { Archive, Plus } from 'lucide-react';
import {
  ColumnDefinition,
  ColumnId,
  ColumnSortOption,
  Priority,
  RecurrenceFrequency,
  Task,
} from '../types/kanban';
import { ColumnSortMenu } from './ColumnSortMenu';
import { QuickAddCard } from './QuickAddCard';
import { TaskCard } from './TaskCard';

interface KanbanColumnProps {
  column: ColumnDefinition;
  tasks: Task[];
  taskMap?: Map<string, Task>;
  totalColumnCount: number;
  doneTaskCount: number;
  totalActiveTasks: number;
  isColumnFocused: boolean;
  isFiltered: boolean;
  sortBy: ColumnSortOption;
  selectedTaskId: string | null;
  draggingTaskId: string | null;
  isSelectionMode?: boolean;
  selectedTaskIds?: Set<string>;
  activeTagFilter?: string | null;
  isQuickAddOpen: boolean;
  onSortChange: (columnId: ColumnId, sortBy: ColumnSortOption) => void;
  onOpenQuickAdd: (columnId: ColumnId) => void;
  onCloseQuickAdd: () => void;
  onCreateTask: (input: {
    title: string;
    columnId: ColumnId;
    priority: Priority;
    tags?: string[];
    dueDate: string | null;
    reminder?: string | null;
    recurrence?: RecurrenceFrequency | null;
  }) => void;
  onSelectTask: (taskId: string) => void;
  onToggleMultiSelect?: (taskId: string) => void;
  onSelectColumnTasks?: (taskIds: string[]) => void;
  onFocusColumn: (columnId: ColumnId) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onArchiveTask?: (taskId: string) => void;
  onArchiveCompleted?: () => void;
  onTagClick?: (tag: string) => void;
  onCyclePriority: (taskId: string) => void;
  onDragStartTask: (e: React.DragEvent<HTMLDivElement>, task: Task) => void;
  onDragEndTask: () => void;
  onDropInColumn: (taskId: string, targetColumnId: ColumnId, targetIndex: number) => void;
}

export function KanbanColumn({
  column,
  tasks,
  taskMap,
  totalColumnCount,
  doneTaskCount,
  totalActiveTasks,
  isColumnFocused,
  isFiltered,
  sortBy,
  selectedTaskId,
  draggingTaskId,
  isSelectionMode = false,
  selectedTaskIds,
  activeTagFilter,
  isQuickAddOpen,
  onSortChange,
  onOpenQuickAdd,
  onCloseQuickAdd,
  onCreateTask,
  onSelectTask,
  onToggleMultiSelect,
  onSelectColumnTasks,
  onFocusColumn,
  onEditTask,
  onDeleteTask,
  onArchiveTask,
  onArchiveCompleted,
  onTagClick,
  onCyclePriority,
  onDragStartTask,
  onDragEndTask,
  onDropInColumn,
}: KanbanColumnProps) {
  const [dropIndex, setDropIndex] = useState<number | null>(null);
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const completionPercentage =
    totalActiveTasks > 0 ? Math.round((doneTaskCount / totalActiveTasks) * 100) : 0;
  const columnTaskIds = tasks.map((t) => t.id);
  const allColumnSelected =
    columnTaskIds.length > 0 &&
    columnTaskIds.every((id) => selectedTaskIds?.has(id));

  const handleDragOverColumn = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDraggingOver) setIsDraggingOver(true);
    if (tasks.length === 0) {
      setDropIndex(0);
    }
  };

  const handleDragOverCard = (e: React.DragEvent<HTMLDivElement>, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const midY = rect.top + rect.height / 2;
    const nextIdx = e.clientY < midY ? index : index + 1;
    setIsDraggingOver(true);
    setDropIndex(nextIdx);
  };

  const handleDragLeaveColumn = (e: React.DragEvent<HTMLDivElement>) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
      setIsDraggingOver(false);
      setDropIndex(null);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const taskId = e.dataTransfer.getData('text/plain') || draggingTaskId;
    const targetIdx = dropIndex ?? tasks.length;
    setIsDraggingOver(false);
    setDropIndex(null);
    if (taskId) {
      onDropInColumn(taskId, column.id, targetIdx);
    }
  };

  return (
    <section
      aria-label={`${column.title} column, ${tasks.length} tasks`}
      onClick={() => onFocusColumn(column.id)}
      onDragOver={handleDragOverColumn}
      onDragLeave={handleDragLeaveColumn}
      onDrop={handleDrop}
      className={`flex min-h-[420px] flex-col rounded-xl border transition-colors duration-150 ${
        isDraggingOver
          ? 'border-indigo-400 bg-indigo-50/40 dark:border-indigo-500/70 dark:bg-indigo-950/20'
          : isColumnFocused
          ? 'border-slate-300 bg-slate-100/70 dark:border-slate-700 dark:bg-slate-900/70'
          : 'border-slate-200 bg-slate-100/50 dark:border-slate-800/80 dark:bg-slate-900/40'
      }`}
    >
      {/* Column Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800/80">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-sm font-semibold tracking-tight text-slate-900 truncate dark:text-slate-100">
            {column.title}
          </h2>
          <span className="font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {isFiltered && tasks.length !== totalColumnCount
              ? `${tasks.length}/${totalColumnCount}`
              : tasks.length}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {isSelectionMode && columnTaskIds.length > 0 && onSelectColumnTasks && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectColumnTasks(columnTaskIds);
              }}
              className="rounded-md px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-indigo-400 dark:hover:bg-slate-800"
            >
              {allColumnSelected ? 'Deselect' : 'Select all'}
            </button>
          )}
          {!isSelectionMode &&
            column.id === ColumnId.Done &&
            totalColumnCount > 0 &&
            onArchiveCompleted && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onArchiveCompleted();
                }}
                title="Move all Done tasks to Archive"
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 transition-colors hover:bg-white hover:text-indigo-600 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Archive</span>
              </button>
            )}
          <ColumnSortMenu
            columnTitle={column.title}
            sortBy={sortBy}
            onChangeSort={(nextSort) => onSortChange(column.id, nextSort)}
          />
          <kbd
            title={`Press ${column.shortcutNumber} to jump to ${column.title}`}
            className="hidden sm:inline-flex h-5 min-w-5 items-center justify-center rounded border border-slate-200 bg-white px-1 font-mono text-[11px] text-slate-400 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400"
          >
            {column.shortcutNumber}
          </kbd>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenQuickAdd(column.id);
            }}
            aria-label={`Add task to ${column.title}`}
            title={`Add task to ${column.title} (C)`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-500 transition-colors hover:bg-white hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Column Body */}
      <div className="flex flex-1 flex-col gap-2.5 p-3">
        {isQuickAddOpen && (
          <QuickAddCard
            columnId={column.id}
            columnTitle={column.title}
            onCreate={onCreateTask}
            onClose={onCloseQuickAdd}
          />
        )}

        {tasks.length === 0 && !isQuickAddOpen ? (
          <div
            className={`flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed px-4 py-8 text-center transition-colors ${
              isDraggingOver
                ? 'border-indigo-400 bg-indigo-50/50 dark:border-indigo-500 dark:bg-indigo-950/30'
                : 'border-slate-200 dark:border-slate-800'
            }`}
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {isFiltered ? 'No matching tasks' : `No tasks in ${column.title}`}
            </p>
            {!isFiltered && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenQuickAdd(column.id);
                }}
                className="mt-2.5 inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add task</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-col gap-2.5">
            {tasks.map((task, idx) => (
              <div
                key={task.id}
                onDragOver={(e) => handleDragOverCard(e, idx)}
                className="relative"
              >
                {isDraggingOver && dropIndex === idx && (
                  <div
                    aria-hidden="true"
                    className="mb-2 h-0.5 w-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                  />
                )}
                <TaskCard
                  task={task}
                  taskMap={taskMap}
                  isSelected={selectedTaskId === task.id}
                  isDragging={draggingTaskId === task.id}
                  isSelectionMode={isSelectionMode}
                  isMultiSelected={selectedTaskIds?.has(task.id) ?? false}
                  activeTagFilter={activeTagFilter}
                  onSelect={onSelectTask}
                  onToggleMultiSelect={onToggleMultiSelect}
                  onEdit={onEditTask}
                  onDelete={onDeleteTask}
                  onArchive={onArchiveTask}
                  onTagClick={onTagClick}
                  onCyclePriority={onCyclePriority}
                  onDragStart={onDragStartTask}
                  onDragEnd={onDragEndTask}
                />
              </div>
            ))}
            {isDraggingOver && dropIndex !== null && dropIndex >= tasks.length && (
              <div
                aria-hidden="true"
                className="mt-1 h-0.5 w-full rounded-full bg-indigo-600 dark:bg-indigo-400"
              />
            )}
          </div>
        )}
      </div>

      {/* Column Footer Progress Bar */}
      <div className="mt-auto border-t border-slate-200/80 px-4 py-2.5 dark:border-slate-800/80">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-[11px]">
          <span className="font-medium text-slate-500 dark:text-slate-400">
            Completed
          </span>
          <span className="font-mono text-slate-600 tabular-nums dark:text-slate-300">
            {doneTaskCount}/{totalActiveTasks} · {completionPercentage}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-label={`Completed tasks ratio in ${column.title}`}
          aria-valuenow={completionPercentage}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800"
        >
          <div
            className="h-full w-full origin-left rounded-full bg-emerald-600 transition-transform duration-200 ease-out dark:bg-emerald-500"
            style={{ transform: `scaleX(${completionPercentage / 100})` }}
          />
        </div>
      </div>
    </section>
  );
}
