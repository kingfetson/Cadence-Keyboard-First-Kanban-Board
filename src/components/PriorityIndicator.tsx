import { PRIORITY_CONFIG, Priority } from '../types/kanban';

interface PriorityIndicatorProps {
  priority: Priority;
  className?: string;
}

export function PriorityIndicator({ priority, className = '' }: PriorityIndicatorProps) {
  const meta = PRIORITY_CONFIG[priority];

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium ${meta.textClass} ${className}`}
    >
      <svg
        width="12"
        height="12"
        viewBox="0 0 12 12"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="7.5"
          width="2"
          height="3.5"
          rx="0.5"
          fill="currentColor"
          opacity={meta.bars >= 1 ? 1 : 0.25}
        />
        <rect
          x="4"
          y="5.5"
          width="2"
          height="5.5"
          rx="0.5"
          fill="currentColor"
          opacity={meta.bars >= 2 ? 1 : 0.25}
        />
        <rect
          x="7"
          y="3.5"
          width="2"
          height="7.5"
          rx="0.5"
          fill="currentColor"
          opacity={meta.bars >= 3 ? 1 : 0.25}
        />
        <rect
          x="10"
          y="1.5"
          width="2"
          height="9.5"
          rx="0.5"
          fill="currentColor"
          opacity={meta.bars >= 4 ? 1 : 0.25}
        />
      </svg>
      <span>{meta.label}</span>
    </span>
  );
}
