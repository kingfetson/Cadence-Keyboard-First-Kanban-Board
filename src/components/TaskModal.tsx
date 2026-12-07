import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookmarkPlus,
  Check,
  CheckCircle2,
  FileText,
  Link2,
  ListChecks,
  Lock,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { SaveTemplateInput } from '../hooks/useTaskTemplates';
import {
  ALL_COLUMNS,
  ColumnId,
  PRIORITY_CONFIG,
  PRIORITY_ORDER,
  Priority,
  RECURRENCE_OPTIONS,
  RecurrenceFrequency,
  Subtask,
  Task,
  TaskTemplate,
} from '../types/kanban';
import {
  addDaysLocalISO,
  addMinutesLocalDateTimeISO,
  getDaysOffsetFromToday,
  getReminderPresetISO,
} from '../utils/dateUtils';
import {
  isTaskCompleted,
  sanitizeBlockedBy,
  wouldCreateCycle,
} from '../utils/dependencyUtils';
import { getTagTextColorClass, normalizeTag, sanitizeTags } from '../utils/tagUtils';
import { PriorityIndicator } from './PriorityIndicator';

interface TaskModalProps {
  isOpen: boolean;
  task: Task | null; // null = create mode, Task = edit mode
  defaultColumnId: ColumnId;
  availableTags: string[];
  allTasks?: Task[];
  templates: TaskTemplate[];
  onSaveTemplate: (input: SaveTemplateInput) => TaskTemplate;
  onDeleteTemplate: (templateId: string) => void;
  onRestoreDefaultTemplates?: () => void;
  onClose: () => void;
  onSave: (data: {
    title: string;
    description: string;
    columnId: ColumnId;
    priority: Priority;
    tags: string[];
    subtasks: Subtask[];
    blockedBy: string[];
    dueDate: string | null;
    reminder: string | null;
    recurrence: RecurrenceFrequency | null;
  }) => void;
  onDelete?: (taskId: string) => void;
}

export function TaskModal({
  isOpen,
  task,
  defaultColumnId,
  availableTags,
  allTasks = [],
  templates,
  onSaveTemplate,
  onDeleteTemplate,
  onRestoreDefaultTemplates,
  onClose,
  onSave,
  onDelete,
}: TaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState<ColumnId>(defaultColumnId);
  const [priority, setPriority] = useState<Priority>(Priority.Medium);
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState('');
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [subtaskDraft, setSubtaskDraft] = useState('');
  const [blockedBy, setBlockedBy] = useState<string[]>([]);
  const [selectedBlockerId, setSelectedBlockerId] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>('');
  const [reminder, setReminder] = useState<string>('');
  const [recurrence, setRecurrence] = useState<RecurrenceFrequency | 'none'>('none');

  const [activeTemplateId, setActiveTemplateId] = useState<string | null>(null);
  const [isSavingTemplate, setIsSavingTemplate] = useState(false);
  const [templateNameDraft, setTemplateNameDraft] = useState('');
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  const titleInputRef = useRef<HTMLInputElement>(null);
  const templateNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTemplateId(null);
    setIsSavingTemplate(false);
    setTemplateNameDraft('');
    setTemplateNotice(null);

    if (task) {
      setTitle(task.title);
      setDescription(task.description);
      setColumnId(task.columnId);
      setPriority(task.priority);
      setTags(sanitizeTags(task.tags ?? []));
      setTagDraft('');
      setSubtasks(
        Array.isArray(task.subtasks)
          ? task.subtasks.map((s) => ({ ...s }))
          : []
      );
      setSubtaskDraft('');
      setBlockedBy(sanitizeBlockedBy(task.blockedBy, task.id));
      setSelectedBlockerId('');
      setDueDate(task.dueDate ?? '');
      setReminder(task.reminder ?? '');
      setRecurrence(task.recurrence ?? 'none');
    } else {
      setTitle('');
      setDescription('');
      setColumnId(defaultColumnId);
      setPriority(Priority.Medium);
      setTags([]);
      setTagDraft('');
      setSubtasks([]);
      setSubtaskDraft('');
      setBlockedBy([]);
      setSelectedBlockerId('');
      setDueDate(defaultColumnId === ColumnId.Today ? addDaysLocalISO(0) : '');
      setReminder('');
      setRecurrence('none');
    }
    const timer = window.setTimeout(() => {
      titleInputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [isOpen, task, defaultColumnId]);

  useEffect(() => {
    if (!isSavingTemplate) return;
    const timer = window.setTimeout(() => {
      templateNameInputRef.current?.focus();
      templateNameInputRef.current?.select();
    }, 10);
    return () => window.clearTimeout(timer);
  }, [isSavingTemplate]);

  useEffect(() => {
    if (!templateNotice) return;
    const timer = window.setTimeout(() => {
      setTemplateNotice(null);
    }, 2500);
    return () => window.clearTimeout(timer);
  }, [templateNotice]);

  if (!isOpen) return null;

  const todayISO = addDaysLocalISO(0);
  const tomorrowISO = addDaysLocalISO(1);
  const nextWeekISO = addDaysLocalISO(7);
  const todayEveningReminder = getReminderPresetISO(0, 17, 0);
  const tomorrowMorningReminder = getReminderPresetISO(1, 9, 0);

  const addTagFromDraft = () => {
    const clean = normalizeTag(tagDraft);
    if (!clean) {
      setTagDraft('');
      return;
    }
    setTags((prev) => sanitizeTags([...prev, clean]));
    setTagDraft('');
  };

  const removeTag = (tagToRemove: string) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const suggestedTags = availableTags.filter((t) => !tags.includes(t));

  const addSubtaskFromDraft = () => {
    const clean = subtaskDraft.trim();
    if (!clean) {
      setSubtaskDraft('');
      return;
    }
    setSubtasks((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: clean,
        completed: false,
      },
    ]);
    setSubtaskDraft('');
  };

  const toggleSubtask = (subtaskId: string) => {
    setSubtasks((prev) =>
      prev.map((s) =>
        s.id === subtaskId ? { ...s, completed: !s.completed } : s
      )
    );
  };

  const updateSubtaskTitle = (subtaskId: string, nextTitle: string) => {
    setSubtasks((prev) =>
      prev.map((s) => (s.id === subtaskId ? { ...s, title: nextTitle } : s))
    );
  };

  const removeSubtask = (subtaskId: string) => {
    setSubtasks((prev) => prev.filter((s) => s.id !== subtaskId));
  };

  const getFinalSubtasks = (): Subtask[] => {
    const cleaned = subtasks
      .map((s) => ({ ...s, title: s.title.trim() }))
      .filter((s) => s.title.length > 0);
    const pendingSubtask = subtaskDraft.trim();
    if (pendingSubtask) {
      cleaned.push({
        id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: pendingSubtask,
        completed: false,
      });
    }
    return cleaned;
  };

  const applyTemplate = (tpl: TaskTemplate) => {
    setTitle(tpl.title);
    setDescription(tpl.description);
    setColumnId(tpl.columnId);
    setPriority(tpl.priority);
    setTags(sanitizeTags(tpl.tags));
    setTagDraft('');
    setSubtasks(
      Array.isArray(tpl.subtasks)
        ? tpl.subtasks.map((s, idx) => ({
            id: `sub-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            title: s.title,
            completed: Boolean(s.completed),
          }))
        : []
    );
    setSubtaskDraft('');
    setDueDate(
      tpl.dueOffsetDays !== null ? addDaysLocalISO(tpl.dueOffsetDays) : ''
    );
    setRecurrence(tpl.recurrence ?? 'none');
    setActiveTemplateId(tpl.id);
    window.setTimeout(() => {
      const input = titleInputRef.current;
      if (input) {
        input.focus();
        input.setSelectionRange(tpl.title.length, tpl.title.length);
      }
    }, 10);
  };

  const canSaveTemplate =
    title.trim().length > 0 ||
    description.trim().length > 0 ||
    tags.length > 0 ||
    subtasks.length > 0;

  const openSaveTemplatePrompt = () => {
    setTemplateNameDraft(title.trim().replace(/:\s*$/, ''));
    setIsSavingTemplate(true);
  };

  const confirmSaveTemplate = () => {
    const name = templateNameDraft.trim();
    if (!name) return;
    const pendingTag = normalizeTag(tagDraft);
    const finalTags = pendingTag ? sanitizeTags([...tags, pendingTag]) : tags;
    const finalSubtasks = getFinalSubtasks();
    const saved = onSaveTemplate({
      name,
      title,
      description,
      columnId,
      priority,
      tags: finalTags,
      subtasks: finalSubtasks.map((s) => ({
        title: s.title,
        completed: s.completed,
      })),
      dueOffsetDays: getDaysOffsetFromToday(dueDate || null),
      recurrence: recurrence === 'none' ? null : recurrence,
    });
    setActiveTemplateId(saved.id);
    setIsSavingTemplate(false);
    setTemplateNameDraft('');
    setTemplateNotice(`Saved "${saved.name}"`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    const pendingTag = normalizeTag(tagDraft);
    const finalTags = pendingTag ? sanitizeTags([...tags, pendingTag]) : tags;
    const finalSubtasks = getFinalSubtasks();
    onSave({
      title: trimmed,
      description,
      columnId,
      priority,
      tags: finalTags,
      subtasks: finalSubtasks,
      blockedBy: sanitizeBlockedBy(blockedBy, task?.id),
      dueDate: dueDate || null,
      reminder: reminder || null,
      recurrence: recurrence === 'none' ? null : recurrence,
    });
    onClose();
  };

  const completedSubtaskCount = subtasks.filter((s) => s.completed).length;

  const taskMap = new Map(allTasks.map((t) => [t.id, t]));
  const linkedBlockers = blockedBy
    .map((id) => taskMap.get(id))
    .filter((t): t is Task => Boolean(t));
  const activeBlockerCount = linkedBlockers.filter(
    (t) => !isTaskCompleted(t)
  ).length;
  const blockedBySet = new Set(blockedBy);
  const availableBlockerCandidates = allTasks.filter(
    (candidate) =>
      candidate.id !== task?.id &&
      !blockedBySet.has(candidate.id) &&
      !wouldCreateCycle(task?.id, candidate.id, allTasks)
  );
  const blockingOthers = task
    ? allTasks.filter((t) => t.blockedBy?.includes(task.id))
    : [];

  const addSelectedBlocker = () => {
    if (!selectedBlockerId) return;
    setBlockedBy((prev) =>
      sanitizeBlockedBy([...prev, selectedBlockerId], task?.id)
    );
    setSelectedBlockerId('');
  };

  const removeBlocker = (blockerId: string) => {
    setBlockedBy((prev) => prev.filter((id) => id !== blockerId));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          if (isSavingTemplate) {
            setIsSavingTemplate(false);
            return;
          }
          onClose();
        }
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <h2
            id="task-modal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
          >
            {task ? 'Edit Task' : 'New Task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
              e.preventDefault();
              handleSubmit(e);
            }
          }}
          className="mt-4 space-y-4"
        >
          {/* Task Templates Quick-Instantiate & Save Section (Create mode) */}
          {!task && (
            <div className="border-b border-slate-100 pb-3.5 dark:border-slate-800/80">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
                  <FileText
                    className="h-3.5 w-3.5 text-slate-400"
                    aria-hidden="true"
                  />
                  <span>Templates</span>
                  {templateNotice && (
                    <span className="font-normal text-emerald-600 dark:text-emerald-400">
                      · {templateNotice}
                    </span>
                  )}
                </span>

                {!isSavingTemplate && (
                  <button
                    type="button"
                    onClick={openSaveTemplatePrompt}
                    disabled={!canSaveTemplate}
                    title={
                      canSaveTemplate
                        ? 'Save current task fields as a reusable template'
                        : 'Enter a title, notes, or label first'
                    }
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-50 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                  >
                    <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save as template</span>
                  </button>
                )}
              </div>

              {isSavingTemplate && (
                <div className="mt-2 flex items-center gap-2">
                  <input
                    ref={templateNameInputRef}
                    type="text"
                    value={templateNameDraft}
                    onChange={(e) => setTemplateNameDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        e.stopPropagation();
                        confirmSaveTemplate();
                      }
                    }}
                    placeholder="Template name (e.g. Sprint Demo)"
                    aria-label="Template name"
                    className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                  />
                  <button
                    type="button"
                    onClick={confirmSaveTemplate}
                    disabled={!templateNameDraft.trim()}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsSavingTemplate(false)}
                    className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-200"
                  >
                    Cancel
                  </button>
                </div>
              )}

              {templates.length > 0 ? (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {templates.map((tpl) => {
                    const isActive = activeTemplateId === tpl.id;
                    return (
                      <div
                        key={tpl.id}
                        className={`inline-flex items-center rounded-md border transition-colors ${
                          isActive
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                            : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-slate-300 hover:bg-slate-100/80 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300 dark:hover:border-slate-700 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => applyTemplate(tpl)}
                          title={`Use "${tpl.name}" template`}
                          className="px-2.5 py-1 text-xs font-medium whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 rounded-l-md"
                        >
                          {tpl.name}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteTemplate(tpl.id);
                            if (activeTemplateId === tpl.id) {
                              setActiveTemplateId(null);
                            }
                          }}
                          aria-label={`Delete template ${tpl.name}`}
                          title={`Delete template ${tpl.name}`}
                          className="rounded-r-md pr-1.5 pl-0.5 py-1 text-slate-400 transition-colors hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:text-slate-500 dark:hover:text-red-400"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>No saved templates.</span>
                  {onRestoreDefaultTemplates && (
                    <button
                      type="button"
                      onClick={onRestoreDefaultTemplates}
                      className="font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Restore defaults
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="task-title-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Title
            </label>
            <input
              ref={titleInputRef}
              id="task-title-input"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to get done?"
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
            />
          </div>

          <div>
            <label
              htmlFor="task-desc-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Notes
            </label>
            <textarea
              id="task-desc-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add context, links, or acceptance criteria…"
              className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
            />
          </div>

          {/* Subtasks Checklist Manager */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="task-subtask-input"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                <ListChecks className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                <span>Subtasks</span>
              </label>
              {subtasks.length > 0 && (
                <span className="font-mono text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                  {completedSubtaskCount}/{subtasks.length} done
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <ul className="mt-2 divide-y divide-slate-100 border-y border-slate-100 dark:divide-slate-800/80 dark:border-slate-800/80">
                {subtasks.map((sub) => (
                  <li key={sub.id} className="flex items-center gap-2 py-1.5">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={sub.completed}
                      aria-label={
                        sub.completed
                          ? `Mark "${sub.title}" incomplete`
                          : `Mark "${sub.title}" completed`
                      }
                      onClick={() => toggleSubtask(sub.id)}
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                        sub.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                          : 'border-slate-300 bg-white hover:border-slate-400 dark:border-slate-600 dark:bg-slate-950 dark:hover:border-slate-500'
                      }`}
                    >
                      {sub.completed && <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />}
                    </button>

                    <input
                      type="text"
                      value={sub.title}
                      onChange={(e) => updateSubtaskTitle(sub.id, e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          e.currentTarget.blur();
                        }
                      }}
                      aria-label="Subtask title"
                      className={`min-w-0 flex-1 bg-transparent px-1 py-0.5 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-600/40 rounded ${
                        sub.completed
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'text-slate-800 dark:text-slate-200'
                      }`}
                    />

                    <button
                      type="button"
                      onClick={() => removeSubtask(sub.id)}
                      aria-label={`Remove subtask ${sub.title}`}
                      title="Remove subtask"
                      className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-2 flex items-center gap-2">
              <input
                id="task-subtask-input"
                type="text"
                value={subtaskDraft}
                onChange={(e) => setSubtaskDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    addSubtaskFromDraft();
                  }
                }}
                placeholder="Add a subtask and press Enter…"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
              />
              <button
                type="button"
                onClick={addSubtaskFromDraft}
                disabled={!subtaskDraft.trim()}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Column
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-5">
              {ALL_COLUMNS.map((col) => {
                const active = columnId === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setColumnId(col.id)}
                    className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {col.title}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Priority
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {PRIORITY_ORDER.map((p) => {
                const active = priority === p;
                const meta = PRIORITY_CONFIG[p];
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPriority(p)}
                    className={`flex items-center justify-center rounded-md border px-3 py-2 text-xs transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                      active
                        ? meta.activeButtonClass
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:hover:bg-slate-800'
                    }`}
                  >
                    <PriorityIndicator priority={p} />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Labels / Tags */}
          <div>
            <label
              htmlFor="task-tag-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Labels
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="task-tag-input"
                type="text"
                value={tagDraft}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.endsWith(',')) {
                    const clean = normalizeTag(val.slice(0, -1));
                    if (clean) {
                      setTags((prev) => sanitizeTags([...prev, clean]));
                    }
                    setTagDraft('');
                  } else {
                    setTagDraft(val);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTagFromDraft();
                  }
                }}
                placeholder="Type label and press Enter…"
                className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
              />
              <button
                type="button"
                onClick={addTagFromDraft}
                disabled={!normalizeTag(tagDraft)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>

            {tags.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                {tags.map((tag) => (
                  <span
                    key={tag}
                    className={`inline-flex items-center gap-1 text-xs font-medium ${getTagTextColorClass(
                      tag
                    )}`}
                  >
                    <span>#{tag}</span>
                    <button
                      type="button"
                      onClick={() => removeTag(tag)}
                      aria-label={`Remove label ${tag}`}
                      className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}

            {suggestedTags.length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span>Existing:</span>
                {suggestedTags.slice(0, 8).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setTags((prev) => sanitizeTags([...prev, tag]))
                    }
                    className="font-medium text-slate-600 hover:text-indigo-600 hover:underline dark:text-slate-400 dark:hover:text-indigo-400"
                  >
                    +{tag}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Task Dependencies (Blocked by) */}
          {allTasks.length > 0 && (
            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="task-dependency-select"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  <Link2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>Blocked by</span>
                </label>
                {linkedBlockers.length > 0 && (
                  <span
                    className={`font-mono text-[11px] font-medium tabular-nums ${
                      activeBlockerCount > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {activeBlockerCount > 0
                      ? `${activeBlockerCount} active`
                      : `All ${linkedBlockers.length} resolved`}
                  </span>
                )}
              </div>

              {linkedBlockers.length > 0 && (
                <ul className="mt-2 divide-y divide-slate-100 border-y border-slate-100 dark:divide-slate-800/80 dark:border-slate-800/80">
                  {linkedBlockers.map((dep) => {
                    const resolved = isTaskCompleted(dep);
                    const colTitle =
                      ALL_COLUMNS.find((c) => c.id === dep.columnId)?.title ?? '';
                    return (
                      <li
                        key={dep.id}
                        className="flex items-center justify-between gap-2 py-1.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          {resolved ? (
                            <CheckCircle2
                              className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                              aria-hidden="true"
                            />
                          ) : (
                            <Lock
                              className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400"
                              aria-hidden="true"
                            />
                          )}
                          <span
                            className={`truncate ${
                              resolved
                                ? 'text-slate-400 line-through dark:text-slate-500'
                                : 'font-medium text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {dep.title}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          {colTitle && (
                            <span className="text-[11px] text-slate-400 dark:text-slate-500">
                              {colTitle}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => removeBlocker(dep.id)}
                            aria-label={`Remove dependency ${dep.title}`}
                            title="Unlink dependency"
                            className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="mt-2 flex items-center gap-2">
                <select
                  id="task-dependency-select"
                  value={selectedBlockerId}
                  onChange={(e) => setSelectedBlockerId(e.target.value)}
                  disabled={availableBlockerCandidates.length === 0}
                  className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200 dark:focus:border-indigo-400"
                >
                  <option value="">
                    {availableBlockerCandidates.length === 0
                      ? 'No other tasks available to link'
                      : 'Select a prerequisite task…'}
                  </option>
                  {availableBlockerCandidates.map((candidate) => {
                    const colTitle =
                      ALL_COLUMNS.find((c) => c.id === candidate.columnId)?.title ?? '';
                    return (
                      <option key={candidate.id} value={candidate.id}>
                        [{colTitle}] {candidate.title}
                      </option>
                    );
                  })}
                </select>
                <button
                  type="button"
                  onClick={addSelectedBlocker}
                  disabled={!selectedBlockerId}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Link</span>
                </button>
              </div>

              {blockingOthers.length > 0 && (
                <p className="mt-1.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                  Blocks: {blockingOthers.map((t) => t.title).join(', ')}
                </p>
              )}
            </div>
          )}

          <div>
            <label
              htmlFor="task-due-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Due Date
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                id="task-due-input"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 tabular-nums focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => setDueDate(todayISO)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  dueDate === todayISO
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setDueDate(tomorrowISO)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  dueDate === tomorrowISO
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                Tomorrow
              </button>
              <button
                type="button"
                onClick={() => setDueDate(nextWeekISO)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  dueDate === nextWeekISO
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                +7 Days
              </button>
              {dueDate && (
                <button
                  type="button"
                  onClick={() => setDueDate('')}
                  className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="task-reminder-input"
              className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <Bell className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Reminder</span>
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <input
                id="task-reminder-input"
                type="datetime-local"
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 tabular-nums focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
              />
              <button
                type="button"
                onClick={() => setReminder(addMinutesLocalDateTimeISO(60))}
                className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                In 1 hr
              </button>
              <button
                type="button"
                onClick={() => setReminder(todayEveningReminder)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  reminder === todayEveningReminder
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                Today 5 PM
              </button>
              <button
                type="button"
                onClick={() => setReminder(tomorrowMorningReminder)}
                className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  reminder === tomorrowMorningReminder
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                    : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                Tomorrow 9 AM
              </button>
              {reminder && (
                <button
                  type="button"
                  onClick={() => setReminder('')}
                  className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          <div>
            <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <Repeat className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
              <span>Repeat</span>
            </span>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {RECURRENCE_OPTIONS.map((opt) => {
                const active = recurrence === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setRecurrence(opt.id)}
                    className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                      active
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400 dark:hover:bg-slate-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {recurrence !== 'none' && (
              <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                When completed, a fresh {recurrence} occurrence is automatically added to Backlog.
              </p>
            )}
          </div>

          {/* Save current edited task as template (Edit mode) */}
          {task && isSavingTemplate && (
            <div className="border-t border-slate-100 pt-3 dark:border-slate-800/80">
              <div className="flex items-center gap-2">
                <input
                  ref={templateNameInputRef}
                  type="text"
                  value={templateNameDraft}
                  onChange={(e) => setTemplateNameDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      confirmSaveTemplate();
                    }
                  }}
                  placeholder="Template name (e.g. Bug Report)"
                  aria-label="Template name"
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-400"
                />
                <button
                  type="button"
                  onClick={confirmSaveTemplate}
                  disabled={!templateNameDraft.trim()}
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
                >
                  Save Template
                </button>
                <button
                  type="button"
                  onClick={() => setIsSavingTemplate(false)}
                  className="px-2 py-1.5 text-xs text-slate-500 hover:text-slate-800 whitespace-nowrap shrink-0 dark:text-slate-400 dark:hover:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-2">
              {task && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    onDelete(task.id);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 dark:text-red-400 dark:hover:bg-red-950/50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              )}
              {task && !isSavingTemplate && (
                <button
                  type="button"
                  onClick={openSaveTemplatePrompt}
                  disabled={!canSaveTemplate}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-medium text-indigo-600 hover:bg-indigo-50 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {templateNotice ? templateNotice : 'Save as template'}
                  </span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!title.trim()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-40 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:bg-indigo-500 dark:hover:bg-indigo-600"
              >
                {task ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
