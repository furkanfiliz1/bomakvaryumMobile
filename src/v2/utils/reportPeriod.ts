export type CalendarValue = Date | string | { toDate(): Date } | undefined | null;

const istanbul = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function calendarDay(value: CalendarValue) {
  if (!value) return '';
  if (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)) return value;
  const date = typeof value === 'string' ? new Date(value) : 'toDate' in value ? value.toDate() : value;
  return date && Number.isFinite(date.valueOf()) ? istanbul.format(date) : '';
}

export function displayDate(value: CalendarValue) {
  return calendarDay(value).split('-').reverse().join('.') || '—';
}

export function reportYears(current = Number(calendarDay(new Date()).slice(0, 4))) {
  const last = Math.max(2026, current);
  return Array.from({ length: last - 2023 + 1 }, (_, index) => last - index);
}

export function forYear<T extends { date: string | { toDate(): Date } }>(rows: T[], year: number): T[] {
  return rows.filter(({ date }) => inPeriod(date, String(year)));
}

export function dayNumber(value: CalendarValue) {
  return Date.parse(calendarDay(value));
}

export function calendarMonth(value: CalendarValue) {
  return calendarDay(value).slice(0, 7);
}

export function inPeriod(value: CalendarValue, period: string) {
  return !period || calendarMonth(value).startsWith(period);
}

export function inDateRange(value: CalendarValue, start?: CalendarValue, end?: CalendarValue) {
  const day = calendarDay(value);
  return (!start || day >= calendarDay(start)) && (!end || (!!day && day <= calendarDay(end)));
}

export function periodBounds(period: string): [Date | null, Date | null] {
  if (!period) return [null, null];
  const [year, month] = period.split('-').map(Number);
  const first = new Date(Date.UTC(year, month ? month - 1 : 0, 1, -3));
  const last = new Date(Date.UTC(year, month || 12, 1, -3) - 1);
  return [first, last];
}
