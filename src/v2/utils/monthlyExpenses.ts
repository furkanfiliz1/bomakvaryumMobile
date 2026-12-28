import { categoryKey } from './expenseCategories';
import { calendarMonth, type CalendarValue } from './reportPeriod';
export const monthlyExpenses = [
  { id: 'kira', name: 'Kira', amount: 13000 },
  { id: 'artemia', name: 'Artemia' },
  { id: 'yem', name: 'Yem' },
  { id: 'doğalgaz', name: 'Doğalgaz' },
  { id: 'elektrik', name: 'Elektrik' },
  { id: 'su', name: 'Su' },
] as const;
export type MonthlyExpense = (typeof monthlyExpenses)[number];
type Entry = { category?: string; description?: string; date?: CalendarValue; monthKey?: string; amount?: number };
const normalize = (s = '') =>
  s
    .trim()
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
export function monthlyCategory(entry: Entry) {
  const key = categoryKey(entry.category);
  // Historical Artemia entries were entered under feed. One entry covers only one reminder.
  if ((key === 'yem' || key === 'diger') && /\b(?:artemia|artemya|artamia)\b/.test(normalize(entry.description)))
    return 'artemia';
  return monthlyExpenses.find((c) => categoryKey(c.id) === key)?.id;
}
export function recorded(entry: Entry | undefined, month: string, id: string) {
  return (
    !!entry &&
    Number(entry.amount) > 0 &&
    (calendarMonth(entry.date) || entry.monthKey) === month &&
    monthlyCategory(entry) === id
  );
}
export function outstanding(list: Entry[], month: string) {
  return monthlyExpenses.filter((c) => !list.some((e) => recorded(e, month, c.id)));
}
