import React, { useEffect, useRef } from 'react';
import {
  Archive,
  Bell,
  BellRing,
  Calendar,
  Check,
  GripVertical,
  ListChecks,
  Lock,
  Pencil,
  Repeat,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { ColumnId, Task } from '../types/kanban';
import {
  formatArchivedDate,
  formatShortDate,
  getDueDateDisplay,
  getReminderDisplay,
} from '../utils/dateUtils';
import { getTaskDependencySummary } from '../utils/dependencyUtils';
import { getTagTextColorClass } from '../utils/tagUtils';
import { PriorityIndicator } from './PriorityIndicator';

const EMPTY_TASK_MAP = new Map<string, Task>();

interface TaskCardProps {
  task: Task;
  taskMap?: Map<string, Task>;
  isSelected: boolean;
  isDragging: boolean;
  isSelectionMode?: boolean;
  isMultiSelected?: boolean;
  activeTagFilter?: string | null;
  onSelect: (taskId: string) => void;
  onToggleMultiSelect?: (taskId: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (taskId: string) => void;
  onArchive?: (taskId: string) => void;
  onRestore?: (taskId: string) => void;
  onTagClick?: (tag: string) => void;
  onCyclePriority: (taskId: string) => void;
  onDragStart: (e: React.DragEvent<HTMLDivElement>, task: Task) => void;
  onDragEnd: () => void;
}

export function TaskCard({
  task,
  taskMap,
  isSelected,
  isDragging,
  isSelectionMode = false,
  isMultiSelected = false,
  activeTagFilter,
  onSelect,
  onToggleMultiSelect,
  onEdit,
  onDelete,
  onArchive,
  onRestore,
  onTagClick,
  onCyclePriority,
  onDragStart,
  onDragEnd,
}: TaskCardProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const isDone = task.columnId === ColumnId.Done;
  const isArchived = task.columnId === ColumnId.Archive;
  const isCompleted = isDone || isArchived;
  const dueDisplay = getDueDateDisplay(task.dueDate, isCompleted);
  const reminderDisplay = getReminderDisplay(task.reminder, isCompleted);
  const archivedDisplay = isArchived
    ? formatArchivedDate(task.archivedAt ?? task.completedAt ?? task.updatedAt)
    : null;
  const subtasks = task.subtasks ?? [];
  const totalSubtasks = subtasks.length;
  const completedSubtasks = subtasks.filter((s) => s.completed).length;
  const allSubtasksDone = totalSubtasks > 0 && completedSubtasks === totalSubtasks;
  const subtaskPercent =
    totalSubtasks > 0 ? Math.round((completedSubtasks / totalSubtasks) * 100) : 0;
  const depSummary = getTaskDependencySummary(task, taskMap ?? EMPTY_TASK_MAP);
  const showBlockedIndicator = !isCompleted && depSummary.isBlocked;

  useEffect(() => {
    if (isSelected && cardRef.current) {
      cardRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [isSelected]);

  const dueToneClass =
    dueDisplay?.tone === 'overdue'
      ? 'text-red-600 dark:text-red-400 font-medium'
      : dueDisplay?.tone === 'today'
      ? 'text-amber-600 dark:text-amber-400 font-medium'
      : 'text-slate-500 dark:text-slate-400';

  return (
    <div
      ref={cardRef}
      role="button"
      tabIndex={0}
      aria-selected={isSelectionMode ? isMultiSelected : isSelected}
      aria-pressed={isSelectionMode ? isMultiSelected : undefined}
      aria-label={`${task.title}, priority ${task.priority}${
        archivedDisplay
          ? `, archived ${archivedDisplay.label}`
          : dueDisplay
          ? `, ${dueDisplay.label}`
          : ''
      }${reminderDisplay ? `, reminder ${reminderDisplay.label}` : ''}${
        task.recurrence ? `, repeats ${task.recurrence}` : ''
      }${
        totalSubtasks > 0
          ? `, ${completedSubtasks} of ${totalSubtasks} subtasks completed`
          : ''
      }${
        showBlockedIndicator
          ? `, blocked by ${depSummary.activeBlockers.map((b) => b.title).join(', ')}`
          : ''
      }${isSelectionMode ? (isMultiSelected ? ', selected' : ', not selected') : ''}`}
      draggable={!isSelectionMode}
      onDragStart={(e) => {
        if (isSelectionMode) {
          e.preventDefault();
          return;
        }
        onDragStart(e, task);
      }}
      onDragEnd={onDragEnd}
      onClick={(e) => {
        if (isSelectionMode || ((e.metaKey || e.ctrlKey) && onToggleMultiSelect)) {
          e.preventDefault();
          onToggleMultiSelect?.(task.id);
          return;
        }
        onSelect(task.id);
      }}
      onFocus={(e) => {
        if (
          !isSelectionMode &&
          e.target === e.currentTarget &&
          !isSelected
        ) {
          onSelect(task.id);
        }
      }}
      onDoubleClick={() => {
        if (isSelectionMode) return;
        onEdit(task);
      }}
      onKeyDown={(e) => {
        if (document.activeElement !== cardRef.current) return;
        if (isSelectionMode && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          e.stopPropagation();
          onToggleMultiSelect?.(task.id);
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          onEdit(task);
        }
      }}
      className={`group relative rounded-lg border p-3.5 text-left transition-all duration-150 ease-out select-none focus:outline-none ${
        isSelectionMode ? 'cursor-pointer ' : ''
      }${
        isDragging
          ? 'opacity-45 scale-[0.99] border-indigo-400 bg-white dark:border-indigo-500 dark:bg-slate-900'
          : isSelectionMode && isMultiSelected
          ? 'border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/20 dark:border-indigo-400 dark:bg-indigo-950/25 dark:ring-indigo-400/25'
          : isSelected && !isSelectionMode
          ? 'border-indigo-600 bg-white ring-2 ring-indigo-600/20 dark:border-indigo-400 dark:bg-slate-900 dark:ring-indigo-400/25'
          : showBlockedIndicator
          ? 'border-amber-300/90 bg-white hover:border-amber-400 dark:border-amber-700/70 dark:bg-slate-900 dark:hover:border-amber-600'
          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2.5">
          {isSelectionMode && (
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                isMultiSelected
                  ? 'border-indigo-600 bg-indigo-600 text-white dark:border-indigo-400 dark:bg-indigo-500'
                  : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-950'
              }`}
            >
              {isMultiSelected && <Check className="h-3 w-3 stroke-[2.5]" />}
            </span>
          )}
          <h3
            className={`text-sm font-medium leading-snug ${
              isCompleted
                ? 'text-slate-500 line-through dark:text-slate-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {task.title}
          </h3>
        </div>

        {!isSelectionMode && (
          <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100">
          {isDone && onArchive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onArchive(task.id);
              }}
              aria-label={`Archive ${task.title}`}
              title="Move to Archive (X)"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
            >
              <Archive className="h-3.5 w-3.5" />
            </button>
          )}
          {isArchived && onRestore && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onRestore(task.id);
              }}
              aria-label={`Restore ${task.title} to board`}
              title="Restore to Done (R)"
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800 dark:hover:text-indigo-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEdit(task);
            }}
            aria-label={`Edit ${task.title}`}
            title="Edit task (E)"
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete(task.id);
            }}
            aria-label={`Delete ${task.title}`}
            title="Delete task (Del)"
            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:hover:bg-red-950/60 dark:hover:text-red-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
        )}
      </div>

      {task.description && (
        <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          {task.description}
        </p>
      )}

      {task.tags && task.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
          {task.tags.map((tag, idx) => {
            const isTagActive = activeTagFilter === tag;
            return (
              <React.Fragment key={tag}>
                {idx > 0 && (
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onTagClick?.(tag);
                  }}
                  title={
                    isTagActive
                      ? `Clear #${tag} filter`
                      : `Filter board by #${tag}`
                  }
                  className={`font-medium transition-colors hover:underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${getTagTextColorClass(
                    tag
                  )} ${isTagActive ? 'underline font-semibold' : ''}`}
                >
                  #{tag}
                </button>
              </React.Fragment>
            );
          })}
        </div>
      )}

      {showBlockedIndicator && (
        <div
          title={`Blocked by: ${depSummary.activeBlockers.map((b) => b.title).join(', ')}`}
          className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-400"
        >
          <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {depSummary.activeBlockers.length === 1
              ? `Blocked by ${depSummary.activeBlockers[0].title}`
              : `Blocked by ${depSummary.activeBlockers.length} tasks`}
          </span>
        </div>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCyclePriority(task.id);
            }}
            title="Click or press P to cycle priority"
            className="rounded px-0.5 py-0.5 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800"
          >
            <PriorityIndicator priority={task.priority} />
          </button>

          {isArchived && archivedDisplay ? (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                title={
                  task.completedAt && task.completedAt !== archivedDisplay.dayISO
                    ? `Archived ${archivedDisplay.fullTitle} · Completed ${formatShortDate(
                        task.completedAt
                      )}`
                    : `Archived ${archivedDisplay.fullTitle}`
                }
                className="inline-flex items-center gap-1 tabular-nums text-slate-500 dark:text-slate-400"
              >
                <Archive className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Archived {archivedDisplay.label}</span>
              </span>
              {task.completedAt && task.completedAt !== archivedDisplay.dayISO && (
                <>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    ·
                  </span>
                  <span className="tabular-nums text-slate-400 dark:text-slate-500">
                    Completed {formatShortDate(task.completedAt)}
                  </span>
                </>
              )}
            </>
          ) : (
            dueDisplay && (
              <>
                <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                  ·
                </span>
                <span className={`inline-flex items-center gap-1 tabular-nums ${dueToneClass}`}>
                  <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
                  <span>{dueDisplay.label}</span>
                </span>
              </>
            )
          )}

          {reminderDisplay && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                title={`Reminder set for ${reminderDisplay.label}`}
                className={`inline-flex items-center gap-1 tabular-nums ${
                  isCompleted
                    ? 'text-slate-400 dark:text-slate-500'
                    : reminderDisplay.isDueOrPast
                    ? 'font-medium text-amber-600 dark:text-amber-400'
                    : 'text-indigo-600 dark:text-indigo-400'
                }`}
              >
                {reminderDisplay.isDueOrPast ? (
                  <BellRing className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <Bell className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span>{reminderDisplay.label}</span>
              </span>
            </>
          )}

          {task.recurrence && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                title={`Repeats ${task.recurrence} — automatically adds next task to Backlog on completion`}
                className={`inline-flex items-center gap-1 capitalize ${
                  isCompleted
                    ? 'text-slate-400 dark:text-slate-500'
                    : 'text-teal-600 dark:text-teal-400'
                }`}
              >
                <Repeat className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{task.recurrence}</span>
              </span>
            </>
          )}

          {totalSubtasks > 0 && (
            <>
              <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                ·
              </span>
              <span
                title={`${completedSubtasks} of ${totalSubtasks} subtasks completed`}
                className={`inline-flex items-center gap-1.5 tabular-nums ${
                  allSubtasksDone
                    ? 'font-medium text-emerald-600 dark:text-emerald-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <ListChecks className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {completedSubtasks}/{totalSubtasks}
                </span>
                <span
                  aria-hidden="true"
                  className="h-1 w-7 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                >
                  <span
                    className={`block h-full w-full origin-left rounded-full transition-transform duration-150 ${
                      allSubtasksDone
                        ? 'bg-emerald-600 dark:bg-emerald-500'
                        : 'bg-indigo-600 dark:bg-indigo-400'
                    }`}
                    style={{ transform: `scaleX(${subtaskPercent / 100})` }}
                  />
                </span>
              </span>
            </>
          )}
        </div>

        <span
          className="cursor-grab text-slate-300 opacity-0 transition-opacity group-hover:opacity-100 active:cursor-grabbing dark:text-slate-600"
          aria-hidden="true"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </span>
      </div>
    </div>
  );
}
