import { X } from 'lucide-react';

interface ShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Navigation',
    items: [
      { keys: ['↑', '↓'], alt: ['J', 'K'], label: 'Move between tasks in column' },
      { keys: ['←', '→'], alt: ['H', 'L'], label: 'Switch between columns' },
      { keys: ['1', '2', '3', '4'], label: 'Jump directly to column' },
      { keys: ['5'], alt: ['V'], label: 'Switch to / toggle Archive view' },
      { keys: ['/'], label: 'Focus instant search' },
      { keys: ['A'], label: 'Toggle analytics overview' },
      { keys: ['F'], label: 'Toggle Focus Mode' },
      { keys: ['Y'], label: 'Toggle Recent Activity panel' },
      { keys: ['S'], label: 'Sort column (due date / priority)' },
      { keys: ['Esc'], label: 'Clear search or exit Focus Mode' },
    ],
  },
  {
    title: 'Task Actions',
    items: [
      { keys: ['Shift', '← / →'], alt: ['[', ']'], label: 'Move task to adjacent column' },
      { keys: ['Shift', '↑ / ↓'], label: 'Reorder task within column' },
      { keys: ['C'], label: 'Quick-add task in active column' },
      { keys: ['N'], label: 'Open full new task dialog' },
      { keys: ['E'], alt: ['Enter'], label: 'Edit selected task' },
      { keys: ['P'], label: 'Cycle task priority' },
      { keys: ['X'], label: 'Move selected task to Archive' },
      { keys: ['R'], label: 'Restore archived task to Done' },
      { keys: ['M'], label: 'Toggle multi-select mode' },
      { keys: ['Del'], alt: ['Backspace'], label: 'Delete selected task' },
      { keys: ['Z'], label: 'Undo last board change' },
    ],
  },
];

export function ShortcutsModal({ isOpen, onClose }: ShortcutsModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="shortcuts-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Keyboard Shortcuts
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Navigate, triage, and reorder tasks without leaving the keyboard.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {group.title}
              </h3>
              <ul className="mt-3 space-y-2.5">
                {group.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="text-slate-600 dark:text-slate-400">{item.label}</span>
                    <span className="flex shrink-0 items-center gap-1">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="inline-flex h-5 min-w-5 items-center justify-center rounded border border-slate-200 bg-slate-50 px-1.5 font-mono text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-6 flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
