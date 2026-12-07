import { ColumnId, Priority, TaskTemplate } from '../types/kanban';

export function createDefaultTemplates(): TaskTemplate[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'tpl-meeting-prep',
      name: 'Meeting Prep',
      title: 'Meeting Prep: ',
      description:
        '1. Review agenda & prior action items\n2. Confirm key decisions needed\n3. Share pre-read summary ahead of time',
      columnId: ColumnId.Today,
      priority: Priority.Medium,
      tags: ['meeting', 'prep'],
      subtasks: [
        { title: 'Review agenda & prior action items' },
        { title: 'Confirm key decisions needed' },
        { title: 'Share pre-read summary ahead of time' },
      ],
      dueOffsetDays: 0,
      createdAt: now,
    },
    {
      id: 'tpl-bug-report',
      name: 'Bug Report',
      title: 'Fix bug: ',
      description:
        'Steps to reproduce:\n- \n\nExpected vs actual behavior:\n- \n\nImpact & affected area:',
      columnId: ColumnId.Backlog,
      priority: Priority.High,
      tags: ['bug'],
      dueOffsetDays: 1,
      createdAt: now,
    },
    {
      id: 'tpl-code-review',
      name: 'Design & Code Review',
      title: 'Review: ',
      description:
        'Verify edge cases, keyboard accessibility, visual spacing, and test coverage before sign-off.',
      columnId: ColumnId.InProgress,
      priority: Priority.Medium,
      tags: ['review'],
      subtasks: [
        { title: 'Verify edge cases and error states' },
        { title: 'Check keyboard navigation & contrast' },
        { title: 'Confirm build and test coverage' },
      ],
      dueOffsetDays: 0,
      createdAt: now,
    },
  ];
}
