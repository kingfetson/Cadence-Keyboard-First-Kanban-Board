import { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowRight,
  ArrowUpDown,
  CheckCircle2,
  History,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_COLUMNS,
  ActivityActionType,
  ActivityEntry,
  ColumnId,
} from '../types/kanban';
import {
  formatActivityTime,
  getActivityDayKey,
  getActivityDayLabel,
} from '../utils/dateUtils';

type ActivityFilter = 'all' | 'created' | 'moved' | 'completed' | 'archived';

interface RecentActivityPanelProps {
  isOpen: boolean;
  activities: ActivityEntry[];
  existingTaskIds: Set<string>;
  onClose: () => void;
  onSelectTask: (taskId: string) => void;
  onClearActivities: () => void;
}

const FILTER_OPTIONS: Array<{ id: ActivityFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'created', label: 'Created' },
  { id: 'moved', label: 'Moved' },
  { id: 'completed', label: 'Completed' },
  { id: 'archived', label: 'Archived' },
];

function getColumnTitle(columnId?: ColumnId | null): string {
  if (!columnId) return '';
  return ALL_COLUMNS.find((c) => c.id === columnId)?.title ?? '';
}

function getActionPresentation(entry: ActivityEntry): {
  Icon: typeof Plus;
  iconClass: string;
  summary: string;
} {
  const fromTitle = getColumnTitle(entry.fromColumnId);
  const toTitle = getColumnTitle(entry.toColumnId);

  switch (entry.action) {
    case 'created':
      return {
        Icon: Plus,
        iconClass: 'text-indigo-600 dark:text-indigo-400',
        summary: toTitle ? `Created in ${toTitle}` : 'Created task',
      };
    case 'moved':
      return {
        Icon: ArrowRight,
        iconClass: 'text-sky-600 dark:text-sky-400',
        summary:
          fromTitle && toTitle
            ? `Moved ${fromTitle} → ${toTitle}`
            : toTitle
            ? `Moved to ${toTitle}`
            : 'Moved task',
      };
    case 'completed':
      return {
        Icon: CheckCircle2,
        iconClass: 'text-emerald-600 dark:text-emerald-400',
        summary: fromTitle ? `Completed from ${fromTitle}` : 'Completed in Done',
      };
    case 'archived':
      return {
        Icon: Archive,
        iconClass: 'text-slate-600 dark:text-slate-400',
        summary: fromTitle ? `Archived from ${fromTitle}` : 'Archived task',
      };
    case 'restored':
      return {
        Icon: RotateCcw,
        iconClass: 'text-violet-600 dark:text-violet-400',
        summary: toTitle ? `Restored to ${toTitle}` : 'Restored from Archive',
      };
    case 'updated':
      return {
        Icon: Pencil,
        iconClass: 'text-amber-600 dark:text-amber-400',
        summary: toTitle ? `Updated in ${toTitle}` : 'Updated task',
      };
    case 'deleted':
      return {
        Icon: Trash2,
        iconClass: 'text-red-600 dark:text-red-400',
        summary: fromTitle ? `Deleted from ${fromTitle}` : 'Deleted task',
      };
  }
}

function getActionCount(
  activities: ActivityEntry[],
  action: ActivityActionType | 'all'
): number {
  if (action === 'all') return activities.length;
  return activities.filter((entry) => entry.action === action).length;
}

export function RecentActivityPanel({
  isOpen,
  activities,
  existingTaskIds,
  onClose,
  onSelectTask,
  onClearActivities,
}: RecentActivityPanelProps) {
  const [filter, setFilter] = useState<ActivityFilter>('all');
  const [order, setOrder] = useState<'newest' | 'oldest'>('newest');

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isOpen, onClose]);

  const filteredAndSorted = useMemo(() => {
    const base =
      filter === 'all'
        ? activities
        : activities.filter((entry) => entry.action === filter);

    return [...base].sort((a, b) => {
      const timeA = new Date(a.timestamp).getTime();
      const timeB = new Date(b.timestamp).getTime();
      const safeA = Number.isNaN(timeA) ? 0 : timeA;
      const safeB = Number.isNaN(timeB) ? 0 : timeB;
      return order === 'newest' ? safeB - safeA : safeA - safeB;
    });
  }, [activities, filter, order]);

  const groupedByDay = useMemo(() => {
    const groups: Array<{
      dayKey: string;
      dayLabel: string;
      items: ActivityEntry[];
    }> = [];

    for (const entry of filteredAndSorted) {
      const dayKey = getActivityDayKey(entry.timestamp);
      const existingGroup = groups[groups.length - 1];
      if (existingGroup && existingGroup.dayKey === dayKey) {
        existingGroup.items.push(entry);
      } else {
        groups.push({
          dayKey,
          dayLabel: getActivityDayLabel(dayKey),
          items: [entry],
        });
      }
    }

    return groups;
  }, [filteredAndSorted]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recent-activity-title"
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <aside
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <History
                className="h-4 w-4 text-indigo-600 dark:text-indigo-400"
                aria-hidden="true"
              />
              <h2
                id="recent-activity-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
              >
                Recent Activity
              </h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums dark:text-slate-500">
                {activities.length}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Chronological log of task creation, moves, completions, and archive actions.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close recent activity panel"
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Filter & Chronological Order Controls */}
        <div className="flex flex-col gap-2.5 border-b border-slate-200/80 bg-slate-50/60 px-5 py-3 dark:border-slate-800/80 dark:bg-slate-950/40">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))
              }
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>{order === 'newest' ? 'Newest first' : 'Oldest first'}</span>
            </button>

            {activities.length > 0 && (
              <button
                type="button"
                onClick={onClearActivities}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:text-slate-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" aria-hidden="true" />
                <span>Clear log</span>
              </button>
            )}
          </div>

          <div
            role="group"
            aria-label="Filter activity by action"
            className="flex items-center gap-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-100/90 p-1 dark:border-slate-800 dark:bg-slate-950"
          >
            {FILTER_OPTIONS.map((option) => {
              const active = filter === option.id;
              const count = getActionCount(activities, option.id);
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setFilter(option.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  <span>{option.label}</span>
                  <span className="font-mono text-[10px] opacity-65 tabular-nums">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chronological Timeline Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {groupedByDay.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <History
                className="h-7 w-7 text-slate-300 dark:text-slate-700"
                aria-hidden="true"
              />
              <p className="mt-3 text-sm font-medium text-slate-700 dark:text-slate-200">
                {activities.length === 0
                  ? 'No activity recorded yet'
                  : 'No matching activity entries'}
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                {activities.length === 0
                  ? 'Create, move, complete, or archive tasks on the board to build your workflow timeline.'
                  : 'Try switching to All to inspect every recorded task action.'}
              </p>
              {filter !== 'all' && activities.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilter('all')}
                  className="mt-3 text-xs font-medium text-indigo-600 hover:text-indigo-700 dark:text-indigo-400 dark:hover:text-indigo-300"
                >
                  Show all activity
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              {groupedByDay.map((group) => (
                <section key={group.dayKey} aria-label={group.dayLabel}>
                  <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between bg-white/95 px-1 py-1 backdrop-blur-xs dark:bg-slate-900/95">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {group.dayLabel}
                    </h3>
                    <span className="font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500">
                      {group.items.length}
                    </span>
                  </div>

                  <ul className="mt-1 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800/80 dark:border-slate-800/80">
                    {group.items.map((entry) => {
                      const { Icon, iconClass, summary } = getActionPresentation(entry);
                      const { timeLabel, fullTitle } = formatActivityTime(entry.timestamp);
                      const isTaskAvailable = existingTaskIds.has(entry.taskId);

                      return (
                        <li
                          key={entry.id}
                          className="flex items-start gap-3 py-3 text-xs"
                        >
                          <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-slate-100 dark:bg-slate-800">
                            <Icon
                              className={`h-3.5 w-3.5 ${iconClass}`}
                              aria-hidden="true"
                            />
                          </div>

                          <div className="min-w-0 flex-1">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {summary}
                              </span>
                              <time
                                dateTime={entry.timestamp}
                                title={fullTitle}
                                className="shrink-0 font-mono text-[11px] text-slate-400 tabular-nums dark:text-slate-500"
                              >
                                {timeLabel}
                              </time>
                            </div>

                            {isTaskAvailable ? (
                              <button
                                type="button"
                                onClick={() => onSelectTask(entry.taskId)}
                                title="Jump to task on board"
                                className="mt-0.5 block max-w-full truncate text-left text-[13px] font-medium text-slate-900 hover:text-indigo-600 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
                              >
                                {entry.taskTitle}
                              </button>
                            ) : (
                              <p className="mt-0.5 truncate text-[13px] text-slate-500 dark:text-slate-400">
                                {entry.taskTitle}
                                <span className="ml-1.5 text-[11px] text-slate-400 dark:text-slate-500">
                                  · removed
                                </span>
                              </p>
                            )}

                            {entry.detail && (
                              <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {entry.detail}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          <span>
            Press <kbd className="font-mono text-slate-700 dark:text-slate-300">Y</kbd> to toggle
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Done
          </button>
        </div>
      </aside>
    </div>
  );
}
