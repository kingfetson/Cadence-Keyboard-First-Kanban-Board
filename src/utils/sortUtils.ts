import { ColumnId, ColumnSortOption, Priority, Task } from '../types/kanban';

const PRIORITY_RANK: Record<Priority, number> = {
  [Priority.Urgent]: 0,
  [Priority.High]: 1,
  [Priority.Medium]: 2,
  [Priority.Low]: 3,
};

export function compareTasksByDueDate(a: Task, b: Task): number {
  if (a.dueDate && b.dueDate) {
    const cmp = a.dueDate.localeCompare(b.dueDate);
    if (cmp !== 0) return cmp;
  } else if (a.dueDate && !b.dueDate) {
    return -1;
  } else if (!a.dueDate && b.dueDate) {
    return 1;
  }

  return PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
}

export function compareTasksByPriority(a: Task, b: Task): number {
  const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (rankDiff !== 0) return rankDiff;

  if (a.dueDate && b.dueDate) {
    return a.dueDate.localeCompare(b.dueDate);
  }
  if (a.dueDate && !b.dueDate) return -1;
  if (!a.dueDate && b.dueDate) return 1;
  return 0;
}

/**
 * Returns a new Task[] where tasks belonging to `columnId` are sorted
 * according to `sortBy`, preserving the relative slots of all other columns.
 */
export function sortColumnInTaskList(
  tasks: Task[],
  columnId: ColumnId,
  sortBy: ColumnSortOption
): Task[] {
  if (sortBy === 'manual') return tasks;

  const comparator =
    sortBy === 'dueDate' ? compareTasksByDueDate : compareTasksByPriority;

  const colTasks = tasks.filter((t) => t.columnId === columnId);
  if (colTasks.length <= 1) return tasks;

  const sortedColTasks = [...colTasks].sort(comparator);

  // Check if order actually changed
  const orderChanged = sortedColTasks.some((t, i) => t.id !== colTasks[i].id);
  if (!orderChanged) return tasks;

  let colCursor = 0;
  return tasks.map((t) =>
    t.columnId === columnId ? sortedColTasks[colCursor++] : t
  );
}

export function getSortOptionLabel(sortBy: ColumnSortOption): string {
  switch (sortBy) {
    case 'dueDate':
      return 'Due date (soonest first)';
    case 'priority':
      return 'Priority (highest first)';
    default:
      return 'Manual order';
  }
}
