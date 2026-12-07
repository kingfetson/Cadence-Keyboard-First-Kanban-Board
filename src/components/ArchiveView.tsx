import React from 'react';
import { Archive, ArrowLeft, Trash2 } from 'lucide-react';
import { ColumnId, ColumnSortOption, Task } from '../types/kanban';
import { ColumnSortMenu } from './ColumnSortMenu';
import { TaskCard } from './TaskCard';

interface ArchiveViewProps {
  tasks: Task[];
  taskMap?: Map<string, Task>;
  totalArchivedCount: number;
  isFiltered: boolean;
  sortBy: ColumnSortOption;
  selectedTaskId: string | null;
  draggingTaskId: string | null;
  isSelectionMode?: boolean;
  selectedTaskIds?: Set<string>;
  activeTagFilter?: string | null;
  onSelectTask: (taskId: string) => void;
  onToggleMultiSelect?: (taskId: string) => void;
  onSelectColumnTasks?: (taskIds: string[]) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (taskId: string) => void;
  onRestoreTask: (taskId: string, targetColumnId?: ColumnId) => void;
  onTagClick?: (tag: string) => void;
  onCyclePriority: (taskId: string) => void;
  onClearArchive: () => void;
  onSortChange: (sortBy: ColumnSortOption) => void;
  onBackToBoard: () => void;
  onDragStartTask: (e: React.DragEvent<HTMLDivElement>, task: Task) => void;
  onDragEndTask: () => void;
}

export function ArchiveView({
  tasks,
  taskMap,
  totalArchivedCount,
  isFiltered,
  sortBy,
  selectedTaskId,
  draggingTaskId,
  isSelectionMode = false,
  selectedTaskIds,
  activeTagFilter,
  onSelectTask,
  onToggleMultiSelect,
  onSelectColumnTasks,
  onEditTask,
  onDeleteTask,
  onRestoreTask,
  onTagClick,
  onCyclePriority,
  onClearArchive,
  onSortChange,
  onBackToBoard,
  onDragStartTask,
  onDragEndTask,
}: ArchiveViewProps) {
  const archiveTaskIds = tasks.map((t) => t.id);
  const allArchiveSelected =
    archiveTaskIds.length > 0 &&
    archiveTaskIds.every((id) => selectedTaskIds?.has(id));

  return (
    <section
      aria-label={`Archive column, ${tasks.length} tasks`}
      className="rounded-xl border border-slate-200 bg-slate-100/50 dark:border-slate-800/80 dark:bg-slate-900/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 px-5 py-3.5 dark:border-slate-800/80">
        <div className="flex items-center gap-2.5">
          <Archive className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
          <h2 className="font-display text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Archive
          </h2>
          <span className="font-mono text-xs font-medium text-slate-500 tabular-nums dark:text-slate-400">
            {isFiltered && tasks.length !== totalArchivedCount
              ? `${tasks.length}/${totalArchivedCount}`
              : tasks.length}
          </span>
          <span className="hidden sm:inline text-xs text-slate-500 dark:text-slate-400">
            · Completed tasks kept off the main board
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isSelectionMode && archiveTaskIds.length > 0 && onSelectColumnTasks && (
            <button
              type="button"
              onClick={() => onSelectColumnTasks(archiveTaskIds)}
              className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-medium text-indigo-700 transition-colors hover:bg-indigo-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 dark:hover:bg-indigo-900/70"
            >
              {allArchiveSelected ? 'Deselect all' : 'Select all'}
            </button>
          )}
          <ColumnSortMenu
            columnTitle="Archive"
            sortBy={sortBy}
            onChangeSort={onSortChange}
          />
          {totalArchivedCount > 0 && (
            <button
              type="button"
              onClick={onClearArchive}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-red-600 transition-colors hover:bg-red-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-slate-700 dark:bg-slate-900 dark:text-red-400 dark:hover:bg-red-950/50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear Archive</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToBoard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Board</span>
          </button>
        </div>
      </div>

      <div className="p-4">
        {tasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-6 py-12 text-center dark:border-slate-800">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {isFiltered ? 'No archived tasks match your filters' : 'Archive is empty'}
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
              {isFiltered
                ? 'Try clearing your search or priority filters.'
                : 'Move completed tasks from the Done column to Archive to keep your active board clean.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {tasks.map((task) => (
              <TaskCard
                key={task.id}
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
                onRestore={(id) => onRestoreTask(id, ColumnId.Done)}
                onTagClick={onTagClick}
                onCyclePriority={onCyclePriority}
                onDragStart={onDragStartTask}
                onDragEnd={onDragEndTask}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
