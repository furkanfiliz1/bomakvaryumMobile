import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Button,
  Card,
  color,
  Loading,
  money,
  Notice,
  number,
  Page,
  styles,
} from '../../components/ui';
import { MetricCard } from '../../components/MetricCard';
import { Choice, OptionList, Panel } from '../../components/choice';
import { usePilot } from '../../features/session';
import { TrendChart } from '../../features/TrendChart';
import { RecentActivities } from '../../features/RecentActivities';
import { SpawnForm } from '../../features/SpawnForm';
import {
  dashboardEggs,
  dashboardFinance,
  dashboardStock,
} from '../../../../src/v2/utils/mobileDashboard';
import {
  calendarDay,
  displayDate,
  reportYears,
} from '../../../../src/v2/utils/reportPeriod';
import { countAlerts } from '../../../../src/v2/utils/dashboardAlerts';
import { outstanding } from '../../../../src/v2/utils/monthlyExpenses';

const sections = [
  { value: 'overview', label: 'Özet' },
  { value: 'finance', label: 'Finans' },
  { value: 'stock', label: 'Stok' },
  { value: 'production', label: 'Üretim' },
] as const;
const quickLinks = [
  { id: '/placement', name: 'Yerleşimi aç' },
  { id: '/stock', name: 'Güncel stoku gör' },
  { id: '/more', name: 'Diğer menüsü' },
] as const;
export default function Dashboard() {
  const { data, dataError, session, refresh, testConfigured, logout } =
    usePilot();
  const [section, setSection] =
    useState<(typeof sections)[number]['value']>('overview');
  const [period, setPeriod] = useState('all');
  const [panel, setPanel] = useState<'quick' | 'expenses' | 'spawn' | null>(
    null,
  );
  const [spawnSaved, setSpawnSaved] = useState(false);
  const router = useRouter();
  if (dataError)
    return (
      <Page>
        <Notice warning>{dataError}</Notice>
        <Button onPress={refresh}>Tekrar yükle</Button>
      </Page>
    );
  if (!data) return <Loading />;
  const day = calendarDay(new Date());
  const month = day.slice(0, 7);
  const filter = period === 'all' ? '' : period === 'month' ? month : period;
  // Ana kasa kartı web ile aynı işletme kullanıcısını gösterir.
  const mainOperatorId = 'CEUQM60I32jmou5sA4rU';
  const finance = dashboardFinance(
    {
      ...data.finance,
      cash: data.finance.cash.filter(
        (entry) => entry.userId === mainOperatorId,
      ),
    },
    filter,
    day,
  );
  const stock = dashboardStock(data.stocks);
  const eggs = dashboardEggs(data.batches, filter, day);
  const alerts = countAlerts(data.stocks);
  const missing = outstanding(data.finance.expenses, month);
  const periods = [
    { id: 'all', name: 'Tüm dönemler' },
    { id: 'month', name: 'Bu ay' },
    ...reportYears().map((year) => ({ id: String(year), name: String(year) })),
  ];
  return (
    <Page>
      {spawnSaved && <Notice>Örnek yumurta kaydedildi.</Notice>}
      <View style={{ gap: 3 }}>
        <Text accessibilityRole="header" style={local.title}>
          Genel bakış
        </Text>
        <Text style={styles.muted}>Bom Akvaryum · İşletme özeti</Text>
      </View>
      {session?.kind === 'demo' && (
        <View style={local.between}>
          <Notice>Örnek veriler</Notice>
          {testConfigured && (
            <Button
              outline
              onPress={() => {
                void logout();
              }}
            >
              Test hesabıyla giriş
            </Button>
          )}
        </View>
      )}
      <View style={local.actions}>
        {section !== 'stock' && (
          <View style={{ flex: 1, maxWidth: 180 }}>
            <Choice
              label="Dönem"
              options={periods}
              value={period}
              onChange={setPeriod}
            />
          </View>
        )}
        <Button icon="plus" onPress={() => setPanel('quick')}>
          Hızlı işlem
        </Button>
      </View>
      <View accessibilityRole="tablist" style={local.tabs}>
        {sections.map((tab) => (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab.value === section }}
            onPress={() => setSection(tab.value)}
            style={[local.tab, section === tab.value && local.tabActive]}
          >
            <Text
              style={
                section === tab.value ? local.tabTextActive : local.tabText
              }
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {section === 'overview' &&
        (alerts.locations > 0 || missing.length > 0) && (
          <View style={local.alerts}>
            {!!alerts.locations && (
              <Pressable
                accessibilityRole="button"
                style={local.alert}
                onPress={() => router.navigate('/stock')}
              >
                <Feather name="list" size={14} color={color.amber} />
                <Text style={local.alertText}>Sayım {alerts.locations}</Text>
              </Pressable>
            )}
            {!!missing.length && (
              <Pressable
                accessibilityRole="button"
                style={local.alert}
                onPress={() => setPanel('expenses')}
              >
                <Feather name="calendar" size={14} color={color.amber} />
                <Text style={local.alertText}>
                  Eksik gider {missing.length}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      {(section === 'overview' || section === 'finance') && (
        <>
          <View style={local.grid}>
            <MetricCard
              label="Satış"
              value={money(finance.revenue)}
              detail={finance.salesCount + ' satış'}
              icon="trending-up"
              onPress={
                section === 'overview' ? () => setSection('finance') : undefined
              }
            />
            <MetricCard
              label="Tahsilat"
              value={money(finance.collected)}
              detail={finance.paymentCount + ' tahsilat'}
              icon="shopping-cart"
            />
            <MetricCard
              label="Gider"
              value={money(finance.expense)}
              detail={finance.expenseCount + ' gider'}
              icon="trending-down"
              tone="orange"
            />
            <MetricCard
              label="Ana kasa"
              value={money(finance.balance)}
              detail="Tüm dönemler"
              icon="credit-card"
              tone="violet"
            />
          </View>
          <TrendChart months={finance.months} />
          {section === 'finance' && (
            <Card>
              <Text style={styles.label}>Kalan alacak</Text>
              <Text style={local.amount}>{money(finance.receivable)}</Text>
            </Card>
          )}
          {section === 'overview' && (
            <Card>
              <Text style={styles.label}>Üretim özeti</Text>
              <Text style={styles.muted}>
                Net stok {number(stock.exact)} · Tahmini{' '}
                {number(stock.estimated)}
              </Text>
              <Button outline onPress={() => setSection('production')}>
                Üretime git
              </Button>
            </Card>
          )}
          <RecentActivities
            entries={finance.recent.map(({ date, ...entry }) => ({
              ...entry,
              dateLabel: displayDate(date),
            }))}
          />
        </>
      )}
      {section === 'stock' && (
        <>
          <View style={local.grid}>
            <MetricCard
              label="Net adet"
              value={number(stock.exact)}
              detail="Güncel envanter"
              icon="check-square"
            />
            <MetricCard
              label="Tahmini adet"
              value={number(stock.estimated)}
              detail="Güncel envanter"
              icon="box"
            />
          </View>
          <Button outline icon="list" onPress={() => router.navigate('/stock')}>
            Türlere göre stok
          </Button>
        </>
      )}
      {section === 'production' && (
        <>
          <View style={local.grid}>
            <MetricCard
              label="Yumurta kaydı"
              value={number(eggs.events)}
              detail="Seçili dönem"
              icon="clipboard"
            />
            <MetricCard
              label="Sayılan yumurta"
              value={number(eggs.exact)}
              detail="Seçili dönem"
              icon="hash"
            />
          </View>
          <Button
            outline
            icon="map"
            onPress={() => router.navigate('/placement')}
          >
            Yerleşimi aç
          </Button>
        </>
      )}
      {panel === 'spawn' && (
        <SpawnForm
          onClose={() => setPanel(null)}
          onSaved={() => {
            setPanel(null);
            setSpawnSaved(true);
            setSection('production');
          }}
        />
      )}
      {panel && panel !== 'spawn' && (
        <Panel
          title={panel === 'quick' ? 'Hızlı işlem' : 'Eksik giderler'}
          onClose={() => setPanel(null)}
        >
          {panel === 'quick' ? (
            <OptionList
              options={
                session?.kind === 'demo'
                  ? [{ id: 'spawn', name: 'Çiftten yavru al' }, ...quickLinks]
                  : [...quickLinks]
              }
              onChange={(id) => {
                if (id === 'spawn') {
                  setSpawnSaved(false);
                  setPanel('spawn');
                  return;
                }
                const link = quickLinks.find((item) => item.id === id);
                setPanel(null);
                if (link) router.navigate(link.id);
              }}
            />
          ) : (
            missing.map((item) => (
              <Text key={item.id} style={styles.label}>
                {item.name}
              </Text>
            ))
          )}
        </Panel>
      )}
    </Page>
  );
}

const local = StyleSheet.create({
  title: {
    color: color.ink,
    fontSize: 25,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'space-between',
  },
  tabs: {
    flexDirection: 'row',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: color.edge,
  },
  tab: {
    minHeight: 42,
    paddingHorizontal: 4,
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: '#ed8a43' },
  tabText: { color: color.muted, fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: color.teal, fontSize: 13, fontWeight: '700' },
  alerts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 7,
    padding: 6,
    borderRadius: 8,
    backgroundColor: color.white,
    borderColor: color.edge,
    borderWidth: 1,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 36,
    paddingHorizontal: 9,
    gap: 6,
    borderRadius: 8,
    backgroundColor: color.amberBg,
  },
  alertText: { color: color.amber, fontSize: 13, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  amount: {
    color: color.ink,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
