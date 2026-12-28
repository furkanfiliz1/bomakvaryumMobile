import type { Sale } from '../types/sale';
import type { Expense } from '../types/expense';
import type { Purchase } from '../types/purchase';
import type { Collection } from '../types/collection';
import type { CashTransaction } from '../types/cash';
import type { FryBatch } from '../types/breeding';
import type { TankStock } from '../types/tank';
import { calendarDay, calendarMonth, inPeriod } from './reportPeriod';
import { categoryLabel } from './expenseCategories';
import { estimatedSaleValue } from './stockPurpose';

export function dashboardFinance(
  data: {
    sales: Sale[];
    expenses: Expense[];
    purchases: Purchase[];
    payments: Collection[];
    cash: CashTransaction[];
  },
  period: string,
  today: string,
) {
  const sales = data.sales.filter((x) => inPeriod(x.date, period));
  const expenses = data.expenses.filter((x) => inPeriod(x.date, period));
  const purchases = data.purchases.filter((x) => inPeriod(x.date, period));
  const payments = data.payments.filter((x) => inPeriod(x.date, period));
  const sum = <T>(rows: T[], amount: (row: T) => number | undefined) =>
    rows.reduce((n, row) => n + Number(amount(row) || 0), 0);
  const paid = new Map<string, number>();
  for (const p of data.payments) {
    const day = calendarDay(p.date);
    if (!p.saleId || !day || day > today) continue;
    paid.set(
      p.saleId,
      (paid.get(p.saleId) || 0) + Number(p.collectedAmount || 0),
    );
  }
  const owed = (s: Sale) =>
    Math.max(0, Number(s.total || 0) - (paid.get(s.id || '') || 0));
  const revenue = sum(sales, (x) => x.total);
  const expense = sum(expenses, (x) => x.amount);
  const purchase = sum(purchases, (x) => x.totalCostWithShipping);
  const collected = sum(payments, (x) => x.collectedAmount);
  const balance = sum(
    data.cash,
    (x) => (x.type === 'income' ? 1 : -1) * Number(x.amount || 0),
  );
  const receivable = sum(data.sales, owed);
  const paidForPeriodSales = revenue - sum(sales, owed);
  const months = new Map<
    string,
    { sales: number; expenses: number; purchases: number }
  >();
  const add = (
    date: Sale['date'] | Expense['date'] | Purchase['date'],
    field: 'sales' | 'expenses' | 'purchases',
    amount: number,
  ) => {
    const month = calendarMonth(date);
    if (!month) return;
    const row = months.get(month) || { sales: 0, expenses: 0, purchases: 0 };
    row[field] += Number(amount || 0);
    months.set(month, row);
  };
  sales.forEach((x) => add(x.date, 'sales', x.total));
  expenses.forEach((x) => add(x.date, 'expenses', x.amount));
  purchases.forEach((x) => add(x.date, 'purchases', x.totalCostWithShipping));
  const recent = [
    ...sales.map((x) => ({
      id: 'sale:' + x.id,
      type: 'Satış',
      label: x.customerName || 'Müşteri',
      amount: x.total,
      date: calendarDay(x.date),
    })),
    ...expenses.map((x) => ({
      id: 'expense:' + x.id,
      type: 'Gider',
      label: categoryLabel(x.category),
      amount: x.amount,
      date: calendarDay(x.date),
    })),
    ...purchases.map((x) => ({
      id: 'purchase:' + x.id,
      type: 'Alış',
      label: (x.items?.length || 0) + ' grup alış',
      amount: x.totalCostWithShipping,
      date: calendarDay(x.date),
    })),
    ...payments.map((x) => ({
      id: 'payment:' + x.id,
      type: 'Tahsilat',
      label: x.customerName,
      amount: x.collectedAmount,
      date: calendarDay(x.date),
    })),
  ].sort((a, b) => b.date.localeCompare(a.date));
  const byFish = new Map<
    string,
    { name: string; quantity: number; revenue: number }
  >();
  for (const sale of sales) {
    const subtotal = (sale.items || []).reduce(
      (n, item) => n + Number(item.total || 0),
      0,
    );
    for (const item of sale.items || []) {
      const key = item.fishId || item.fishName || 'unknown';
      const row = byFish.get(key) || {
        name: item.fishName || 'Belirsiz',
        quantity: 0,
        revenue: 0,
      };
      row.quantity += Number(item.soldQuantity ?? item.quantity ?? 0);
      row.revenue += subtotal
        ? (Number(item.total || 0) * Number(sale.total || 0)) / subtotal
        : 0;
      byFish.set(key, row);
    }
  }
  return {
    revenue,
    expense,
    purchase,
    collected,
    balance,
    receivable,
    paidForPeriodSales,
    salesCount: sales.length,
    expenseCount: expenses.length,
    purchaseCount: purchases.length,
    paymentCount: payments.length,
    periodDifference: revenue - purchase - expense,
    months: [...months].sort(([a], [b]) => a.localeCompare(b)),
    recent,
    byFish: [...byFish.values()].sort((a, b) => b.revenue - a.revenue),
  };
}

export function dashboardStock(stocks: TankStock[]) {
  const exact = stocks.filter((s) => !s.unknown && !s.estimated);
  const estimated = stocks.filter((s) => !s.unknown && s.estimated);
  const groups = new Map<
    string,
    { name: string; exact: number; estimated: number; unknown: number }
  >();
  for (const stock of stocks) {
    const key = stock.fishTypeId || stock.fishTypeName || 'unknown';
    const row = groups.get(key) || {
      name: stock.fishTypeName || 'Belirsiz',
      exact: 0,
      estimated: 0,
      unknown: 0,
    };
    if (stock.unknown) row.unknown++;
    else row[stock.estimated ? 'estimated' : 'exact'] += stock.quantity;
    groups.set(key, row);
  }
  return {
    exact: exact.reduce((n, s) => n + s.quantity, 0),
    estimated: estimated.reduce((n, s) => n + s.quantity, 0),
    unknown: stocks.filter((s) => s.unknown).length,
    purchaseCost: exact.reduce(
      (n, s) => n + s.quantity * Number(s.unitCost || 0),
      0,
    ),
    exactSaleValue: exact.reduce((n, s) => n + estimatedSaleValue(s), 0),
    estimatedSaleValue: estimated.reduce(
      (n, s) => n + estimatedSaleValue(s),
      0,
    ),
    groups: [...groups.values()].sort((a, b) =>
      a.name.localeCompare(b.name, 'tr'),
    ),
  };
}

export function dashboardEggs(
  batches: FryBatch[],
  period: string,
  today: string,
) {
  const eggs = [
    ...new Map(
      batches
        .filter(
          (b) =>
            b.trackingVersion === 1 &&
            !b.parentBatchId &&
            !b.sourceBatchIds?.length &&
            b.intakeKind !== 'existing' &&
            b.spawnEventId &&
            b.eggCollectedOn &&
            b.eggCollectedOn.startsWith(period) &&
            b.eggCollectedOn <= today,
        )
        .map((b) => [b.spawnEventId, b]),
    ).values(),
  ];
  return {
    events: eggs.length,
    exact: eggs
      .filter((b) => b.eggCountKind === 'exact' && b.eggQuantity != null)
      .reduce((n, b) => n + (b.eggQuantity || 0), 0),
    estimated: eggs
      .filter((b) => b.eggCountKind === 'estimated' && b.eggQuantity != null)
      .reduce((n, b) => n + (b.eggQuantity || 0), 0),
    unknown: eggs.filter(
      (b) => b.eggCountKind === 'unknown' || b.eggQuantity == null,
    ).length,
  };
}
