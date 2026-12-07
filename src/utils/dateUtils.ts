export function toLocalISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysLocalISO(daysOffset: number): string {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + daysOffset);
  return toLocalISODate(date);
}

export function getDaysOffsetFromToday(isoDate: string | null): number | null {
  if (!isoDate) return null;
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return null;

  const target = new Date(year, month - 1, day, 12, 0, 0, 0);
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function formatShortDate(isoDate: string): string {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return isoDate;

  const date = new Date(year, month - 1, day);
  const currentYear = new Date().getFullYear();
  const options: Intl.DateTimeFormatOptions =
    year === currentYear
      ? { month: 'short', day: 'numeric' }
      : { month: 'short', day: 'numeric', year: 'numeric' };

  return date.toLocaleDateString('en-US', options);
}

export type DueDateTone = 'overdue' | 'today' | 'upcoming' | 'done';

export interface DueDateDisplay {
  label: string;
  tone: DueDateTone;
  isUrgentOrToday: boolean;
}

export function getDueDateDisplay(
  dueDate: string | null,
  isDone: boolean
): DueDateDisplay | null {
  if (!dueDate) return null;

  const todayISO = addDaysLocalISO(0);
  const tomorrowISO = addDaysLocalISO(1);
  const formatted = formatShortDate(dueDate);

  if (isDone) {
    return {
      label: formatted,
      tone: 'done',
      isUrgentOrToday: false,
    };
  }

  if (dueDate < todayISO) {
    return {
      label: `Overdue · ${formatted}`,
      tone: 'overdue',
      isUrgentOrToday: true,
    };
  }

  if (dueDate === todayISO) {
    return {
      label: 'Due today',
      tone: 'today',
      isUrgentOrToday: true,
    };
  }

  if (dueDate === tomorrowISO) {
    return {
      label: 'Tomorrow',
      tone: 'upcoming',
      isUrgentOrToday: false,
    };
  }

  return {
    label: formatted,
    tone: 'upcoming',
    isUrgentOrToday: false,
  };
}

export function toLocalDateTimeISO(date: Date): string {
  const datePart = toLocalISODate(date);
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${datePart}T${hours}:${minutes}`;
}

export function addMinutesLocalDateTimeISO(minutesOffset: number): string {
  const date = new Date(Date.now() + minutesOffset * 60_000);
  return toLocalDateTimeISO(date);
}

export function getReminderPresetISO(
  daysOffset: number,
  hours: number,
  minutes = 0
): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  date.setHours(hours, minutes, 0, 0);
  return toLocalDateTimeISO(date);
}

export function parseLocalDateTime(raw?: string | null): Date | null {
  if (!raw) return null;
  const [datePart, timePart] = raw.split('T');
  if (!datePart || !timePart) return null;
  const [year, month, day] = datePart.split('-').map(Number);
  const [hour, minute] = timePart.split(':').map(Number);
  if (
    !year ||
    !month ||
    !day ||
    Number.isNaN(hour) ||
    Number.isNaN(minute)
  ) {
    return null;
  }
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

export interface ReminderDisplay {
  label: string;
  isDueOrPast: boolean;
}

export function getReminderDisplay(
  reminder: string | null | undefined,
  isCompleted: boolean
): ReminderDisplay | null {
  const parsed = parseLocalDateTime(reminder);
  if (!parsed) return null;

  const datePart = toLocalISODate(parsed);
  const todayISO = addDaysLocalISO(0);
  const tomorrowISO = addDaysLocalISO(1);

  const timeFormatted = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  const dayLabel =
    datePart === todayISO
      ? 'Today'
      : datePart === tomorrowISO
      ? 'Tomorrow'
      : formatShortDate(datePart);

  const isDueOrPast = !isCompleted && parsed.getTime() <= Date.now();

  return {
    label: `${dayLabel} · ${timeFormatted}`,
    isDueOrPast,
  };
}

export interface ArchivedDateDisplay {
  label: string;
  fullTitle: string;
  dayISO: string;
}

export function formatArchivedDate(
  raw?: string | null
): ArchivedDateDisplay | null {
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const formatted = formatShortDate(raw);
    return {
      label: formatted,
      fullTitle: formatted,
      dayISO: raw,
    };
  }

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return null;

  const dayISO = toLocalISODate(parsed);
  const todayISO = addDaysLocalISO(0);
  const yesterdayISO = addDaysLocalISO(-1);

  const timeStr = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  const dayStr =
    dayISO === todayISO
      ? 'Today'
      : dayISO === yesterdayISO
      ? 'Yesterday'
      : formatShortDate(dayISO);

  const fullTitle = parsed.toLocaleString('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  return {
    label: `${dayStr} · ${timeStr}`,
    fullTitle,
    dayISO,
  };
}

function parseLocalISODate(isoDate: string): Date | null {
  const [yearStr, monthStr, dayStr] = isoDate.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  if (!year || !month || !day) return null;
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

function advanceDateByFrequency(
  base: Date,
  frequency: 'daily' | 'weekly' | 'monthly'
): Date {
  const next = new Date(base.getTime());
  if (frequency === 'daily') {
    next.setDate(next.getDate() + 1);
    return next;
  }
  if (frequency === 'weekly') {
    next.setDate(next.getDate() + 7);
    return next;
  }
  // Monthly: clamp day to target month length (e.g. Jan 31 -> Feb 28)
  const targetMonth = next.getMonth() + 1;
  const originalDay = next.getDate();
  next.setDate(1);
  next.setMonth(targetMonth);
  const daysInTargetMonth = new Date(
    next.getFullYear(),
    next.getMonth() + 1,
    0
  ).getDate();
  next.setDate(Math.min(originalDay, daysInTargetMonth));
  return next;
}

export function getNextRecurrenceDueDate(
  currentDueDate: string | null,
  frequency: 'daily' | 'weekly' | 'monthly'
): string | null {
  if (!currentDueDate) return null;
  const todayISO = addDaysLocalISO(0);
  const today = parseLocalISODate(todayISO) ?? new Date();
  const parsed = parseLocalISODate(currentDueDate);
  const anchor = parsed && currentDueDate > todayISO ? parsed : today;
  return toLocalISODate(advanceDateByFrequency(anchor, frequency));
}

export function getNextRecurrenceReminder(
  currentReminder: string | null | undefined,
  frequency: 'daily' | 'weekly' | 'monthly'
): string | null {
  if (!currentReminder) return null;
  const parsed = parseLocalDateTime(currentReminder);
  if (!parsed) return null;

  const todayISO = addDaysLocalISO(0);
  const reminderDayISO = toLocalISODate(parsed);
  const anchorDay =
    reminderDayISO > todayISO
      ? parseLocalISODate(reminderDayISO) ?? parsed
      : parseLocalISODate(todayISO) ?? new Date();

  const nextDay = advanceDateByFrequency(anchorDay, frequency);
  nextDay.setHours(parsed.getHours(), parsed.getMinutes(), 0, 0);
  return toLocalDateTimeISO(nextDay);
}

export function getActivityDayKey(isoTimestamp: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoTimestamp)) return isoTimestamp;
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return addDaysLocalISO(0);
  return toLocalISODate(parsed);
}

export function getActivityDayLabel(dayISO: string): string {
  const todayISO = addDaysLocalISO(0);
  const yesterdayISO = addDaysLocalISO(-1);
  if (dayISO === todayISO) return 'Today';
  if (dayISO === yesterdayISO) return 'Yesterday';
  return formatShortDate(dayISO);
}

export function formatActivityTime(isoTimestamp: string): {
  timeLabel: string;
  fullTitle: string;
} {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoTimestamp)) {
    const formatted = formatShortDate(isoTimestamp);
    return { timeLabel: formatted, fullTitle: formatted };
  }
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return { timeLabel: '', fullTitle: isoTimestamp };
  }
  return {
    timeLabel: parsed.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    }),
    fullTitle: parsed.toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }),
  };
}
