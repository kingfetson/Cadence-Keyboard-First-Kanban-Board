import React, { useEffect, useRef, useState } from 'react';
import { Bell, Calendar, Repeat, Tag, X } from 'lucide-react';
import {
  ColumnId,
  PRIORITY_CONFIG,
  PRIORITY_ORDER,
  Priority,
  RECURRENCE_OPTIONS,
  RecurrenceFrequency,
} from '../types/kanban';
import { addDaysLocalISO } from '../utils/dateUtils';
import { parseTagInput } from '../utils/tagUtils';
import { PriorityIndicator } from './PriorityIndicator';

interface QuickAddCardProps {
  columnId: ColumnId;
  columnTitle: string;
  onCreate: (input: {
    title: string;
    columnId: ColumnId;
    priority: Priority;
    tags?: string[];
    dueDate: string | null;
    reminder?: string | null;
    recurrence?: RecurrenceFrequency | null;
  }) => void;
  onClose: () => void;
}

export function QuickAddCard({
  columnId,
  columnTitle,
  onCreate,
  onClose,
}: QuickAddCardProps) {
  const [title, setTitle] = useState('');
  const [priority, setPriority] = useState<Priority>(Priority.Medium);
  const [tagsInput, setTagsInput] = useState('');
  const [dueDate, setDueDate] = useState<string>(
    columnId === ColumnId.Today ? addDaysLocalISO(0) : ''
  );
  const [reminder, setReminder] = useState<string>('');
  const [recurrence, setRecurrence] = useState<RecurrenceFrequency | 'none'>('none');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onCreate({
      title: trimmed,
      columnId,
      priority,
      tags: parseTagInput(tagsInput),
      dueDate: dueDate || null,
      reminder: reminder || null,
      recurrence: recurrence === 'none' ? null : recurrence,
    });
    setTitle('');
    setTagsInput('');
    setReminder('');
    setRecurrence('none');
    inputRef.current?.focus();
  };

  return (
    <form
      onSubmit={handleSubmit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          e.stopPropagation();
          onClose();
        }
      }}
      className="rounded-lg border border-indigo-500/70 bg-white p-3 dark:border-indigo-400/70 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between gap-2 pb-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Add to {columnTitle}
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cancel quick add"
          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <input
        ref={inputRef}
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Task title… (Enter to add)"
        className="w-full rounded-md border border-slate-200 bg-slate-50 px-2.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400 dark:focus:bg-slate-950"
      />

      <div className="mt-2.5 flex flex-wrap items-center gap-1">
        {PRIORITY_ORDER.map((p) => {
          const isActive = priority === p;
          const meta = PRIORITY_CONFIG[p];
          return (
            <button
              key={p}
              type="button"
              onClick={() => setPriority(p)}
              className={`rounded-md border px-2 py-1 text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                isActive
                  ? meta.activeButtonClass
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              <PriorityIndicator priority={p} />
            </button>
          );
        })}
      </div>

      <div className="mt-2 flex items-center gap-1.5">
        <Tag className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
        <input
          type="text"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          placeholder="Labels (comma-separated, e.g. ui, api)"
          aria-label="Labels"
          className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:border-indigo-600 focus:bg-white focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
        />
      </div>

      <div className="mt-2 space-y-1.5">
        <div className="flex items-center gap-1.5">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            aria-label="Due date"
            className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 font-mono text-xs text-slate-700 tabular-nums focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
          />
          {dueDate && (
            <button
              type="button"
              onClick={() => setDueDate('')}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Bell className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <input
            type="datetime-local"
            value={reminder}
            onChange={(e) => setReminder(e.target.value)}
            aria-label="Reminder time"
            className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 font-mono text-xs text-slate-700 tabular-nums focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
          />
          {reminder && (
            <button
              type="button"
              onClick={() => setReminder('')}
              className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <Repeat className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          <select
            value={recurrence}
            onChange={(e) =>
              setRecurrence(e.target.value as RecurrenceFrequency | 'none')
            }
            aria-label="Recurrence"
            className="min-w-0 flex-1 rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-xs text-slate-700 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300"
          >
            {RECURRENCE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.id === 'none' ? 'No repeat' : `Repeats ${opt.label.toLowerCase()}`}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={onClose}
          className="rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:bg-slate-800"
        >
          Done
        </button>
        <button
          type="submit"
          disabled={!title.trim()}
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-600"
        >
          Add Task
        </button>
      </div>
    </form>
  );
}
