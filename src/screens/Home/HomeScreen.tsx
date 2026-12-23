import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  SafeAreaView,
} from 'react-native';
import Icon from '../../components/Icon';
import { colors } from '../../theme/colors';
import { typography } from '../../theme/typography';
import { spacing } from '../../theme/spacing';
import { borderRadius } from '../../theme/borderRadius';
import { shadows } from '../../theme/shadows';
import { useAppSelector } from '../../hooks';

import { salesService } from '../../services/salesService';
import { purchaseService } from '../../services/purchaseService';
import { expenseService } from '../../services/expenseService';
import { cashService } from '../../services/cashService';
import { collectionService } from '../../services/collectionService';
import { fishService } from '../../services/fishService';

import { Sale } from '../../types/sale';
import { Purchase } from '../../types/purchase';
import { Expense, getCategoryLabel } from '../../types/expense';
import { CashTransaction } from '../../types/cash';
import { Collection } from '../../types/collection';
import { Fish } from '../../types/fish';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CARD_GAP = spacing.md;
const STAT_CARD_WIDTH = (SCREEN_WIDTH - spacing.lg * 2 - CARD_GAP) / 2;

// Ana kullanıcı ID'si
const MAIN_USER_ID = 'CEUQM60I32jmou5sA4rU';

/* ─── Helpers ─── */

const formatCurrency = (amount: number): string => {
  if (amount >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1)}M ₺`;
  }
  if (amount >= 1_000) {
    return `${(amount / 1_000).toFixed(1)}K ₺`;
  }
  return `${amount.toLocaleString('tr-TR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })} ₺`;
};

const formatFullCurrency = (amount: number): string => {
  return `${amount.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`;
};

const formatDate = (date: Date): string => {
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return 'Az önce';
  if (minutes < 60) return `${minutes} dk önce`;
  if (hours < 24) return `${hours} saat önce`;
  if (days < 7) return `${days} gün önce`;

  return date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'short',
  });
};

/* ─── Types ─── */

interface DashboardStats {
  totalRevenue: number;
  totalPurchases: number;
  totalExpenses: number;
  totalProfit: number;
  totalCashBalance: number;
  salesCount: number;
  purchaseCount: number;
  expenseCount: number;
  collectionCount: number;
}

interface RecentActivity {
  id: string;
  type: 'sale' | 'purchase' | 'expense' | 'collection';
  date: Date;
  amount: number;
  description: string;
}

interface TopProduct {
  id: string;
  name: string;
  quantity: number;
  totalAmount: number;
  totalProfit: number;
  averagePrice: number;
  saleType: 'own-production' | 'resale';
}

/* ─── Top Fish Helpers ─── */

const RANK_COLORS = ['#FFD700', '#C0C0C0', '#CD7F32'];

function getTopProducts(
  sales: Sale[],
  fishes: Fish[],
  limit = 10,
): TopProduct[] {
  const productMap: Record<string, TopProduct> = {};

  sales.forEach(sale => {
    sale.items?.forEach(item => {
      if (!productMap[item.fishId]) {
        const fish = fishes.find(f => f.id === item.fishId);
        productMap[item.fishId] = {
          id: item.fishId,
          name: fish?.name || item.fishName || 'Bilinmeyen',
          quantity: 0,
          totalAmount: 0,
          totalProfit: 0,
          averagePrice: 0,
          saleType: 'own-production',
        };
      }
      productMap[item.fishId].quantity += item.soldQuantity || 0;
      productMap[item.fishId].totalAmount += item.total || 0;
      productMap[item.fishId].totalProfit += item.profit || 0;
    });
  });

  Object.values(productMap).forEach(product => {
    if (product.quantity > 0) {
      product.averagePrice = product.totalAmount / product.quantity;
      const diff = Math.abs(product.totalAmount - product.totalProfit);
      product.saleType = diff < 0.01 ? 'own-production' : 'resale';
    }
  });

  return Object.values(productMap)
    .sort((a, b) => b.totalAmount - a.totalAmount)
    .slice(0, limit);
}

/* ─── Top Fish Item Component ─── */

function TopFishItem({
  product,
  index,
}: {
  product: TopProduct;
  index: number;
}) {
  const rankColor = RANK_COLORS[index] || colors.primary.main;
  const isTop3 = index < 3;

  return (
    <View
      style={[
        topFishStyles.itemCard,
        isTop3 && topFishStyles.itemCardHighlight,
        isTop3 && { borderColor: rankColor + '40' },
      ]}
    >
      <View style={styles.activityItem}>
        {/* Rank Badge */}
        <View
          style={[
            topFishStyles.rankBadge,
            {
              backgroundColor: isTop3 ? rankColor : colors.primary[300],
            },
          ]}
        >
          <Text style={topFishStyles.rankText}>#{index + 1}</Text>
        </View>

        {/* Name + Type */}
        <View style={styles.activityContent}>
          <Text style={styles.activityDescription} numberOfLines={1}>
            {product.name}
          </Text>
          <View style={topFishStyles.chipRow}>
            <View
              style={[
                topFishStyles.chip,
                {
                  backgroundColor:
                    product.saleType === 'own-production'
                      ? colors.success[200]
                      : colors.info.main + '20',
                },
              ]}
            >
              <Text
                style={[
                  topFishStyles.chipText,
                  {
                    color:
                      product.saleType === 'own-production'
                        ? colors.success[900]
                        : colors.info.dark,
                  },
                ]}
              >
                {product.saleType === 'own-production'
                  ? 'Kendi Üretim'
                  : 'Al-Sat'}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Stats Row */}
      <View style={topFishStyles.statsRow}>
        <View style={topFishStyles.statItem}>
          <View
            style={[
              topFishStyles.statIcon,
              { backgroundColor: colors.info.main + '18' },
            ]}
          >
            <Icon name="package" size={13} color={colors.info.dark} />
          </View>
          <View>
            <Text style={topFishStyles.statLabel}>Adet</Text>
            <Text
              style={[topFishStyles.statNumber, { color: colors.info.dark }]}
            >
              {product.quantity.toLocaleString('tr-TR')}
            </Text>
          </View>
        </View>

        <View style={topFishStyles.statItem}>
          <View
            style={[
              topFishStyles.statIcon,
              { backgroundColor: colors.warning[200] },
            ]}
          >
            <Icon name="trending-up" size={13} color={colors.warning[900]} />
          </View>
          <View>
            <Text style={topFishStyles.statLabel}>Ort. Fiyat</Text>
            <Text
              style={[topFishStyles.statNumber, { color: colors.warning[900] }]}
            >
              {formatFullCurrency(product.averagePrice)}
            </Text>
          </View>
        </View>

        <View style={topFishStyles.statItem}>
          <View
            style={[
              topFishStyles.statIcon,
              { backgroundColor: colors.success[200] },
            ]}
          >
            <Icon name="dollar-sign" size={13} color={colors.success[900]} />
          </View>
          <View>
            <Text style={topFishStyles.statLabel}>Toplam</Text>
            <Text
              style={[topFishStyles.statNumber, { color: colors.success[900] }]}
            >
              {formatFullCurrency(product.totalAmount)}
            </Text>
          </View>
        </View>
      </View>
    </View>
  );
}

/* ─── Stat Card Component ─── */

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

function QuickAction({ icon, label, color, bg }: QuickActionProps) {
  return (
    <TouchableOpacity style={styles.quickAction} activeOpacity={0.7}>
      <View style={[styles.quickActionIcon, { backgroundColor: bg }]}>
        <Icon name={icon} size={20} color={color} />
      </View>
      <Text style={styles.quickActionLabel} numberOfLines={1}>
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/* ─── Activity Item ─── */

const activityConfig: Record<
  string,
  { icon: string; color: string; bg: string; label: string }
> = {
  sale: {
    icon: 'shopping-cart',
    color: colors.success[900],
    bg: colors.success[200],
    label: 'Satış',
  },
  purchase: {
    icon: 'shopping-bag',
    color: colors.warning[900],
    bg: colors.warning[200],
    label: 'Alış',
  },
  expense: {
    icon: 'credit-card',
    color: colors.error[900],
    bg: colors.error[200],
    label: 'Gider',
  },
  collection: {
    icon: 'dollar-sign',
    color: colors.primary[900],
    bg: colors.primary[300],
    label: 'Tahsilat',
  },
};

function ActivityItem({ activity }: { activity: RecentActivity }) {
  const config = activityConfig[activity.type];
  const isIncome = activity.type === 'sale' || activity.type === 'collection';

  return (
    <View style={styles.activityItem}>
      <View
        style={[styles.activityIconContainer, { backgroundColor: config.bg }]}
      >
        <Icon name={config.icon} size={16} color={config.color} />
      </View>
      <View style={styles.activityContent}>
        <Text style={styles.activityDescription} numberOfLines={1}>
          {activity.description}
        </Text>
        <Text style={styles.activityDate}>
          {config.label} • {formatDate(activity.date)}
        </Text>
      </View>
      <Text
        style={[
          styles.activityAmount,
          { color: isIncome ? colors.success[900] : colors.error[900] },
        ]}
      >
        {isIncome ? '+' : '-'}
        {formatFullCurrency(activity.amount)}
      </Text>
    </View>
  );
}

/* ─── Summary Row ─── */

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

/* ─── Main Component ─── */

export default function HomeScreen() {
  const { user } = useAppSelector(state => state.auth);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [sales, setSales] = useState<Sale[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [cashTransactions, setCashTransactions] = useState<CashTransaction[]>(
    [],
  );
  const [collections, setCollections] = useState<Collection[]>([]);
  const [fishes, setFishes] = useState<Fish[]>([]);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [
        salesData,
        purchasesData,
        expensesData,
        cashData,
        collectionsData,
        fishesData,
      ] = await Promise.all([
        salesService.getAll(),
        purchaseService.getAll(),
        expenseService.getAll(),
        cashService.getAll(),
        collectionService.getAll(),
        fishService.getAllFishes(),
      ]);
      setSales(salesData);
      setPurchases(purchasesData);
      setExpenses(expensesData);
      setCashTransactions(cashData);
      setCollections(collectionsData);
      setFishes(fishesData);
    } catch (error) {
      console.error('Dashboard verileri yüklenirken hata:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadData(true);
  }, [loadData]);

  /* ─── Calculations ─── */

  const stats: DashboardStats = React.useMemo(() => {
    const totalRevenue = sales.reduce((sum, s) => sum + (s.total || 0), 0);
    const totalPurchases = purchases.reduce(
      (sum, p) => sum + (p.totalCostWithShipping || 0),
      0,
    );
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const costOfSales = sales.reduce((sum, sale) => sum + sale.items.reduce(
      (cost, item) => cost + (Number(item.quantity ?? item.soldQuantity) + Number(item.gift || 0)) * Number(item.unitCost || 0), 0), 0);
    const totalProfit = totalRevenue - costOfSales - totalExpenses;

    const mainUserCash = cashTransactions.filter(
      t => t.userId === MAIN_USER_ID,
    );
    const totalCashBalance = mainUserCash.reduce((sum, t) => {
      return sum + (t.type === 'income' ? t.amount : -t.amount);
    }, 0);

    return {
      totalRevenue,
      totalPurchases,
      totalExpenses,
      totalProfit,
      totalCashBalance,
      salesCount: sales.length,
      purchaseCount: purchases.length,
      expenseCount: expenses.length,
      collectionCount: collections.length,
    };
  }, [sales, purchases, expenses, cashTransactions, collections]);

  const recentActivities: RecentActivity[] = React.useMemo(() => {
    const activities: RecentActivity[] = [];

    sales.slice(0, 20).forEach(sale => {
      const date = sale.date?.toDate?.();
      if (date) {
        activities.push({
          id: sale.id || '',
          type: 'sale',
          date,
          amount: sale.total || 0,
          description: `${sale.customerName || 'Müşteri'} - ${
            sale.items?.length || 0
          } ürün`,
        });
      }
    });

    purchases.slice(0, 20).forEach(purchase => {
      const date = purchase.date?.toDate?.();
      if (date) {
        activities.push({
          id: purchase.id || '',
          type: 'purchase',
          date,
          amount: purchase.totalCostWithShipping || 0,
          description: `${purchase.items?.length || 0} ürün alışı`,
        });
      }
    });

    expenses.slice(0, 20).forEach(expense => {
      const date = expense.date?.toDate?.();
      if (date) {
        activities.push({
          id: expense.id || '',
          type: 'expense',
          date,
          amount: expense.amount || 0,
          description: `${getCategoryLabel(expense.category)} - ${
            expense.description || 'Gider'
          }`,
        });
      }
    });

    collections.slice(0, 20).forEach(col => {
      const date = new Date(col.date);
      if (!isNaN(date.getTime())) {
        activities.push({
          id: col.id || '',
          type: 'collection',
          date,
          amount: col.collectedAmount || 0,
          description: `${col.customerName} - Tahsilat`,
        });
      }
    });

    return activities
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, 8);
  }, [sales, purchases, expenses, collections]);

  const topFishSales: TopProduct[] = React.useMemo(
    () => getTopProducts(sales, fishes, 10),
    [sales, fishes],
  );

  /* ─── Greeting ─── */

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Günaydın';
    if (hour < 18) return 'İyi günler';
    return 'İyi akşamlar';
  };

  /* ─── Loading ─── */

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary.main} />
        <Text style={styles.loadingText}>Veriler yükleniyor...</Text>
      </SafeAreaView>
    );
  }

  /* ─── Render ─── */

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary.main}
          />
        }
      >
        {/* ─── Header ─── */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{getGreeting()} 👋</Text>
            <Text style={styles.userName}>{user?.userName || 'Kullanıcı'}</Text>
          </View>
          <View style={styles.headerRight}>
            <View style={styles.dateBadge}>
              <Icon name="anchor" size={14} color={colors.primary.main} />
              <Text style={styles.dateText}>
                {new Date().toLocaleDateString('tr-TR', {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}
              </Text>
            </View>
          </View>
        </View>

        {/* ─── Financial Summary Card ─── */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryCardHeader}>
            <View style={styles.summaryIconBg}>
              <Icon name="bar-chart-2" size={18} color={colors.common.white} />
            </View>
            <Text style={styles.summaryCardTitle}>Finansal Özet</Text>
          </View>
          <View style={styles.summaryDivider} />
          <SummaryRow
            label="Toplam Satış Geliri"
            value={formatFullCurrency(stats.totalRevenue)}
            color={colors.success[900]}
          />
          <SummaryRow
            label="Toplam Alış"
            value={formatFullCurrency(stats.totalPurchases)}
            color={colors.warning[900]}
          />
          <SummaryRow
            label="Toplam Gider"
            value={formatFullCurrency(stats.totalExpenses)}
            color={colors.error[900]}
          />
          <View style={styles.summaryDivider} />
          <SummaryRow
            label="Net Kâr"
            value={formatFullCurrency(stats.totalProfit)}
            color={
              stats.totalProfit >= 0 ? colors.success[900] : colors.error[900]
            }
            bold
          />
        </View>

        {/* ─── Stat Cards ─── */}
        <View style={styles.statGrid}>
          <StatCard
            title="Satış Geliri"
            value={formatCurrency(stats.totalRevenue)}
            subtitle={`${stats.salesCount} satış`}
            icon="trending-up"
            iconColor={colors.success[900]}
            iconBg={colors.success[200]}
          />
          <StatCard
            title="Toplam Alış"
            value={formatCurrency(stats.totalPurchases)}
            subtitle={`${stats.purchaseCount} alış`}
            icon="shopping-bag"
            iconColor={colors.warning[900]}
            iconBg={colors.warning[200]}
          />
          <StatCard
            title="Toplam Gider"
            value={formatCurrency(stats.totalExpenses)}
            subtitle={`${stats.expenseCount} gider`}
            icon="credit-card"
            iconColor={colors.error[900]}
            iconBg={colors.error[200]}
          />
          <StatCard
            title="Kasa Bakiyesi"
            value={formatCurrency(stats.totalCashBalance)}
            subtitle={`${cashTransactions.length} işlem`}
            icon="dollar-sign"
            iconColor={colors.primary[900]}
            iconBg={colors.primary[300]}
          />
        </View>

        {/* ─── Top Fish Sales ─── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>En Çok Satılan Balıklar</Text>
          <Text style={styles.seeAllText}>
            {topFishSales.length > 0
              ? formatFullCurrency(
                  topFishSales.reduce((s, p) => s + p.totalAmount, 0),
                )
              : ''}
          </Text>
        </View>

        <View style={topFishStyles.container}>
          {topFishSales.length === 0 ? (
            <View style={[styles.activitiesCard, styles.emptyContainer]}>
              <Icon name="info" size={24} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                Henüz satış verisi bulunmuyor
              </Text>
            </View>
          ) : (
            topFishSales.map((product, index) => (
              <TopFishItem key={product.id} product={product} index={index} />
            ))
          )}
        </View>

        {/* ─── Quick Actions ─── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Hızlı İşlemler</Text>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionsContainer}
        >
          <QuickAction
            icon="shopping-cart"
            label="Satışlar"
            color={colors.success[900]}
            bg={colors.success[200]}
          />
          <QuickAction
            icon="shopping-bag"
            label="Alışlar"
            color={colors.warning[900]}
            bg={colors.warning[200]}
          />
          <QuickAction
            icon="credit-card"
            label="Giderler"
            color={colors.error[900]}
            bg={colors.error[200]}
          />
          <QuickAction
            icon="dollar-sign"
            label="Kasa"
            color={colors.primary[900]}
            bg={colors.primary[300]}
          />
          <QuickAction
            icon="users"
            label="Müşteriler"
            color={colors.info.dark}
            bg={colors.info.main + '30'}
          />
          <QuickAction
            icon="truck"
            label="Tedarikçiler"
            color={colors.dark[800]}
            bg={colors.neutral[300]}
          />
        </ScrollView>

        {/* ─── Recent Activities ─── */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Son Hareketler</Text>
          <TouchableOpacity>
            <Text style={styles.seeAllText}>Tümü</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.activitiesCard}>
          {recentActivities.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Icon name="info" size={24} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>Henüz hareket bulunmuyor</Text>
            </View>
          ) : (
            recentActivities.map((activity, index) => (
              <React.Fragment key={activity.id + index}>
                <ActivityItem activity={activity} />
                {index < recentActivities.length - 1 && (
                  <View style={styles.activityDivider} />
                )}
              </React.Fragment>
            ))
          )}
        </View>

        {/* ─── Bottom Spacer ─── */}
        <View style={{ height: spacing.xxl }} />
      </ScrollView>
    </SafeAreaView>
  );
}

/* ─── Styles ─── */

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
    width: STAT_CARD_WIDTH,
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

const topFishStyles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  itemCard: {
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.card,
    borderWidth: 1,
    borderColor: colors.neutral[200],
  },
  itemCardHighlight: {
    borderWidth: 1.5,
  },
  rankBadge: {
    width: 36,
    height: 36,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  rankText: {
    ...typography.h6,
    color: colors.common.white,
    fontWeight: '800',
  },
  chipRow: {
    flexDirection: 'row',
    marginTop: 3,
  },
  chip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  chipText: {
    fontSize: 10,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.neutral[200],
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  statIcon: {
    width: 28,
    height: 28,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statLabel: {
    fontSize: 9,
    color: colors.neutral[500],
    fontWeight: '500',
  },
  statNumber: {
    fontSize: 12,
    fontWeight: '700',
  },
});
