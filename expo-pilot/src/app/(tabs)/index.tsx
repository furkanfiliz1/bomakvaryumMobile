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
  Segments,
  styles,
  type IconName,
} from '../../components/ui';
import { usePilot } from '../../features/session';
import {
  dashboardEggs,
  dashboardFinance,
  dashboardStock,
} from '../../../../src/v2/utils/mobileDashboard';
import {
  calendarDay,
  displayDate,
} from '../../../../src/v2/utils/reportPeriod';
import { countAlerts } from '../../../../src/v2/utils/dashboardAlerts';

const sections = [
  { value: 'overview', label: 'Özet' },
  { value: 'finance', label: 'Finans' },
  { value: 'stock', label: 'Stok' },
  { value: 'production', label: 'Üretim' },
] as const;
const periods = [
  { value: 'month', label: 'Bu ay' },
  { value: 'year', label: 'Bu yıl' },
  { value: 'all', label: 'Tüm dönemler' },
] as const;

function Metric({
  label,
  value,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  icon: IconName;
  onPress?: () => void;
}) {
  const content = (
    <Card style={local.metric}>
      <Feather name={icon} size={19} color={color.teal} />
      <Text style={styles.muted}>{label}</Text>
      <Text style={local.amount}>{value}</Text>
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
  const { data, dataError, session, refresh } = usePilot();
  const [section, setSection] =
    useState<(typeof sections)[number]['value']>('overview');
  const [period, setPeriod] =
    useState<(typeof periods)[number]['value']>('month');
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
  const filter =
    period === 'all' ? '' : day.slice(0, period === 'year' ? 4 : 7);
  const finance = dashboardFinance(data.finance, filter, day);
  const stock = dashboardStock(data.stocks);
  const eggs = dashboardEggs(data.batches, filter, day);
  const alerts = countAlerts(data.stocks);
  return (
    <Page>
      {session?.kind === 'demo' && <Notice>Örnek veriler</Notice>}
      <Segments
        options={sections}
        label="Genel bakış bölümleri"
        value={section}
        onChange={setSection}
      />
      {section !== 'stock' && (
        <Segments
          options={periods}
          label="Dönem"
          value={period}
          onChange={setPeriod}
        />
      )}
      {(section === 'overview' || section === 'finance') && (
        <>
          <View style={local.grid}>
            <Metric
              label="Satışlar"
              value={money(finance.revenue)}
              icon="shopping-cart"
              onPress={
                section === 'overview' ? () => setSection('finance') : undefined
              }
            />
            <Metric
              label="Tahsilatlar"
              value={money(finance.collected)}
              icon="credit-card"
            />
            <Metric
              label="Giderler"
              value={money(finance.expense)}
              icon="trending-down"
            />
            {section === 'overview' ? (
              <Metric
                label="Net stok"
                value={number(stock.exact) + ' adet'}
                icon="box"
                onPress={() => router.navigate('/stock')}
              />
            ) : (
              <Metric
                label="Kalan alacak"
                value={money(finance.receivable)}
                icon="dollar-sign"
              />
            )}
          </View>
          {section === 'overview' && alerts.locations > 0 && (
            <Notice warning>
              {alerts.locations} akvaryumda sayım gerekli.
            </Notice>
          )}
          <Card>
            <Text style={styles.heading}>Son işlemler</Text>
            {finance.recent.slice(0, 5).map((entry) => (
              <View key={entry.id} style={local.entry}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.label}>
                    {entry.type} · {entry.label}
                  </Text>
                  <Text style={styles.muted}>{displayDate(entry.date)}</Text>
                </View>
                <Text style={styles.label}>{money(entry.amount)}</Text>
              </View>
            ))}
            {!finance.recent.length && (
              <Text style={styles.muted}>Bu dönemde işlem yok.</Text>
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
              icon="check-square"
            />
            <Metric
              label="Tahmini adet"
              value={number(stock.estimated)}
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
              icon="clipboard"
            />
            <Metric
              label="Sayılan yumurta"
              value={number(eggs.exact)}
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
    </Page>
  );
}
const local = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { flexBasis: '47%', flexGrow: 1, minWidth: 110 },
  metric: { minHeight: 105, justifyContent: 'center' },
  amount: {
    color: color.ink,
    fontSize: 19,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: color.edge,
  },
});
