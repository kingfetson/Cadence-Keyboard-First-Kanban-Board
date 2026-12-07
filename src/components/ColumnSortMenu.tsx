import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownWideNarrow,
  ArrowUpDown,
  Calendar,
  Check,
  ListOrdered,
} from 'lucide-react';
import { ColumnSortOption } from '../types/kanban';
import { getSortOptionLabel } from '../utils/sortUtils';

interface ColumnSortMenuProps {
  columnTitle: string;
  sortBy: ColumnSortOption;
  onChangeSort: (sortBy: ColumnSortOption) => void;
}

const SORT_ITEMS: Array<{
  id: ColumnSortOption;
  label: string;
  sublabel: string;
  icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  {
    id: 'dueDate',
    label: 'Due date',
    sublabel: 'Soonest first',
    icon: Calendar,
  },
  {
    id: 'priority',
    label: 'Priority level',
    sublabel: 'Urgent to Low',
    icon: ArrowDownWideNarrow,
  },
  {
    id: 'manual',
    label: 'Manual order',
    sublabel: 'Custom drag order',
    icon: ListOrdered,
  },
];

export function ColumnSortMenu({
  columnTitle,
  sortBy,
  onChangeSort,
}: ColumnSortMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setIsOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const isSorted = sortBy !== 'manual';
  const activeLabel = getSortOptionLabel(sortBy);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen((prev) => !prev);
        }}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Sort ${columnTitle} tasks (${activeLabel})`}
        title={`Sort ${columnTitle} (${activeLabel}) · Press S to cycle`}
        className={`inline-flex h-7 items-center justify-center gap-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
          isSorted
            ? 'bg-indigo-50 px-2 text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950/70 dark:text-indigo-300 dark:hover:bg-indigo-900/70'
            : 'w-7 text-slate-500 hover:bg-white hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
        }`}
      >
        {sortBy === 'dueDate' ? (
          <>
            <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Due</span>
          </>
        ) : sortBy === 'priority' ? (
          <>
            <ArrowDownWideNarrow
              className="h-3.5 w-3.5 shrink-0"
              aria-hidden="true"
            />
            <span>Priority</span>
          </>
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        )}
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label={`Sort options for ${columnTitle}`}
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-full z-30 mt-1.5 w-56 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg dark:border-slate-700 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2 px-2 py-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
            <span className="truncate">Sort {columnTitle}</span>
            <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-mono text-[10px] text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
              S
            </kbd>
          </div>

          <div className="mt-1 space-y-0.5">
            {SORT_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const selected = sortBy === item.id;
              return (
                <React.Fragment key={item.id}>
                  {idx === 2 && (
                    <div
                      role="separator"
                      className="my-1 border-t border-slate-100 dark:border-slate-800"
                    />
                  )}
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={selected}
                    onClick={() => {
                      onChangeSort(item.id);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                      selected
                        ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden={true} />
                      <span className="min-w-0">
                        <span className="block font-medium leading-tight">
                          {item.label}
                        </span>
                        <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                          {item.sublabel}
                        </span>
                      </span>
                    </span>
                    {selected && (
                      <Check
                        className="h-3.5 w-3.5 shrink-0 text-indigo-600 dark:text-indigo-400"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
