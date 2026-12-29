import {
  calendarMonth,
  type CalendarValue,
} from '../../../src/v2/utils/reportPeriod';

export function periodOptions(dates: CalendarValue[]) {
  const months = [...new Set(dates.map(calendarMonth).filter(Boolean))]
    .sort()
    .reverse();
  const names = new Intl.DateTimeFormat('tr-TR', {
    month: 'long',
    year: 'numeric',
    timeZone: 'Europe/Istanbul',
  });
  return months.map((id) => ({
    id,
    name: names.format(new Date(id + '-15T12:00:00+03:00')),
  }));
}

export function personOptions(rows: { id?: string; name?: string }[]) {
  const people = new Map<string, string>();
  for (const row of rows) if (row.id && row.name) people.set(row.id, row.name);
  return [...people]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}
