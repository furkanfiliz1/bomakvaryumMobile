import { calendarDay, calendarMonth, inPeriod } from '../utils/reportPeriod';
import { money } from './ui';
import { useDataV2 } from './data';
import {
  calculateCustomerSalesReport,
  calculateProfitLossReport,
  calculateStockReport,
  calculateSupplierReport,
  calculateExpenseReport,
  calculateRegionSalesReport,
} from '../utils/reportCalculations';
import { dashboardFinance } from '../utils/mobileDashboard';
import { resolveSection, portion } from '../utils/partitions';
export const options = [
  ['sales', 'Satış raporu', 'shopping-cart'],
  ['customer', 'Müşteri satışları', 'users'],
  ['profit', 'Kâr / zarar', 'bar-chart-2'],
  ['stock', 'Stok raporu', 'package'],
  ['supplier', 'Tedarikçi alışları', 'truck'],
  ['expense', 'Gider raporu', 'credit-card'],
  ['cash', 'Nakit akışı', 'banknote'],
  ['region', 'Bölgesel satışlar', 'map'],
] as const;
export type Mode = (typeof options)[number][0];
type ReportRow = { label: string; value: string; detail: string };
export function useReportRows(mode: Mode | undefined, period: string) {
  const d = useDataV2();
  const today = calendarDay(new Date());
  const sales = d.sales.rows.filter((x) => inPeriod(x.date, period)),
    expenses = d.expenses.rows.filter((x) => inPeriod(x.date, period)),
    purchases = d.purchases.rows.filter((x) => inPeriod(x.date, period));
  const f = dashboardFinance(
    {
      sales: d.sales.rows,
      expenses: d.expenses.rows,
      purchases: d.purchases.rows,
      payments: d.payments.rows,
      cash: d.cash.rows,
    },
    period,
    today,
  );
  let rows: ReportRow[] = [];
  let ready = false;
  if (mode === 'sales') {
    ready = d.sales.ready;
    rows = f.byFish.map((r) => ({
      label: r.name,
      value: money(r.revenue),
      detail: r.quantity + ' adet',
    }));
  }
  if (mode === 'customer') {
    ready = d.sales.ready && d.customers.ready;
    rows = calculateCustomerSalesReport(sales, d.customers.rows).map((r) => ({
      label: r.customerName,
      value: money(r.totalRevenue),
      detail:
        r.salesCount + ' satış · ' + r.totalSales + ' adet · ' + (r.city || ''),
    }));
  }
  if (mode === 'profit') {
    ready = d.sales.ready && d.expenses.ready;
    const years = period
      ? [Number(period.slice(0, 4))]
      : [
          ...new Set(
            [...sales, ...expenses]
              .map((x) => Number(calendarMonth(x.date).slice(0, 4)))
              .filter(Boolean),
          ),
        ].sort();
    rows = years.flatMap((y) =>
      calculateProfitLossReport(sales, purchases, expenses, y)
        .filter(
          (_, i) => period.length !== 7 || Number(period.slice(5)) === i + 1,
        )
        .map((r) => ({
          label: r.month + ' ' + r.year,
          value: money(r.netProfit),
          detail:
            'Satış ' +
            money(r.totalRevenue) +
            ' · Alış maliyeti ' +
            money(r.totalCost) +
            ' · Gider ' +
            money(r.totalExpenses),
        })),
    );
  }
  if (mode === 'stock') {
    ready = d.ready;
    rows = d.current.stocks
      .filter((s) => s.quantity > 0 || s.unknown)
      .map((s) => {
        const tank = d.current.tanks.find((t) => t.id === s.tankId);
        const slot = tank && resolveSection(tank, s.sectionId || 'main')?.id;
        const name =
          d.current.rows.find((r) => r.tankId === s.tankId && r.slot === slot)
            ?.code || 'Konum belirsiz';
        const r = calculateStockReport([s])[0];
        return {
          label: name + ' · ' + r.fishName,
          value: portion(s),
          detail: s.unknown
            ? 'Sayım gerekli'
            : 'Alış maliyeti ' +
              money(r.totalCost) +
              ' · Satış değeri ' +
              money(r.estimatedValue),
        };
      });
  }
  if (mode === 'supplier') {
    ready = d.purchases.ready && d.suppliers.ready;
    rows = calculateSupplierReport(purchases, d.suppliers.rows).map((r) => ({
      label: r.supplierName,
      value: money(r.totalAmount),
      detail: r.purchaseCount + ' alış · ' + r.totalPurchases + ' adet',
    }));
  }
  if (mode === 'expense') {
    ready = d.expenses.ready;
    rows = calculateExpenseReport(expenses).map((r) => ({
      label: r.category,
      value: money(r.totalAmount),
      detail: r.itemCount + ' işlem · %' + r.percentage.toFixed(1),
    }));
  }
  if (mode === 'region') {
    ready = d.sales.ready && d.customers.ready;
    rows = calculateRegionSalesReport(sales, d.customers.rows).map((r) => ({
      label: r.city,
      value: money(r.totalRevenue),
      detail: r.totalSales + ' adet · ' + r.customerCount + ' kayıtlı müşteri',
    }));
  }
  if (mode === 'cash') {
    ready = d.cash.ready;
    const daily = new Map<string, { in: number; out: number }>();
    for (const t of d.cash.rows) {
      if (!inPeriod(t.createdAt, period)) continue;
      const day = calendarDay(t.createdAt);
      if (!day) continue;
      const r = daily.get(day) || { in: 0, out: 0 };
      r[t.type === 'income' ? 'in' : 'out'] += Number(t.amount || 0);
      daily.set(day, r);
    }
    rows = [...daily]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([day, r]) => ({
        label: day,
        value: money(r.in - r.out),
        detail: 'Giriş ' + money(r.in) + ' · Çıkış ' + money(r.out),
      }));
  }
  if (mode === 'profit') ready = ready && d.purchases.ready;
  return { rows, ready };
}
