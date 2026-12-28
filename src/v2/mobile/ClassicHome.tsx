import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import Icon from '../../components/Icon';
import {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
} from '../../theme';
import { useDataV2 } from './data';
import { Btn, Dialog, ui, money } from './ui';
import { ExpenseForm, PurchaseForm } from './FinanceForms';
import { calendarDay, reportYears, displayDate } from '../utils/reportPeriod';
import {
  dashboardFinance,
  dashboardEggs,
  dashboardStock,
} from '../utils/mobileDashboard';
import { countAlerts } from '../utils/dashboardAlerts';
import { growthForecast } from '../utils/growthForecast';
import { outstanding } from '../utils/monthlyExpenses';
import { productionTasks, visibleProductionTasks } from '../utils/breeding';
import type { DashboardTarget } from './DashboardScreen';
const CARD_GAP = spacing.md;
export type HomeTarget = DashboardTarget | 'Reports' | 'Tasks';
const names = [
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
      : names[Number(p.slice(5)) - 1] + ' ' + p.slice(0, 4);
interface StatCardProps {
  title: string;
  value: string;
  subtitle: string;
  icon: string;
  iconColor: string;
  iconBg: string;
  trend?: 'up' | 'down' | 'neutral';
}

function StatCard({
  title,
  value,
  subtitle,
  icon,
  iconColor,
  iconBg,
}: StatCardProps) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIconContainer, { backgroundColor: iconBg }]}>
        <Icon name={icon} size={18} color={iconColor} />
      </View>
      <Text style={styles.statTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={styles.statSubtitle} numberOfLines={1}>
        {subtitle}
      </Text>
    </View>
  );
}

/* ─── Quick Action Button ─── */

interface QuickActionProps {
  icon: string;
  label: string;
  color: string;
  bg: string;
  onPress?: () => void;
}

function QuickAction({ icon, label, color, bg, onPress }: QuickActionProps) {
  return (
    <TouchableOpacity
      style={styles.quickAction}
      activeOpacity={0.7}
      onPress={onPress}
      accessibilityRole="button"
    >
      <View style={[styles.quickActionIcon, { backgroundColor: bg }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <Text style={styles.quickActionLabel} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

function SummaryRow({
  label,
  value,
  color,
  bold,
}: {
  label: string;
  value: string;
  color?: string;
  bold?: boolean;
}) {
  return (
    <View style={styles.summaryRow}>
      <Text style={[styles.summaryLabel, bold && styles.summaryLabelBold]}>
        {label}
      </Text>
      <Text
        style={[
          styles.summaryValue,
          bold && styles.summaryValueBold,
          color ? { color } : undefined,
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

export function ClassicHome({ go }: { go: (target: HomeTarget) => void }) {
  const d = useDataV2();
  const today = calendarDay(new Date()),
    month = today.slice(0, 7);
  const [period, setPeriod] = useState(month);
  const [year, setYear] = useState(today.slice(0, 4));
  const [modal, setModal] = useState<'period' | 'expense' | 'purchase' | null>(
    null,
  );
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
  const stock = dashboardStock(d.current.stocks),
    eggs = dashboardEggs(d.batches.rows, period, today);
  const count = d.ready ? countAlerts(d.current.stocks).locations : 0;
  const grade =
    d.ready && d.movements
      ? growthForecast(d.current.stocks, d.movements, today).grading.length
      : 0;
  const tasks =
    d.ready && d.taskStates.ready
      ? visibleProductionTasks(
          productionTasks(d.batches.rows, d.pairs.rows),
          d.taskStates.rows,
          today,
        ).length
      : 0;
  const missing = d.expenses.ready
    ? outstanding(d.expenses.rows, month).length
    : 0;
  const currency = (ready: boolean, n: number) => (ready ? money(n) : '—');
  const actions: {
    label: string;
    icon: string;
    color: string;
    bg: string;
    onPress: () => void;
  }[] = [
    {
      label: 'Satış',
      icon: 'shopping-cart',
      color: colors.success[900],
      bg: colors.success[200],
      onPress: () => go('Sell'),
    },
    {
      label: 'Alış',
      icon: 'shopping-bag',
      color: colors.warning[900],
      bg: colors.warning[200],
      onPress: () => setModal('purchase'),
    },
    {
      label: 'Gider',
      icon: 'credit-card',
      color: colors.error[900],
      bg: colors.error[200],
      onPress: () => setModal('expense'),
    },
    {
      label: 'Tahsilat',
      icon: 'dollar-sign',
      color: colors.primary[900],
      bg: colors.primary[200],
      onPress: () => go('Collections'),
    },
    {
      label: 'Stok ekle',
      icon: 'package',
      color: colors.primary[900],
      bg: colors.primary[200],
      onPress: () => go('StockEntry'),
    },
    {
      label: 'Yumurta',
      icon: 'layers',
      color: colors.primary[900],
      bg: colors.primary[200],
      onPress: () => go('Production'),
    },
    {
      label: 'Yavrular',
      icon: 'database',
      color: colors.primary[900],
      bg: colors.primary[200],
      onPress: () => go('Fry'),
    },
    {
      label: 'Yerleşim',
      icon: 'map',
      color: colors.primary[900],
      bg: colors.primary[200],
      onPress: () => go('Layout'),
    },
  ];
  const alerts: [number, string, HomeTarget][] = [
    [count, 'Sayım gerekli', 'Count'],
    [grade, 'Boylama kontrolü', 'Grade'],
    [tasks, 'Üretim kontrolü', 'Tasks'],
    [missing, 'Düzenli gider eksik', 'Expenses'],
  ];
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>İşletme özeti</Text>
          <Text style={styles.userName}>Bom Akvaryum</Text>
        </View>
        <TouchableOpacity
          style={styles.dateBadge}
          onPress={() => {
            setYear(period.slice(0, 4) || today.slice(0, 4));
            setModal('period');
          }}
        >
          <Icon name="calendar" size={14} color={colors.primary.main} />
          <Text style={styles.dateText}>{periodName(period)}</Text>
          <Icon name="chevron-down" size={14} color={colors.primary.main} />
        </TouchableOpacity>
      </View>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle}>Hızlı İşlemler</Text>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.quickActionsContainer}
      >
        {actions.map((a) => (
          <QuickAction key={a.label} {...a} />
        ))}
      </ScrollView>
      {!!alerts.filter((a) => a[0] > 0).length && (
        <View
          style={[
            styles.activitiesCard,
            { paddingVertical: 6, marginBottom: spacing.md },
          ]}
        >
          {alerts
            .filter((a) => a[0] > 0)
            .map(([n, label, target]) => (
              <TouchableOpacity
                key={target}
                style={styles.summaryRow}
                onPress={() => go(target)}
              >
                <Text style={styles.summaryLabel}>
                  {label} · {n}
                </Text>
                <Icon
                  name="chevron-right"
                  size={16}
                  color={colors.warning[900]}
                />
              </TouchableOpacity>
            ))}
        </View>
      )}
      <View style={styles.summaryCard}>
        <View style={styles.summaryCardHeader}>
          <View style={styles.summaryIconBg}>
            <Icon name="bar-chart-2" size={18} color={colors.common.white} />
          </View>
          <Text style={[styles.summaryCardTitle, { flex: 1 }]}>
            Finansal Özet
          </Text>
          <TouchableOpacity onPress={() => go('Reports')}>
            <Text style={styles.seeAllText}>Raporlar ›</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.summaryDivider} />
        <SummaryRow
          label="Toplam Satış"
          value={currency(d.sales.ready, f.revenue)}
          color={colors.success[900]}
        />
        <SummaryRow
          label="Toplam Alış"
          value={currency(d.purchases.ready, f.purchase)}
          color={colors.warning[900]}
        />
        <SummaryRow
          label="Toplam Gider"
          value={currency(d.expenses.ready, f.expense)}
          color={colors.error[900]}
        />
        <View style={styles.summaryDivider} />
        <SummaryRow
          label="Dönem farkı"
          value={currency(
            d.sales.ready && d.purchases.ready && d.expenses.ready,
            f.periodDifference,
          )}
          bold
        />
      </View>
      <View style={styles.statGrid}>
        <StatCard
          title="Satış Geliri"
          value={currency(d.sales.ready, f.revenue)}
          subtitle={f.salesCount + ' satış'}
          icon="trending-up"
          iconColor={colors.success[900]}
          iconBg={colors.success[200]}
        />
        <StatCard
          title="Tahsilat"
          value={currency(d.payments.ready, f.collected)}
          subtitle={f.paymentCount + ' tahsilat'}
          icon="banknote"
          iconColor={colors.success[900]}
          iconBg={colors.success[200]}
        />
        <StatCard
          title="Toplam Gider"
          value={currency(d.expenses.ready, f.expense)}
          subtitle={f.expenseCount + ' gider'}
          icon="credit-card"
          iconColor={colors.error[900]}
          iconBg={colors.error[200]}
        />
        <StatCard
          title="Toplam Kasa"
          value={currency(d.cash.ready, f.balance)}
          subtitle="Tüm dönemler"
          icon="dollar-sign"
          iconColor={colors.primary[900]}
          iconBg={colors.primary[200]}
        />
      </View>
      <View style={styles.summaryCard}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Üretim ve stok</Text>
          <TouchableOpacity onPress={() => go('Tanks')}>
            <Text style={styles.seeAllText}>Tanklar ›</Text>
          </TouchableOpacity>
        </View>
        <SummaryRow
          label="Net stok"
          value={d.ready ? stock.exact.toLocaleString('tr-TR') : '—'}
        />
        <SummaryRow
          label="Tahmini stok"
          value={d.ready ? '≈ ' + stock.estimated.toLocaleString('tr-TR') : '—'}
        />
        <SummaryRow
          label="Fiziksel tank / bölüm"
          value={
            d.ready
              ? d.current.summary.physical + ' / ' + d.current.summary.sections
              : '—'
          }
        />
        <SummaryRow
          label="Yumurtlama"
          value={d.batches.ready ? String(eggs.events) : '—'}
        />
        <SummaryRow
          label="Net / tahmini yumurta"
          value={d.batches.ready ? eggs.exact + ' / ≈ ' + eggs.estimated : '—'}
        />
      </View>
      {!!f.byFish.length && d.sales.ready && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>En Çok Satılan Balıklar</Text>
          </View>
          <View style={[styles.activitiesCard, { marginBottom: spacing.xl }]}>
            {f.byFish.slice(0, 5).map((r, i) => (
              <SummaryRow
                key={i}
                label={r.name + ' · ' + r.quantity + ' ad.'}
                value={money(r.revenue)}
              />
            ))}
          </View>
        </>
      )}
      {!!f.recent.length && (
        <>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Son Hareketler</Text>
          </View>
          <View style={styles.activitiesCard}>
            {f.recent.slice(0, 5).map((r, i) => (
              <View key={i} style={styles.activityItem}>
                <View
                  style={[
                    styles.activityIconContainer,
                    { backgroundColor: colors.primary[200] },
                  ]}
                >
                  <Icon
                    name={
                      r.type === 'Satış'
                        ? 'shopping-cart'
                        : r.type === 'Gider'
                          ? 'credit-card'
                          : r.type === 'Alış'
                            ? 'shopping-bag'
                            : 'banknote'
                    }
                    color={colors.primary.main}
                    size={18}
                  />
                </View>
                <View style={styles.activityContent}>
                  <Text numberOfLines={1} style={styles.activityDescription}>
                    {r.label}
                  </Text>
                  <Text style={styles.activityDate}>
                    {r.type} · {displayDate(r.date)}
                  </Text>
                </View>
                <Text style={styles.activityAmount}>{money(r.amount)}</Text>
              </View>
            ))}
          </View>
        </>
      )}
      {!![
        d.error,
        d.sales.error,
        d.expenses.error,
        d.payments.error,
        d.cash.error,
      ].filter(Boolean).length && (
        <Text style={ui.error}>Bazı veriler okunamadı.</Text>
      )}
      <View style={{ height: spacing.xl }} />
      {modal === 'period' && (
        <Dialog title="Dönem Seç" onClose={() => setModal(null)}>
          <Btn
            label="Tüm dönemler"
            alt
            onPress={() => {
              setPeriod('');
              setModal(null);
            }}
          />
          <View style={ui.row}>
            {reportYears().map((y) => (
              <Btn
                key={y}
                label={String(y)}
                alt={String(y) !== year}
                onPress={() => setYear(String(y))}
              />
            ))}
          </View>
          <Btn
            label={year + ' · Tüm yıl'}
            onPress={() => {
              setPeriod(year);
              setModal(null);
            }}
          />
          <View style={ui.row}>
            {names.map((m, i) => (
              <Btn
                key={m}
                label={m}
                alt
                onPress={() => {
                  setPeriod(year + '-' + String(i + 1).padStart(2, '0'));
                  setModal(null);
                }}
              />
            ))}
          </View>
        </Dialog>
      )}
      {modal === 'expense' && <ExpenseForm onClose={() => setModal(null)} />}
      {modal === 'purchase' && <PurchaseForm onClose={() => setModal(null)} />}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.background,
    gap: spacing.md,
  },
  loadingText: {
    ...typography.body2,
    color: colors.neutral[500],
  },

  // Header
  header: {
    flexWrap: 'wrap',
    gap: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  greeting: {
    ...typography.body2,
    color: colors.neutral[500],
  },
  userName: {
    ...typography.h3,
    color: colors.dark[900],
    marginTop: 2,
  },
  headerRight: {
    alignItems: 'flex-end',
  },
  dateBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary[200],
    paddingHorizontal: spacing.md,
    minHeight: 44,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.xl,
    gap: spacing.xs,
  },
  dateText: {
    ...typography.caption,
    color: colors.primary.main,
    fontWeight: '600',
  },

  // Summary Card
  summaryCard: {
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    ...shadows.card,
  },
  summaryCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  summaryIconBg: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.md,
    backgroundColor: colors.primary.main,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCardTitle: {
    ...typography.h5,
    color: colors.dark[900],
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.neutral[200],
    marginVertical: spacing.sm,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 44,
    paddingVertical: spacing.xs + 2,
  },
  summaryLabel: {
    ...typography.body2,
    color: colors.neutral[700],
  },
  summaryLabelBold: {
    fontWeight: '600',
    color: colors.dark[900],
  },
  summaryValue: {
    ...typography.body2,
    fontWeight: '500',
  },
  summaryValueBold: {
    ...typography.h5,
  },

  // Stat Cards Grid
  statGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: CARD_GAP,
    marginBottom: spacing.xl,
  },
  statCard: {
    flexBasis: '46%',
    flexGrow: 1,
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.card,
  },
  statIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  statTitle: {
    ...typography.caption,
    color: colors.neutral[500],
    marginBottom: 2,
  },
  statValue: {
    ...typography.h4,
    color: colors.dark[900],
    marginBottom: 2,
  },
  statSubtitle: {
    ...typography.caption,
    color: colors.neutral[400],
  },

  // Quick Actions
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h5,
    color: colors.dark[900],
  },
  seeAllText: {
    ...typography.body2,
    color: colors.primary.main,
    fontWeight: '500',
  },
  quickActionsContainer: {
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  quickAction: {
    alignItems: 'center',
    width: 72,
  },
  quickActionIcon: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.xl,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  quickActionLabel: {
    ...typography.caption,
    color: colors.dark[800],
    textAlign: 'center',
    fontWeight: '500',
  },

  // Activities
  activitiesCard: {
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.card,
  },
  activityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  activityIconContainer: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  activityContent: {
    flex: 1,
    marginRight: spacing.sm,
  },
  activityDescription: {
    ...typography.body2,
    color: colors.dark[900],
    fontWeight: '500',
  },
  activityDate: {
    ...typography.caption,
    color: colors.neutral[500],
    marginTop: 2,
  },
  activityAmount: {
    ...typography.body2,
    fontWeight: '600',
  },
  activityDivider: {
    height: 1,
    backgroundColor: colors.neutral[200],
    marginLeft: 48,
  },

  // Empty
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  emptyText: {
    ...typography.body2,
    color: colors.neutral[500],
  },
});
