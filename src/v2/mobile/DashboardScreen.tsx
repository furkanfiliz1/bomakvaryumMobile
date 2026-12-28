import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Icon from '../../components/Icon';
import { useDataV2 } from './data';
import { Btn, Card, Dialog, Page, money, ui } from './ui';
import { ExpenseForm, PurchaseForm } from './FinanceForms';
import { calendarDay, displayDate, reportYears } from '../utils/reportPeriod';
import {
  dashboardEggs,
  dashboardFinance,
  dashboardStock,
} from '../utils/mobileDashboard';
import { countAlerts } from '../utils/dashboardAlerts';
import { productionTasks } from '../utils/breeding';
import { growthForecast } from '../utils/growthForecast';
import { outstanding } from '../utils/monthlyExpenses';

export type DashboardTarget =
  | 'Tanks'
  | 'Sell'
  | 'StockEntry'
  | 'Count'
  | 'Grade'
  | 'Production'
  | 'Fry'
  | 'Sales'
  | 'Collections'
  | 'Expenses'
  | 'Purchases'
  | 'Cash'
  | 'Layout';
type Section = 'Özet' | 'Finans' | 'Stok' | 'Üretim';
const sections: Section[] = ['Özet', 'Finans', 'Stok', 'Üretim'];
const fmt = (n: number) => n.toLocaleString('tr-TR');
const monthNames = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
];
const periodName = (p: string) =>
  !p
    ? 'Tüm dönemler'
    : p.length === 4
      ? p
      : monthNames[Number(p.slice(5)) - 1] + ' ' + p.slice(0, 4);
const palette = {
  blue: '#006b94',
  green: '#217954',
  orange: '#a96513',
  red: '#b6423d',
};
type Tone = keyof typeof palette;
function Quick({
  label,
  icon,
  tone = 'blue',
  onPress,
  disabled,
}: {
  label: string;
  icon: string;
  tone?: Tone;
  onPress: () => void;
  disabled?: boolean;
}) {
  const tint = palette[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[styles.quick, disabled && ui.disabled]}
    >
      <View style={[styles.quickIcon, { backgroundColor: tint + '14' }]}>
        <Icon name={icon} size={21} color={tint} />
      </View>
      <Text style={styles.quickLabel}>{label}</Text>
    </Pressable>
  );
}
function Metric({
  label,
  value,
  sub,
  icon,
  tone = 'blue',
  onPress,
}: {
  label: string;
  value: string;
  sub?: string;
  icon: string;
  tone?: Tone;
  onPress?: () => void;
}) {
  const tint = palette[tone];
  const body = (
    <>
      <View style={ui.between}>
        <Text style={styles.metricLabel}>{label}</Text>
        <View style={[styles.metricIcon, { backgroundColor: tint + '14' }]}>
          <Icon name={icon} size={15} color={tint} />
        </View>
      </View>
      <Text
        style={styles.metricValue}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.65}
      >
        {value}
      </Text>
      {!!sub && <Text style={styles.small}>{sub}</Text>}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={styles.metric}
    >
      {body}
    </Pressable>
  ) : (
    <View style={styles.metric}>{body}</View>
  );
}
function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.line}>
      <Text style={[ui.text, { flex: 1 }]}>{label}</Text>
      <Text style={styles.lineValue}>{value}</Text>
    </View>
  );
}
export function Dashboard({ go }: { go: (target: DashboardTarget) => void }) {
  const d = useDataV2();
  const today = calendarDay(new Date());
  const month = today.slice(0, 7);
  const [period, setPeriod] = useState(month);
  const [section, setSection] = useState<Section>('Özet');
  const [modal, setModal] = useState<'period' | 'expense' | 'purchase' | null>(
    null,
  );
  const [pickerYear, setPickerYear] = useState(today.slice(0, 4));
  const [recentExpanded, setRecentExpanded] = useState(false);
  const [fishExpanded, setFishExpanded] = useState(false);
  const finance = dashboardFinance(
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
  const stock = dashboardStock(d.current.stocks);
  const eggs = dashboardEggs(d.batches.rows, period, today);
  const forecast =
    d.ready && d.movements
      ? growthForecast(d.current.stocks, d.movements, today)
      : null;
  const alerts = d.ready ? countAlerts(d.current.stocks) : null;
  const tasks = d.ready ? productionTasks(d.batches.rows, d.pairs.rows) : [];
  const missing = d.expenses.ready ? outstanding(d.expenses.rows, month) : [];
  const financeReady = d.sales.ready && d.purchases.ready && d.expenses.ready;
  const cashReady = d.cash.ready;
  const activityReady = financeReady && d.payments.ready;
  const errors = [
    d.error,
    d.sales.error,
    d.expenses.error,
    d.purchases.error,
    d.payments.error,
    d.cash.error,
  ].filter(Boolean);
  const val = (ready: boolean, n: number) => (ready ? money(n) : '—');
  const qty = (n: number) => (d.ready ? fmt(n) : '—');
  const notices: { label: string; action: () => void }[] = [];
  if (alerts?.locations)
    notices.push({
      label: alerts.locations + ' bölümde sayım gerekli',
      action: () => go('Count'),
    });
  if (forecast?.grading.length)
    notices.push({
      label: forecast.grading.length + ' boylama kontrolü',
      action: () => go('Grade'),
    });
  const checks = tasks.filter((t) => t.kind === 'check').length;
  const reviews = tasks.filter((t) => t.kind === 'review').length;
  if (checks)
    notices.push({
      label: checks + ' yavru kontrolü',
      action: () => go('Fry'),
    });
  if (reviews)
    notices.push({
      label: reviews + ' çift kontrolü',
      action: () => go('Production'),
    });
  if (missing.length)
    notices.push({
      label: missing.length + ' düzenli gider eksik',
      action: () => go('Expenses'),
    });
  const series = finance.months.slice(-6);
  const max = Math.max(
    1,
    ...series.flatMap(([, r]) => [r.sales, r.purchases + r.expenses]),
  );
  const stockTab = section === 'Stok';
  const loading =
    !d.ready || !financeReady || !d.payments.ready || !d.cash.ready;
  return (
    <Page>
      <View style={ui.between}>
        <View style={{ flex: 1 }}>
          <Text style={ui.heading}>Genel bakış</Text>
          <Text style={ui.muted}>Bom Akvaryum</Text>
        </View>
        {!stockTab && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setPickerYear(period.slice(0, 4) || today.slice(0, 4));
              setModal('period');
            }}
            style={styles.period}
          >
            <Icon name="calendar" size={15} color={palette.blue} />
            <Text style={styles.periodText}>{periodName(period)}</Text>
            <Icon name="chevron-down" size={15} color={palette.blue} />
          </Pressable>
        )}
        {stockTab && <Text style={ui.muted}>Güncel envanter</Text>}
      </View>
      <View style={styles.tabs}>
        {sections.map((tab) => (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: section === tab }}
            style={[styles.tab, section === tab && styles.activeTab]}
            onPress={() => setSection(tab)}
          >
            <Text
              style={[styles.tabLabel, section === tab && styles.activeLabel]}
            >
              {tab}
            </Text>
          </Pressable>
        ))}
      </View>
      {loading && !errors.length && (
        <Text style={ui.muted}>Veriler yükleniyor…</Text>
      )}
      {!!errors.length && <Text style={ui.error}>{errors.join(' · ')}</Text>}
      {!!notices.length && (
        <View style={styles.alertStrip}>
          {notices.map((n) => (
            <Pressable
              key={n.label}
              onPress={n.action}
              accessibilityRole="button"
              style={styles.notice}
            >
              <Icon name="alert-circle" size={16} color={palette.orange} />
              <Text style={styles.noticeText}>{n.label}</Text>
              <Icon name="chevron-right" size={15} color={palette.orange} />
            </Pressable>
          ))}
        </View>
      )}
      {section === 'Özet' && (
        <>
          <Card>
            <Text style={ui.label}>Hızlı işlemler</Text>
            <View style={styles.quickGrid}>
              <Quick
                label="Satış yap"
                icon="shopping-cart"
                tone="green"
                onPress={() => go('Sell')}
              />
              <Quick
                label="Tahsilat"
                icon="dollar-sign"
                tone="green"
                onPress={() => go('Collections')}
              />
              <Quick
                label="Gider ekle"
                icon="credit-card"
                tone="red"
                disabled={!d.expenses.ready}
                onPress={() => setModal('expense')}
              />
              <Quick
                label="Alış gir"
                icon="shopping-bag"
                tone="orange"
                disabled={!d.ready || !d.suppliers.ready || !d.fish.ready}
                onPress={() => setModal('purchase')}
              />
              <Quick
                label="Stok ekle"
                icon="package"
                onPress={() => go('StockEntry')}
              />
              <Quick
                label="Yumurta"
                icon="layers"
                onPress={() => go('Production')}
              />
              <Quick
                label="Yavrular"
                icon="database"
                onPress={() => go('Fry')}
              />
              <Quick label="Yerleşim" icon="map" onPress={() => go('Layout')} />
            </View>
          </Card>
          <View style={styles.metrics}>
            <Metric
              label="Satış"
              value={val(d.sales.ready, finance.revenue)}
              sub={d.sales.ready ? finance.salesCount + ' satış' : undefined}
              icon="trending-up"
              tone="green"
              onPress={() => go('Sales')}
            />
            <Metric
              label="Tahsilat"
              value={val(d.payments.ready, finance.collected)}
              sub={
                d.payments.ready ? finance.paymentCount + ' işlem' : undefined
              }
              icon="dollar-sign"
              tone="green"
              onPress={() => go('Collections')}
            />
            <Metric
              label="Gider"
              value={val(d.expenses.ready, finance.expense)}
              sub={
                d.expenses.ready ? finance.expenseCount + ' gider' : undefined
              }
              icon="credit-card"
              tone="red"
              onPress={() => go('Expenses')}
            />
            <Metric
              label="Toplam kasa"
              value={val(cashReady, finance.balance)}
              sub="Tüm dönemler · tüm kasalar"
              icon="wallet"
              onPress={() => go('Cash')}
            />
          </View>
          {d.sales.ready && d.payments.ready && finance.receivable > 0 && (
            <Pressable
              style={styles.linkCard}
              onPress={() => go('Collections')}
              accessibilityRole="button"
            >
              <Text style={ui.text}>Kalan alacak · tüm dönemler</Text>
              <Text style={styles.lineValue}>{money(finance.receivable)}</Text>
            </Pressable>
          )}
          <Card>
            <View style={ui.between}>
              <Text style={ui.label}>Üretim özeti</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => setSection('Üretim')}
              >
                <Text style={styles.link}>Detaylar ›</Text>
              </Pressable>
            </View>
            <Line label="Net stok" value={qty(stock.exact)} />
            <Line
              label="Tahmini stok"
              value={d.ready ? '≈ ' + fmt(stock.estimated) : '—'}
            />
            <Line
              label="Fiziksel tank / bölüm"
              value={
                d.ready
                  ? fmt(d.current.summary.physical) +
                    ' / ' +
                    fmt(d.current.summary.sections)
                  : '—'
              }
            />
            <Line
              label={periodName(period) + ' · yumurtlama'}
              value={d.batches.ready ? fmt(eggs.events) : '—'}
            />
          </Card>
        </>
      )}
      {section === 'Finans' && (
        <>
          <View style={styles.metrics}>
            <Metric
              label="Satış"
              value={val(d.sales.ready, finance.revenue)}
              icon="trending-up"
              tone="green"
              onPress={() => go('Sales')}
            />
            <Metric
              label="Alış"
              value={val(d.purchases.ready, finance.purchase)}
              icon="shopping-bag"
              tone="orange"
              onPress={() => go('Purchases')}
            />
            <Metric
              label="Gider"
              value={val(d.expenses.ready, finance.expense)}
              icon="credit-card"
              tone="red"
              onPress={() => go('Expenses')}
            />
            <Metric
              label="Dönem farkı"
              value={val(financeReady, finance.periodDifference)}
              sub="Satış − alış − gider"
              icon="bar-chart-2"
              tone={finance.periodDifference < 0 ? 'red' : 'green'}
            />
          </View>
          <Card>
            <Text style={ui.label}>Tahsilat</Text>
            <Line
              label="Dönemde tahsil edilen"
              value={val(d.payments.ready, finance.collected)}
            />
            <Line
              label="Seçili satışların bugüne kadar tahsilatı"
              value={val(
                d.sales.ready && d.payments.ready,
                finance.paidForPeriodSales,
              )}
            />
            <Line
              label="Kalan alacak · tüm dönemler"
              value={val(d.sales.ready && d.payments.ready, finance.receivable)}
            />
            <Btn
              label="Tahsilatlara git"
              alt
              onPress={() => go('Collections')}
            />
          </Card>
          {!!finance.byFish.length && d.sales.ready && (
            <Card>
              <Text style={ui.label}>Tür bazında satış</Text>
              {finance.byFish
                .slice(0, fishExpanded ? undefined : 5)
                .map((r, i) => (
                  <Line
                    key={i}
                    label={r.name + ' · ' + fmt(r.quantity) + ' adet'}
                    value={money(r.revenue)}
                  />
                ))}
              {finance.byFish.length > 5 && (
                <Btn
                  alt
                  label={fishExpanded ? 'Daha az' : 'Tüm türler'}
                  onPress={() => setFishExpanded((v) => !v)}
                />
              )}
            </Card>
          )}
        </>
      )}
      {(section === 'Özet' || section === 'Finans') &&
        financeReady &&
        !!series.length && (
          <Card>
            <Text style={ui.label}>
              Aylık hareketler
              {finance.months.length > 6 ? ' · Son 6 kayıtlı ay' : ''}
            </Text>
            <View style={ui.row}>
              <Text style={[styles.small, { color: palette.green }]}>
                ● Satış
              </Text>
              <Text style={[styles.small, { color: palette.orange }]}>
                ● Alış + gider
              </Text>
            </View>
            {series.map(([key, r]) => (
              <View key={key} style={styles.chartRow}>
                <Text style={styles.small}>
                  {key.slice(5)}/{key.slice(0, 4)}
                </Text>
                <View style={{ flex: 1, gap: 4 }}>
                  <View style={styles.barLine}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${Math.max(0, (r.sales / max) * 100)}%`,
                          backgroundColor: palette.green,
                        },
                      ]}
                    />
                  </View>
                  <View style={styles.barLine}>
                    <View
                      style={[
                        styles.bar,
                        {
                          width: `${Math.max(0, ((r.purchases + r.expenses) / max) * 100)}%`,
                          backgroundColor: palette.orange,
                        },
                      ]}
                    />
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={styles.small}>{money(r.sales)}</Text>
                  <Text style={styles.small}>
                    {money(r.purchases + r.expenses)}
                  </Text>
                </View>
              </View>
            ))}
          </Card>
        )}
      {section === 'Özet' && activityReady && !!finance.recent.length && (
        <Card>
          <View style={ui.between}>
            <Text style={ui.label}>Son hareketler</Text>
            {finance.recent.length > 5 && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setRecentExpanded((v) => !v)}
              >
                <Text style={styles.link}>
                  {recentExpanded ? 'Daha az' : 'Daha fazla'}
                </Text>
              </Pressable>
            )}
          </View>
          {finance.recent.slice(0, recentExpanded ? 20 : 5).map((r, i) => (
            <Pressable
              key={r.id + i}
              accessibilityRole="button"
              onPress={() =>
                go(
                  r.type === 'Satış'
                    ? 'Sales'
                    : r.type === 'Alış'
                      ? 'Purchases'
                      : r.type === 'Gider'
                        ? 'Expenses'
                        : 'Collections',
                )
              }
              style={styles.line}
            >
              <View style={{ flex: 1 }}>
                <Text style={ui.text} numberOfLines={1}>
                  {r.label}
                </Text>
                <Text style={styles.small}>
                  {r.type} · {displayDate(r.date)}
                </Text>
              </View>
              <Text style={styles.lineValue}>{money(r.amount)}</Text>
            </Pressable>
          ))}
        </Card>
      )}
      {stockTab && (
        <>
          <View style={styles.metrics}>
            <Metric
              label="Net stok"
              value={qty(stock.exact)}
              icon="package"
              onPress={() => go('Tanks')}
            />
            <Metric
              label="Tahmini stok"
              value={d.ready ? '≈ ' + fmt(stock.estimated) : '—'}
              icon="layers"
            />
            <Metric
              label="Fiziksel tank"
              value={qty(d.current.summary.physical)}
              sub={
                d.ready ? fmt(d.current.summary.sections) + ' bölüm' : undefined
              }
              icon="database"
              onPress={() => go('Tanks')}
            />
            <Metric
              label="Boş bölüm"
              value={qty(d.current.summary.empty)}
              sub={
                d.ready
                  ? fmt(d.current.summary.occupied) + ' dolu bölüm'
                  : undefined
              }
              icon="map"
              onPress={() => go('Tanks')}
            />
          </View>
          {d.ready && (
            <>
              <Card>
                <Text style={ui.label}>Stok değeri</Text>
                <Line
                  label="Net stok · alış maliyeti"
                  value={money(stock.purchaseCost)}
                />
                <Line
                  label="Net adet üzerinden satış değeri"
                  value={money(stock.exactSaleValue)}
                />
                <Line
                  label="Tahmini adet üzerinden satış değeri"
                  value={'≈ ' + money(stock.estimatedSaleValue)}
                />
                {stock.unknown > 0 && (
                  <Line
                    label="Adedi bilinmeyen grup"
                    value={fmt(stock.unknown)}
                  />
                )}
              </Card>
              {!!stock.groups.length && (
                <Card>
                  <Text style={ui.label}>Türlere göre stok</Text>
                  {stock.groups.map((r) => (
                    <Line
                      key={r.name}
                      label={r.name}
                      value={
                        fmt(r.exact) +
                        ' net · ≈ ' +
                        fmt(r.estimated) +
                        (r.unknown ? ' · ' + r.unknown + ' belirsiz' : '')
                      }
                    />
                  ))}
                </Card>
              )}
              {!!d.current.rooms.length && (
                <Card>
                  <Text style={ui.label}>Oda bazında kullanım</Text>
                  {d.current.rooms.map((r) => (
                    <Line
                      key={r.id}
                      label={r.name}
                      value={
                        fmt(r.physical) + ' tank · ' + fmt(r.empty) + ' boş'
                      }
                    />
                  ))}
                </Card>
              )}
            </>
          )}
        </>
      )}
      {section === 'Üretim' && (
        <>
          <View style={styles.metrics}>
            <Metric
              label="Yumurtlama"
              value={d.batches.ready ? fmt(eggs.events) : '—'}
              icon="layers"
              onPress={() => go('Production')}
            />
            <Metric
              label="Net yumurta"
              value={d.batches.ready ? fmt(eggs.exact) : '—'}
              icon="database"
            />
            <Metric
              label="Tahmini yumurta"
              value={d.batches.ready ? '≈ ' + fmt(eggs.estimated) : '—'}
              icon="package"
            />
            <Metric
              label="Aktif çift"
              value={
                d.pairs.ready
                  ? fmt(d.pairs.rows.filter((p) => p.isActive).length)
                  : '—'
              }
              sub="Güncel"
              icon="users"
              onPress={() => go('Production')}
            />
          </View>
          {d.batches.ready && eggs.unknown > 0 && (
            <Text style={ui.muted}>
              {eggs.unknown} yumurtlama kaydında adet bilinmiyor.
            </Text>
          )}
          <Card>
            <Line
              label="Aktif yavru partisi"
              value={
                d.batches.ready
                  ? fmt(
                      d.batches.rows.filter((b) => b.stage !== 'closed').length,
                    )
                  : '—'
              }
            />
            <Btn label="Yavru takibi" alt onPress={() => go('Fry')} />
          </Card>
          {!!forecast?.nextMonth.length && (
            <Card>
              <Text style={ui.label}>Gelecek ay satış boyu tahmini</Text>
              <Line
                label="Net"
                value={fmt(
                  forecast.nextMonth
                    .filter((r) => !r.stock.estimated)
                    .reduce((n, r) => n + r.stock.quantity, 0),
                )}
              />
              <Line
                label="Tahmini"
                value={
                  '≈ ' +
                  fmt(
                    forecast.nextMonth
                      .filter((r) => r.stock.estimated)
                      .reduce((n, r) => n + r.stock.quantity, 0),
                  )
                }
              />
            </Card>
          )}
        </>
      )}
      {modal === 'period' && (
        <Dialog title="Dönem seç" onClose={() => setModal(null)}>
          <Btn
            label="Tüm dönemler"
            alt={!!period}
            onPress={() => {
              setPeriod('');
              setModal(null);
            }}
          />
          <View style={styles.quickGrid}>
            {reportYears().map((y) => (
              <Btn
                key={y}
                label={String(y)}
                alt={pickerYear !== String(y)}
                onPress={() => setPickerYear(String(y))}
              />
            ))}
          </View>
          <Btn
            label={pickerYear + ' · Tüm yıl'}
            onPress={() => {
              setPeriod(pickerYear);
              setModal(null);
            }}
          />
          <View style={styles.quickGrid}>
            {monthNames.map((name, i) => (
              <Btn
                key={name}
                label={name}
                alt
                onPress={() => {
                  setPeriod(pickerYear + '-' + String(i + 1).padStart(2, '0'));
                  setModal(null);
                }}
              />
            ))}
          </View>
        </Dialog>
      )}
      {modal === 'expense' && <ExpenseForm onClose={() => setModal(null)} />}
      {modal === 'purchase' && <PurchaseForm onClose={() => setModal(null)} />}
    </Page>
  );
}

const styles = StyleSheet.create({
  period: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    padding: 9,
    minHeight: 40,
    borderWidth: 1,
    borderColor: '#d7e2e9',
    borderRadius: 9,
    backgroundColor: '#fff',
  },
  periodText: { fontSize: 12, fontWeight: '600', color: palette.blue },
  tabs: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#dce4ea' },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  activeTab: { borderBottomColor: '#f29443' },
  tabLabel: { fontSize: 13, color: '#667785', fontWeight: '600' },
  activeLabel: { color: palette.blue },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 12,
    justifyContent: 'flex-start',
  },
  quick: {
    width: '25%',
    alignItems: 'center',
    gap: 5,
    minHeight: 62,
    paddingHorizontal: 2,
  },
  quickIcon: {
    width: 44,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickLabel: {
    color: '#234352',
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  metric: {
    flexBasis: '46%',
    flexGrow: 1,
    minWidth: 125,
    backgroundColor: '#fff',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#dce5eb',
    padding: 11,
    gap: 5,
  },
  metricLabel: { flex: 1, fontSize: 12, color: '#536b79', fontWeight: '600' },
  metricIcon: {
    width: 27,
    height: 27,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricValue: { fontSize: 22, fontWeight: '700', color: '#102e40' },
  small: { fontSize: 11, color: '#6a7d88' },
  alertStrip: {
    backgroundColor: '#fff8ed',
    borderWidth: 1,
    borderColor: '#ecd9bb',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 35 },
  noticeText: { flex: 1, fontSize: 12, fontWeight: '600', color: '#835818' },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 5,
  },
  lineValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#18394c',
    textAlign: 'right',
    maxWidth: '60%',
  },
  link: { fontSize: 12, fontWeight: '600', color: palette.blue },
  linkCard: {
    ...ui.card,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  chartRow: {
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    paddingVertical: 4,
  },
  barLine: {
    height: 7,
    borderRadius: 4,
    backgroundColor: '#edf2f5',
    overflow: 'hidden',
  },
  bar: { height: 7, borderRadius: 4 },
});
