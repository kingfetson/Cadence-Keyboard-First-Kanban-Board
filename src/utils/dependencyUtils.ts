import { ColumnId, Task } from '../types/kanban';

export function isTaskCompleted(task: Task): boolean {
  return task.columnId === ColumnId.Done || task.columnId === ColumnId.Archive;
}

export function sanitizeBlockedBy(
  blockedBy?: string[],
  selfTaskId?: string
): string[] {
  if (!Array.isArray(blockedBy)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const id of blockedBy) {
    if (typeof id !== 'string') continue;
    const trimmed = id.trim();
    if (!trimmed || trimmed === selfTaskId || seen.has(trimmed)) continue;
    seen.add(trimmed);
    result.push(trimmed);
  }
  return result;
}

/**
 * Returns true if making `taskId` depend on `candidateBlockerId`
 * would introduce a self-loop or circular dependency chain.
 */
export function wouldCreateCycle(
  taskId: string | null | undefined,
  candidateBlockerId: string,
  allTasks: Task[]
): boolean {
  if (!taskId) return false;
  if (candidateBlockerId === taskId) return true;

  const taskMap = new Map(allTasks.map((t) => [t.id, t]));
  const visited = new Set<string>();
  const queue: string[] = [candidateBlockerId];

  while (queue.length > 0) {
    const currentId = queue.shift()!;
    if (currentId === taskId) return true;
    if (visited.has(currentId)) continue;
    visited.add(currentId);

    const current = taskMap.get(currentId);
    if (!current?.blockedBy) continue;
    for (const parentId of current.blockedBy) {
      if (!visited.has(parentId)) {
        queue.push(parentId);
      }
    }
  }

  return false;
}

export interface TaskDependencySummary {
  blockers: Task[];
  activeBlockers: Task[];
  resolvedBlockers: Task[];
  isBlocked: boolean;
}

export function getTaskDependencySummary(
  task: Task,
  taskMap: Map<string, Task>
): TaskDependencySummary {
  const blockers: Task[] = [];
  const activeBlockers: Task[] = [];
  const resolvedBlockers: Task[] = [];

  for (const id of task.blockedBy ?? []) {
    const dep = taskMap.get(id);
    if (!dep) continue;
    blockers.push(dep);
    if (isTaskCompleted(dep)) {
      resolvedBlockers.push(dep);
    } else {
      activeBlockers.push(dep);
    }
  }

  return {
    blockers,
    activeBlockers,
    resolvedBlockers,
    isBlocked: activeBlockers.length > 0,
  };
}
