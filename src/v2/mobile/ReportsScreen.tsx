import { Share, Alert } from 'react-native';
import { reportText } from './reportExport';
import React, { useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from '../../components/Icon';
import { colors, shadows } from '../../theme';
import { Btn, Card, Choice, Field, Page, ui, money } from './ui';
import { useDataV2 } from './data';
import {
  calendarDay,
  calendarMonth,
  reportYears,
  inPeriod,
} from '../utils/reportPeriod';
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
const options = [
  ['sales', 'Satış raporu', 'shopping-cart'],
  ['customer', 'Müşteri satışları', 'users'],
  ['profit', 'Kâr / zarar', 'bar-chart-2'],
  ['stock', 'Stok raporu', 'package'],
  ['supplier', 'Tedarikçi alışları', 'truck'],
  ['expense', 'Gider raporu', 'credit-card'],
  ['cash', 'Nakit akışı', 'banknote'],
  ['region', 'Bölgesel satışlar', 'map'],
] as const;
type Mode = (typeof options)[number][0];
type ReportRow = { label: string; value: string; detail: string };
export function ReportsScreen() {
  const d = useDataV2(),
    today = calendarDay(new Date());
  const [mode, setMode] = useState<Mode>();
  const [period, setPeriod] = useState(today.slice(0, 7));
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(40);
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
  if (!mode)
    return (
      <Page>
        <View style={styles.grid}>
          {options.map(([id, label, icon]) => (
            <TouchableOpacity
              key={id}
              style={styles.tile}
              onPress={() => {
                setMode(id);
                setSearch('');
                setLimit(40);
              }}
            >
              <View style={styles.icon}>
                <Icon name={icon} size={22} color={colors.primary.main} />
              </View>
              <Text style={styles.label}>{label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Page>
    );
  const filtered = rows.filter((r) =>
    (r.label + ' ' + r.detail)
      .toLocaleLowerCase('tr')
      .includes(search.toLocaleLowerCase('tr')),
  );
  return (
    <Page>
      <View style={ui.between}>
        <Text style={ui.label}>{options.find((o) => o[0] === mode)?.[1]}</Text>
        <Btn label="Raporlar" alt onPress={() => setMode(undefined)} />
      </View>
      {mode !== 'stock' ? (
        <Choice
          label="Dönem"
          value={period}
          options={[
            { id: '', name: 'Tüm dönemler' },
            { id: today.slice(0, 7), name: 'Bu ay' },
            ...reportYears().flatMap((y) => [
              { id: String(y), name: String(y) },
              ...Array.from({ length: 12 }, (_, i) => ({
                id: y + '-' + String(i + 1).padStart(2, '0'),
                name: String(i + 1).padStart(2, '0') + '/' + y,
              })),
            ]),
          ].filter((o, i, arr) => arr.findIndex((x) => x.id === o.id) === i)}
          onChange={(v) => {
            setPeriod(v);
            setLimit(40);
          }}
        />
      ) : (
        <Text style={ui.muted}>Güncel envanter · net ve tahmini ayrı</Text>
      )}
      <Field
        label="Ara"
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setLimit(40);
        }}
      />
      {!ready ? (
        <Text style={ui.muted}>Rapor verileri bekleniyor veya okunamadı.</Text>
      ) : (
        <>
          {mode === 'profit' && (
            <Text style={ui.muted}>
              Net sonuç, kayıtlı alış maliyetleri ve giderler üzerinden
              hesaplanır; kendi üretim maliyeti dahil değildir.
            </Text>
          )}
          {!!filtered.length && (
            <View style={ui.between}>
              <Text style={ui.muted}>{filtered.length} kayıt</Text>
              <Btn
                alt
                label="Raporu paylaş"
                onPress={async () => {
                  try {
                    await Share.share({
                      title: options.find((x) => x[0] === mode)?.[1],
                      message: reportText(filtered),
                    });
                  } catch {
                    Alert.alert('Rapor paylaşılamadı.');
                  }
                }}
              />
            </View>
          )}
          {filtered.slice(0, limit).map((r, i) => (
            <Card key={r.label + i}>
              <View style={ui.between}>
                <Text style={[ui.label, { flex: 1 }]}>{r.label}</Text>
                <Text style={ui.label}>{r.value}</Text>
              </View>
              <Text style={ui.muted}>{r.detail}</Text>
            </Card>
          ))}
          {!filtered.length && (
            <Text style={ui.muted}>Bu dönemde kayıt yok.</Text>
          )}
          {filtered.length > limit && (
            <Btn
              label="Daha fazla"
              alt
              onPress={() => setLimit((n) => n + 40)}
            />
          )}
        </>
      )}
    </Page>
  );
}
const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '46%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 90,
    backgroundColor: colors.common.white,
    borderRadius: 12,
    padding: 12,
    ...shadows.card,
  },
  icon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: colors.primary[200],
    marginBottom: 6,
  },
  label: { fontSize: 13, fontWeight: '600', color: colors.dark[900] },
});
