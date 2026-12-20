import { differenceInCalendarDays, format, isSameDay, isValid, parseISO, subDays } from 'date-fns';

/** A date stored as YYYY-MM-DD, such as a close date. Read as a local date, never UTC. */
export type PlainDate = string;

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});
const moneyShort = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumSignificantDigits: 3,
});

/** Whole dollars from cents: $48,000. */
export function formatMoney(cents: number): string {
  return money.format(Math.round(cents / 100));
}

/** A short amount for headline figures and chart labels: $1.52M, $935K. */
export function formatMoneyShort(cents: number): string {
  return moneyShort.format(Math.round(cents / 100));
}

export function centsToDollars(cents: number): number {
  return Math.round(cents / 100);
}

export function dollarsToCents(dollars: number): number {
  return Math.round(dollars * 100);
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}

export function formatCount(count: number, one: string, many: string = `${one}s`): string {
  return `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`;
}

function toDate(value: Date | string): Date {
  return typeof value === 'string' ? parseISO(value) : value;
}

/** "Jan 12, 2027". */
export function formatDate(value: Date | PlainDate): string {
  const date = toDate(value);
  return isValid(date) ? format(date, 'MMM d, yyyy') : '';
}

/** "Dec 1 to Dec 31, 2026", or "Dec 1, 2026 to Jan 31, 2027" across years. */
export function formatDateRange(from: Date | PlainDate, to: Date | PlainDate): string {
  const start = toDate(from);
  const end = toDate(to);
  const sameYear = isValid(start) && isValid(end) && start.getFullYear() === end.getFullYear();
  const first = sameYear ? format(start, 'MMM d') : formatDate(start);
  return `${first} to ${formatDate(end)}`;
}

/** "Wed, Dec 16, 2026". */
export function formatDayShort(value: Date | PlainDate): string {
  return format(toDate(value), 'EEE, MMM d, yyyy');
}

/** "Wednesday, December 16, 2026". */
export function formatDayLong(value: Date | PlainDate): string {
  return format(toDate(value), 'EEEE, MMMM d, yyyy');
}

/** "2:30 PM". */
export function formatTime(value: Date | string): string {
  return format(toDate(value), 'h:mm a');
}

/** "Jan 12, 2027 at 2:30 PM". */
export function formatDateTime(value: Date | string): string {
  return `${formatDate(value)} at ${formatTime(value)}`;
}

/** "Just now", "5 minutes ago", "2 hours ago", "Yesterday", then "Dec 14" or "Dec 14, 2025". */
export function formatRelative(value: Date | string, now: Date = new Date()): string {
  const date = toDate(value);
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes >= 0 && isSameDay(date, now)) {
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return minutes === 1 ? '1 minute ago' : `${minutes} minutes ago`;
    const hours = Math.floor(minutes / 60);
    return hours === 1 ? '1 hour ago' : `${hours} hours ago`;
  }
  if (isSameDay(date, subDays(now, 1))) return 'Yesterday';
  return date.getFullYear() === now.getFullYear()
    ? format(date, 'MMM d')
    : format(date, 'MMM d, yyyy');
}

/** When a follow-up is due: "3 days overdue", "Due today", "Due tomorrow", "Due Fri, Dec 18". */
export function formatDue(due: PlainDate, today: Date = new Date()): string {
  const days = differenceInCalendarDays(parseISO(due), today);
  if (days < 0) return days === -1 ? '1 day overdue' : `${-days} days overdue`;
  if (days === 0) return 'Due today';
  if (days === 1) return 'Due tomorrow';
  const date = parseISO(due);
  return date.getFullYear() === today.getFullYear()
    ? `Due ${format(date, 'EEE, MMM d')}`
    : `Due ${format(date, 'EEE, MMM d, yyyy')}`;
}

/** Today's date as YYYY-MM-DD, from the computer's clock. */
export function todayIso(now: Date = new Date()): PlainDate {
  return format(now, 'yyyy-MM-dd');
}

/** A website as a link: adds https:// when it's missing. */
export function websiteHref(website: string): string {
  return /^https?:\/\//i.test(website) ? website : `https://${website}`;
}
