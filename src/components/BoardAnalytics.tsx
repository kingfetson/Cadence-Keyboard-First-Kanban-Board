import { useMemo } from 'react';
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ALL_COLUMNS, ColumnId, Priority, Task } from '../types/kanban';
import { addDaysLocalISO, formatShortDate, toLocalISODate } from '../utils/dateUtils';

interface BoardAnalyticsProps {
  tasks: Task[];
  isDark: boolean;
}

function toDayKey(raw?: string | null): string | null {
  if (!raw) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;
  return toLocalISODate(parsed);
}

interface TooltipPayloadItem {
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  label?: string;
  payload?: TooltipPayloadItem[];
}

function ChartTooltip({ active, label, payload }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900">
      <p className="font-display font-semibold text-slate-900 dark:text-slate-100">
        {label}
      </p>
      <div className="mt-1.5 space-y-1">
        {payload.map((entry) => (
          <div
            key={entry.name}
            className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300"
          >
            <span className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-xs"
                style={{ backgroundColor: entry.color }}
                aria-hidden="true"
              />
              <span>{entry.name}</span>
            </span>
            <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
              {entry.value ?? 0}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface PriorityDatum {
  priority: Priority;
  label: string;
  count: number;
  activeCount: number;
  share: number;
  color: string;
}

interface PriorityTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: PriorityDatum }>;
}

function PriorityTooltip({ active, payload }: PriorityTooltipProps) {
  const datum = payload?.[0]?.payload;
  if (!active || !datum) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-md dark:border-slate-700 dark:bg-slate-900">
      <p className="flex items-center gap-1.5 font-display font-semibold text-slate-900 dark:text-slate-100">
        <span
          className="inline-block h-2 w-2 rounded-xs"
          style={{ backgroundColor: datum.color }}
          aria-hidden="true"
        />
        <span>{datum.label}</span>
      </p>
      <div className="mt-1.5 space-y-1">
        <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
          <span>Tasks</span>
          <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
            {datum.count} ({datum.share}%)
          </span>
        </div>
        <div className="flex items-center justify-between gap-4 text-slate-600 dark:text-slate-300">
          <span>Open</span>
          <span className="font-mono font-medium text-slate-900 tabular-nums dark:text-slate-100">
            {datum.activeCount}
          </span>
        </div>
      </div>
    </div>
  );
}

const PRIORITY_COLORS: Record<Priority, string> = {
  [Priority.Urgent]: '#DC2626',
  [Priority.High]: '#D97706',
  [Priority.Medium]: '#0284C7',
  [Priority.Low]: '#94A3B8',
};

const PRIORITY_CHART_SERIES: ReadonlyArray<{ priority: Priority; label: string }> = [
  { priority: Priority.Low, label: 'Low' },
  { priority: Priority.Medium, label: 'Medium' },
  { priority: Priority.High, label: 'High' },
  { priority: Priority.Urgent, label: 'Urgent' },
];

export function BoardAnalytics({ tasks, isDark }: BoardAnalyticsProps) {
  const todayISO = addDaysLocalISO(0);

  const metrics = useMemo(() => {
    const total = tasks.length;
    const archived = tasks.filter((t) => t.columnId === ColumnId.Archive).length;
    const done = tasks.filter(
      (t) => t.columnId === ColumnId.Done || t.columnId === ColumnId.Archive
    ).length;
    const active = tasks.filter(
      (t) => t.columnId === ColumnId.Today || t.columnId === ColumnId.InProgress
    ).length;
    const overdue = tasks.filter(
      (t) =>
        t.columnId !== ColumnId.Done &&
        t.columnId !== ColumnId.Archive &&
        Boolean(t.dueDate) &&
        (t.dueDate as string) < todayISO
    ).length;
    const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

    return { total, done, archived, active, overdue, completionRate };
  }, [tasks, todayISO]);

  const columnDistributionData = useMemo(() => {
    return ALL_COLUMNS.map((col) => {
      const colTasks = tasks.filter((t) => t.columnId === col.id);
      return {
        name: col.title,
        Urgent: colTasks.filter((t) => t.priority === Priority.Urgent).length,
        High: colTasks.filter((t) => t.priority === Priority.High).length,
        Medium: colTasks.filter((t) => t.priority === Priority.Medium).length,
        Low: colTasks.filter((t) => t.priority === Priority.Low).length,
        total: colTasks.length,
      };
    });
  }, [tasks]);

  const priorityDistributionData = useMemo<PriorityDatum[]>(() => {
    const total = tasks.length;
    return PRIORITY_CHART_SERIES.map(({ priority, label }) => {
      const matching = tasks.filter((t) => t.priority === priority);
      const count = matching.length;
      const activeCount = matching.filter(
        (t) => t.columnId !== ColumnId.Done && t.columnId !== ColumnId.Archive
      ).length;
      return {
        priority,
        label,
        count,
        activeCount,
        share: total > 0 ? Math.round((count / total) * 100) : 0,
        color: PRIORITY_COLORS[priority],
      };
    });
  }, [tasks]);

  const prioritySummary = useMemo(() => {
    const total = tasks.length;
    const elevatedCount = tasks.filter(
      (t) => t.priority === Priority.High || t.priority === Priority.Urgent
    ).length;
    const elevatedShare = total > 0 ? Math.round((elevatedCount / total) * 100) : 0;
    return { elevatedCount, elevatedShare };
  }, [tasks]);

  const completionTrendData = useMemo(() => {
    const days: { iso: string; label: string; Completed: number; Created: number }[] = [];
    for (let offset = -6; offset <= 0; offset++) {
      const iso = addDaysLocalISO(offset);
      days.push({
        iso,
        label: offset === 0 ? 'Today' : formatShortDate(iso),
        Completed: 0,
        Created: 0,
      });
    }

    const dayIndexMap = new Map(days.map((d, idx) => [d.iso, idx]));

    for (const task of tasks) {
      const createdKey = toDayKey(task.createdAt);
      if (createdKey && dayIndexMap.has(createdKey)) {
        const idx = dayIndexMap.get(createdKey)!;
        days[idx].Created += 1;
      }

      if (task.columnId === ColumnId.Done || task.columnId === ColumnId.Archive) {
        const completedKey = toDayKey(task.completedAt) ?? toDayKey(task.updatedAt);
        if (completedKey && dayIndexMap.has(completedKey)) {
          const idx = dayIndexMap.get(completedKey)!;
          days[idx].Completed += 1;
        }
      }
    }

    return days;
  }, [tasks]);

  const axisTickColor = isDark ? '#94A3B8' : '#64748B';
  const gridStrokeColor = isDark ? '#1E293B' : '#E2E8F0';

  return (
    <section
      aria-label="Task distribution and completion analytics"
      className="mb-5 rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 border-b border-slate-200 sm:grid-cols-4 sm:divide-x sm:divide-y-0 dark:divide-slate-800 dark:border-slate-800">
        <div className="px-5 py-3.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Tasks
          </p>
          <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {metrics.total}
          </p>
        </div>

        <div className="px-5 py-3.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Completed
          </p>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-display text-xl font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
              {metrics.done}
            </span>
            <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {metrics.completionRate}%
            </span>
            {metrics.archived > 0 && (
              <span className="text-xs text-slate-400 tabular-nums dark:text-slate-500">
                ({metrics.archived} archived)
              </span>
            )}
          </div>
        </div>

        <div className="px-5 py-3.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Active Focus
          </p>
          <p className="mt-1 font-display text-xl font-semibold text-slate-900 tabular-nums dark:text-slate-100">
            {metrics.active}
          </p>
        </div>

        <div className="px-5 py-3.5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Overdue
          </p>
          <p
            className={`mt-1 font-display text-xl font-semibold tabular-nums ${
              metrics.overdue > 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            {metrics.overdue}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
        {/* Column Distribution Chart */}
        <div className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Column Distribution
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tasks by workflow stage and priority
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              {(
                [
                  { label: 'Urgent', color: PRIORITY_COLORS[Priority.Urgent] },
                  { label: 'High', color: PRIORITY_COLORS[Priority.High] },
                  { label: 'Medium', color: PRIORITY_COLORS[Priority.Medium] },
                  { label: 'Low', color: PRIORITY_COLORS[Priority.Low] },
                ] as const
              ).map((item) => (
                <span key={item.label} className="inline-flex items-center gap-1.5">
                  <span
                    className="inline-block h-2 w-2 rounded-xs"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                </span>
              ))}
            </div>
          </div>

          <div className="h-52 w-full">
            {tasks.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                Add tasks to view column distribution
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={columnDistributionData}
                  margin={{ top: 6, right: 8, left: -20, bottom: 0 }}
                  barSize={28}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={gridStrokeColor}
                  />
                  <XAxis
                    dataKey="name"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.04)',
                    }}
                    content={<ChartTooltip />}
                  />
                  <Bar
                    dataKey="Low"
                    stackId="priority"
                    fill={PRIORITY_COLORS[Priority.Low]}
                    radius={[0, 0, 2, 2]}
                  />
                  <Bar
                    dataKey="Medium"
                    stackId="priority"
                    fill={PRIORITY_COLORS[Priority.Medium]}
                  />
                  <Bar
                    dataKey="High"
                    stackId="priority"
                    fill={PRIORITY_COLORS[Priority.High]}
                  />
                  <Bar
                    dataKey="Urgent"
                    stackId="priority"
                    fill={PRIORITY_COLORS[Priority.Urgent]}
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Priority Distribution Chart */}
        <section
          aria-label="Priority distribution"
          className="border-t border-slate-200 p-5 lg:border-t-0 lg:border-l dark:border-slate-800"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Priority Distribution
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Task count across Low, Medium, High, and Urgent
              </p>
            </div>

            {tasks.length > 0 && (
              <span className="font-mono text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {prioritySummary.elevatedCount} high/urgent · {prioritySummary.elevatedShare}%
              </span>
            )}
          </div>

          <div className="h-52 w-full">
            {tasks.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                Add tasks to view priority distribution
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={priorityDistributionData}
                  margin={{ top: 20, right: 8, left: -20, bottom: 0 }}
                  barSize={36}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke={gridStrokeColor}
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTickColor, fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: axisTickColor, fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{
                      fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(15, 23, 42, 0.04)',
                    }}
                    content={<PriorityTooltip />}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {priorityDistributionData.map((entry) => (
                      <Cell key={entry.priority} fill={entry.color} />
                    ))}
                    <LabelList
                      dataKey="count"
                      position="top"
                      fill={axisTickColor}
                      fontSize={11}
                      className="font-mono tabular-nums"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* 7-Day Completion Trend Chart */}
        <div className="border-t border-slate-200 p-5 lg:col-span-2 xl:col-span-1 xl:border-t-0 xl:border-l dark:border-slate-800">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Completion Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tasks completed vs. created over the last 7 days
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs bg-emerald-600"
                  aria-hidden="true"
                />
                <span>Completed</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-xs bg-indigo-600"
                  aria-hidden="true"
                />
                <span>Created</span>
              </span>
            </div>
          </div>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={completionTrendData}
                margin={{ top: 6, right: 12, left: -20, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="completedFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#16A34A" stopOpacity={0.24} />
                    <stop offset="95%" stopColor="#16A34A" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke={gridStrokeColor}
                />
                <XAxis
                  dataKey="label"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: axisTickColor, fontSize: 11 }}
                />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  dataKey="Completed"
                  stroke="#16A34A"
                  strokeWidth={2}
                  fill="url(#completedFill)"
                  activeDot={{ r: 4, strokeWidth: 0, fill: '#16A34A' }}
                />
                <Line
                  type="monotone"
                  dataKey="Created"
                  stroke="#4F46E5"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={{ r: 3, fill: '#4F46E5', strokeWidth: 0 }}
                  activeDot={{ r: 4, strokeWidth: 0, fill: '#4F46E5' }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </section>
  );
}
