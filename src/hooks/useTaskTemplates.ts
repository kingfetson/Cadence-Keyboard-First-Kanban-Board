import { useCallback, useEffect, useState } from 'react';
import { createDefaultTemplates } from '../data/initialTemplates';
import { ColumnId, Priority, RecurrenceFrequency, TaskTemplate } from '../types/kanban';
import { sanitizeTags } from '../utils/tagUtils';

const TEMPLATES_STORAGE_KEY = 'cadence_task_templates_v1';

export interface SaveTemplateInput {
  name: string;
  title: string;
  description: string;
  columnId: ColumnId;
  priority: Priority;
  tags: string[];
  subtasks?: Array<{ title: string; completed?: boolean }>;
  dueOffsetDays: number | null;
  recurrence?: RecurrenceFrequency | null;
}

function loadSavedTemplates(): TaskTemplate[] {
  try {
    const raw = window.localStorage.getItem(TEMPLATES_STORAGE_KEY);
    if (!raw) {
      return createDefaultTemplates();
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed;
    }
    return createDefaultTemplates();
  } catch {
    return createDefaultTemplates();
  }
}

export function useTaskTemplates() {
  const [templates, setTemplates] = useState<TaskTemplate[]>(loadSavedTemplates);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        TEMPLATES_STORAGE_KEY,
        JSON.stringify(templates)
      );
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [templates]);

  const saveTemplate = useCallback(
    (input: SaveTemplateInput): TaskTemplate => {
      const cleanName = input.name.trim();
      const now = new Date().toISOString();
      const normalizedTags = sanitizeTags(input.tags);

      const newTemplate: TaskTemplate = {
        id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: cleanName,
        title: input.title,
        description: input.description,
        columnId: input.columnId,
        priority: input.priority,
        tags: normalizedTags,
        subtasks: (input.subtasks ?? [])
          .map((s) => ({ title: s.title.trim(), completed: Boolean(s.completed) }))
          .filter((s) => s.title.length > 0),
        dueOffsetDays: input.dueOffsetDays,
        recurrence: input.recurrence ?? null,
        createdAt: now,
      };

      setTemplates((prev) => {
        const existingIndex = prev.findIndex(
          (t) => t.name.toLowerCase() === cleanName.toLowerCase()
        );
        if (existingIndex !== -1) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...newTemplate,
            id: prev[existingIndex].id,
          };
          return updated;
        }
        return [newTemplate, ...prev];
      });

      return newTemplate;
    },
    []
  );

  const deleteTemplate = useCallback((templateId: string) => {
    setTemplates((prev) => prev.filter((t) => t.id !== templateId));
  }, []);

  const restoreDefaultTemplates = useCallback(() => {
    setTemplates(createDefaultTemplates());
  }, []);

  return {
    templates,
    saveTemplate,
    deleteTemplate,
    restoreDefaultTemplates,
  };
}
