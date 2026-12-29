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
  type IconName,
} from '../../components/ui';
import { Choice, OptionList, Panel } from '../../components/choice';
import { usePilot } from '../../features/session';
import { TrendChart } from '../../features/TrendChart';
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
const tones = {
  teal: { ink: color.teal, bg: color.pale },
  orange: { ink: '#ac5a34', bg: '#f9eee9' },
  violet: { ink: '#6446ad', bg: '#f0edfa' },
};

function Metric({
  label,
  value,
  detail,
  icon,
  tone = 'teal',
  onPress,
}: {
  label: string;
  value: string;
  detail: string;
  icon: IconName;
  tone?: keyof typeof tones;
  onPress?: () => void;
}) {
  const palette = tones[tone];
  const content = (
    <Card style={local.metric}>
      <View style={local.metricTop}>
        <View style={[local.icon, { backgroundColor: palette.bg }]}>
          <Feather name={icon} size={16} color={palette.ink} />
        </View>
        <Text style={[styles.muted, { flex: 1 }]}>{label}</Text>
        {onPress && (
          <Feather name="arrow-up-right" size={13} color={color.muted} />
        )}
      </View>
      <Text style={local.amount} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
      <Text style={local.small}>{detail}</Text>
    </Card>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      style={local.cell}
      onPress={onPress}
    >
      {content}
    </Pressable>
  ) : (
    <View style={local.cell}>{content}</View>
  );
}

export default function Dashboard() {
  const { data, dataError, session, refresh, testConfigured, logout } =
    usePilot();
  const [section, setSection] =
    useState<(typeof sections)[number]['value']>('overview');
  const [period, setPeriod] = useState('all');
  const [panel, setPanel] = useState<'quick' | 'expenses' | null>(null);
  const [allRecent, setAllRecent] = useState(false);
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
        <View style={{ flex: 1 }} />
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
            <Metric
              label="Satış"
              value={money(finance.revenue)}
              detail={finance.salesCount + ' satış'}
              icon="trending-up"
              onPress={
                section === 'overview' ? () => setSection('finance') : undefined
              }
            />
            <Metric
              label="Tahsilat"
              value={money(finance.collected)}
              detail={finance.paymentCount + ' tahsilat'}
              icon="shopping-cart"
            />
            <Metric
              label="Gider"
              value={money(finance.expense)}
              detail={finance.expenseCount + ' gider'}
              icon="trending-down"
              tone="orange"
            />
            <Metric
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
          <Card>
            <View style={local.between}>
              <Text style={styles.label}>Son hareketler</Text>
              {finance.recent.length > 4 && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setAllRecent(!allRecent)}
                  style={local.linkHit}
                >
                  <Text style={local.link}>
                    {allRecent ? 'Daha az göster' : 'Tümünü gör →'}
                  </Text>
                </Pressable>
              )}
            </View>
            {finance.recent.slice(0, allRecent ? undefined : 4).map((entry) => (
              <View key={entry.id} style={local.entry}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text numberOfLines={1} style={styles.label}>
                    {entry.type} · {entry.label}
                  </Text>
                  <Text style={local.small}>{displayDate(entry.date)}</Text>
                </View>
                <Text style={styles.label}>{money(entry.amount)}</Text>
              </View>
            ))}
            {!finance.recent.length && (
              <Text style={styles.muted}>Bu dönemde hareket yok.</Text>
            )}
          </Card>
        </>
      )}
      {section === 'stock' && (
        <>
          <View style={local.grid}>
            <Metric
              label="Net adet"
              value={number(stock.exact)}
              detail="Güncel envanter"
              icon="check-square"
            />
            <Metric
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
            <Metric
              label="Yumurta kaydı"
              value={number(eggs.events)}
              detail="Seçili dönem"
              icon="clipboard"
            />
            <Metric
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
      {panel && (
        <Panel
          title={panel === 'quick' ? 'Hızlı işlem' : 'Eksik giderler'}
          onClose={() => setPanel(null)}
        >
          {panel === 'quick' ? (
            <OptionList
              options={[...quickLinks]}
              onChange={(id) => {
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
  actions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  cell: { flexBasis: '47%', flexGrow: 1, minWidth: 110 },
  metric: {
    minHeight: 111,
    justifyContent: 'center',
    gap: 5,
    padding: 11,
    borderRadius: 14,
  },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: {
    color: color.ink,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  small: { color: color.muted, fontSize: 11 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  linkHit: { minHeight: 40, justifyContent: 'center' },
  link: { color: color.teal, fontWeight: '600' },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: color.edge,
  },
});
