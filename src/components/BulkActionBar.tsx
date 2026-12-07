import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowRightLeft,
  CheckSquare,
  ChevronUp,
  Flag,
  Trash2,
  X,
} from 'lucide-react';
import {
  COLUMNS,
  ColumnId,
  PRIORITY_ORDER,
  Priority,
} from '../types/kanban';
import { PriorityIndicator } from './PriorityIndicator';

interface BulkActionBarProps {
  selectedCount: number;
  visibleCount: number;
  archivableCount: number;
  allVisibleSelected: boolean;
  onToggleSelectAllVisible: () => void;
  onClearSelection: () => void;
  onBulkChangePriority: (priority: Priority) => void;
  onBulkMoveToColumn: (columnId: ColumnId) => void;
  onBulkArchive: () => void;
  onBulkDelete: () => void;
  onExitSelectionMode: () => void;
}

export function BulkActionBar({
  selectedCount,
  visibleCount,
  archivableCount,
  allVisibleSelected,
  onToggleSelectAllVisible,
  onClearSelection,
  onBulkChangePriority,
  onBulkMoveToColumn,
  onBulkArchive,
  onBulkDelete,
  onExitSelectionMode,
}: BulkActionBarProps) {
  const [openMenu, setOpenMenu] = useState<'priority' | 'move' | null>(null);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!openMenu) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (barRef.current && !barRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpenMenu(null);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [openMenu]);

  useEffect(() => {
    if (selectedCount === 0) {
      setOpenMenu(null);
    }
  }, [selectedCount]);

  const hasSelection = selectedCount > 0;

  return (
    <div
      ref={barRef}
      role="region"
      aria-label="Bulk task actions"
      className="fixed bottom-5 left-1/2 z-40 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-wrap items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
    >
      {/* Selected count & Select-all / Clear */}
      <div className="flex items-center gap-2 pr-1">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 tabular-nums whitespace-nowrap shrink-0 dark:text-slate-100">
          <CheckSquare
            className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400"
            aria-hidden="true"
          />
          <span>{selectedCount} selected</span>
        </span>

        {visibleCount > 0 && (
          <button
            type="button"
            onClick={onToggleSelectAllVisible}
            className="rounded px-1.5 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-indigo-400 dark:hover:bg-indigo-950/60"
          >
            {allVisibleSelected ? 'Deselect all' : `Select all (${visibleCount})`}
          </button>
        )}

        {hasSelection && (
          <button
            type="button"
            onClick={onClearSelection}
            className="rounded px-1.5 py-1 text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Clear
          </button>
        )}
      </div>

      <span
        aria-hidden="true"
        className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-700"
      />

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-1.5">
        {/* Change Priority Dropdown */}
        <div className="relative">
          <button
            type="button"
            disabled={!hasSelection}
            aria-expanded={openMenu === 'priority'}
            aria-haspopup="menu"
            onClick={() =>
              setOpenMenu((prev) => (prev === 'priority' ? null : 'priority'))
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Flag className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Change Priority</span>
            <ChevronUp className="h-3 w-3 text-slate-400" aria-hidden="true" />
          </button>

          {openMenu === 'priority' && (
            <div
              role="menu"
              aria-label="Set priority for selected tasks"
              className="absolute bottom-full left-0 z-50 mb-2 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
            >
              {PRIORITY_ORDER.map((priority) => (
                <button
                  key={priority}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onBulkChangePriority(priority);
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800"
                >
                  <PriorityIndicator priority={priority} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Move Column Dropdown */}
        <div className="relative">
          <button
            type="button"
            disabled={!hasSelection}
            aria-expanded={openMenu === 'move'}
            aria-haspopup="menu"
            onClick={() =>
              setOpenMenu((prev) => (prev === 'move' ? null : 'move'))
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowRightLeft className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            <span>Move</span>
            <ChevronUp className="h-3 w-3 text-slate-400" aria-hidden="true" />
          </button>

          {openMenu === 'move' && (
            <div
              role="menu"
              aria-label="Move selected tasks to column"
              className="absolute bottom-full left-0 z-50 mb-2 w-40 rounded-lg border border-slate-200 bg-white p-1 shadow-lg dark:border-slate-700 dark:bg-slate-900"
            >
              {COLUMNS.map((col) => (
                <button
                  key={col.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onBulkMoveToColumn(col.id);
                    setOpenMenu(null);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <span>{col.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Archive Selected */}
        <button
          type="button"
          disabled={archivableCount === 0}
          onClick={() => {
            setOpenMenu(null);
            onBulkArchive();
          }}
          title={
            archivableCount === 0
              ? 'Select active tasks to archive'
              : `Archive ${archivableCount} selected`
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Archive className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
          <span>Archive</span>
        </button>

        {/* Delete Selected */}
        <button
          type="button"
          disabled={!hasSelection}
          onClick={() => {
            setOpenMenu(null);
            onBulkDelete();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-xs font-medium text-red-700 transition-colors hover:bg-red-100 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-400 dark:hover:bg-red-900/60"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>

      <span
        aria-hidden="true"
        className="hidden h-4 w-px bg-slate-200 sm:inline-block dark:bg-slate-700"
      />

      {/* Exit Selection Mode */}
      <button
        type="button"
        onClick={onExitSelectionMode}
        aria-label="Exit selection mode"
        title="Exit selection mode (Esc or M)"
        className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
      >
        <X className="h-3.5 w-3.5" aria-hidden="true" />
        <span>Done</span>
      </button>
    </div>
  );
}
