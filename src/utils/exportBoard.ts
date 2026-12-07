import { ALL_COLUMNS, Task } from '../types/kanban';
import { toLocalISODate } from './dateUtils';

export interface BoardExportPayload {
  board: string;
  version: number;
  exportedAt: string;
  columns: { id: string; title: string }[];
  tasks: Task[];
}

export function buildBoardExportPayload(tasks: Task[]): BoardExportPayload {
  return {
    board: 'Cadence — Product Board',
    version: 1,
    exportedAt: new Date().toISOString(),
    columns: ALL_COLUMNS.map((c) => ({ id: c.id, title: c.title })),
    tasks,
  };
}

export function exportBoardToJSON(tasks: Task[]): string {
  const payload = buildBoardExportPayload(tasks);
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const filename = `cadence-board-${toLocalISODate(new Date())}.json`;

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);

  return filename;
}
