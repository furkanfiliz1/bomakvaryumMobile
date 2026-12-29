import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import {
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Choice, Panel } from '../../components/choice';
import {
  Button,
  Card,
  color,
  Loading,
  Notice,
  number,
  Page,
  Segments,
  styles,
} from '../../components/ui';
import { usePilot } from '../../features/session';
import { resolveSection } from '../../../../src/v2/utils/partitions';
import {
  matchesTankSearch,
  roomTankAnalysis,
  rowsForTankScope,
  sectionOccupancy,
  tankListRows,
  tankListSummary,
  type TankListRow,
} from '../../../../src/v2/utils/tankList';

const filters = [
  { value: 'all', label: 'Tümü' },
  { value: 'empty', label: 'Boş' },
  { value: 'full', label: 'Dolu' },
  { value: 'review', label: 'Kontrol' },
] as const;

const labels = {
  full: 'Dolu',
  partial: 'Kısmi dolu',
  empty: 'Boş',
  uncertain: 'Belirsiz',
  inactive: 'Kapalı',
  missing: 'Eksik kayıt',
};
const barColors = {
  full: '#087c65',
  partial: '#449cbe',
  empty: '#d5e5ed',
  uncertain: '#bf791e',
  inactive: '#8496a1',
  missing: '#ba5546',
};
type Room = ReturnType<typeof roomTankAnalysis>[number];

function RoomCard({ room }: { room: Room }) {
  const series = (Object.keys(labels) as (keyof typeof labels)[]).filter(
    (key) => room[key] > 0,
  );
  return (
    <Card>
      <Text style={styles.label}>{room.name}</Text>
      <Text style={styles.muted}>
        {[room.floor, room.physical + ' tank', room.sections + ' bölüm']
          .filter(Boolean)
          .join(' · ')}
      </Text>
      <View accessibilityLabel="Fiziksel tank doluluğu" style={local.bar}>
        {series.map((key) => (
          <View
            key={key}
            style={{ flex: room[key], backgroundColor: barColors[key] }}
          />
        ))}
      </View>
      <View style={local.legend}>
        {series.map((key) => (
          <View key={key} style={local.legendItem}>
            <View style={[local.dot, { backgroundColor: barColors[key] }]} />
            <Text style={styles.muted}>
              {labels[key]} {room[key]}
            </Text>
          </View>
        ))}
      </View>
      <Text style={styles.muted}>
        Bölüm · {room.occupiedSections} dolu · {room.emptySections} boş
        {room.uncertainSections
          ? ' · ' + room.uncertainSections + ' belirsiz'
          : ''}
        {room.inactiveSections ? ' · ' + room.inactiveSections + ' kapalı' : ''}
      </Text>
    </Card>
  );
}

export default function Tanks() {
  const { data, dataError, refresh } = usePilot();
  const [mode, setMode] = useState<'list' | 'analysis'>('list');
  const [search, setSearch] = useState('');
  const [roomId, setRoom] = useState('all');
  const [filter, setFilter] =
    useState<(typeof filters)[number]['value']>('all');
  const [selected, setSelected] = useState<TankListRow>();
  if (dataError)
    return (
      <Page>
        <Notice warning>{dataError}</Notice>
        <Button onPress={refresh}>Tekrar yükle</Button>
      </Page>
    );
  if (!data) return <Loading />;
  if (!data.published)
    return (
      <Page>
        <Notice>Yayımlanmış tank planı yok.</Notice>
      </Page>
    );

  const rows = rowsForTankScope(
    tankListRows(
      data.tanks,
      data.stocks,
      data.pairs,
      data.batches,
      data.published,
    ),
    'current',
  );
  const summary = tankListSummary(rows, data.published);
  const rooms = roomTankAnalysis(rows, data.published);
  const options = [
    { id: 'all', name: 'Tüm odalar' },
    ...data.published.plan.rooms
      .filter((room) => room.kind === 'room')
      .map((room) => ({
        id: room.id,
        name: room.name,
        detail: data.published?.plan.floors.find(
          (floor) => floor.id === room.floorId,
        )?.name,
      })),
  ];
  const matching = rows.filter((row) => {
    const status = sectionOccupancy(row);
    const statusMatches =
      filter === 'all' ||
      status === filter ||
      (filter === 'review' &&
        (status === 'uncertain' || status === 'inactive'));
    return (
      (roomId === 'all' || row.roomId === roomId) &&
      statusMatches &&
      matchesTankSearch(row, search)
    );
  });
  const header = (
    <View style={local.top}>
      <View style={local.titleRow}>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={styles.heading}>
            {mode === 'list' ? 'Tank listesi' : 'Tank analizi'}
          </Text>
          <Text style={styles.muted}>
            {summary.physical} tank · {summary.sections} bölüm
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={mode === 'list' ? 'Analizi aç' : 'Listeye dön'}
          accessibilityState={{ selected: mode === 'analysis' }}
          onPress={() => setMode(mode === 'list' ? 'analysis' : 'list')}
          style={local.chart}
        >
          <Feather
            name={mode === 'list' ? 'bar-chart-2' : 'list'}
            size={20}
            color={color.teal}
          />
        </Pressable>
      </View>
      {summary.missing > 0 && (
        <Notice warning>{summary.missing} tankın envanter kaydı eksik.</Notice>
      )}
      <Choice
        label="Oda seç"
        options={options}
        value={roomId}
        onChange={setRoom}
      />
      {mode === 'list' && (
        <>
          <View style={local.search}>
            <Feather name="search" size={17} color={color.muted} />
            <TextInput
              accessibilityLabel="Tank ara"
              placeholder="Tank kodu veya oda ara"
              placeholderTextColor={color.muted}
              value={search}
              onChangeText={setSearch}
              autoCorrect={false}
              style={local.input}
            />
          </View>
          <Segments
            options={filters}
            value={filter}
            onChange={setFilter}
            label="Tank durumu"
          />
          <Text style={styles.muted}>{number(matching.length)} bölüm</Text>
        </>
      )}
    </View>
  );
  const activeRoomStats = rooms.filter(
    (room) => roomId === 'all' || room.id === roomId,
  );
  const selectedTank =
    selected && data.tanks.find((tank) => tank.id === selected.tankId);
  const selectedStocks =
    selected && selectedTank
      ? data.stocks.filter(
          (stock) =>
            stock.tankId === selected.tankId &&
            resolveSection(selectedTank, stock.sectionId)?.id ===
              selected.slot &&
            (stock.unknown || stock.quantity > 0),
        )
      : [];

  return (
    <View style={styles.page}>
      {mode === 'list' ? (
        <FlatList
          data={matching}
          ListHeaderComponent={header}
          contentContainerStyle={local.body}
          keyExtractor={(item) => item.id || item.tankId}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListEmptyComponent={<Notice>Eşleşen tank veya bölüm yok.</Notice>}
          ItemSeparatorComponent={() => <View style={local.separator} />}
          renderItem={({ item }) => {
            const status = sectionOccupancy(item);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.code + ' · ' + item.usage}
                onPress={() => setSelected(item)}
                style={local.row}
              >
                <View style={local.marker}>
                  <Feather name="database" size={17} color={color.teal} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.label} numberOfLines={1}>
                    {item.code}
                  </Text>
                  <Text style={styles.muted} numberOfLines={1}>
                    {[item.roomName, item.rackName]
                      .filter(Boolean)
                      .join(' · ') || 'Yerleşim'}
                  </Text>
                </View>
                <Text style={[local.badge, status === 'full' && local.full]}>
                  {status === 'inactive' ? 'Kapalı' : item.usage}
                </Text>
                <Feather name="chevron-right" size={14} color={color.muted} />
              </Pressable>
            );
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={local.body}>
          {header}
          <View style={{ gap: 10 }}>
            {activeRoomStats.map((room) => (
              <RoomCard key={room.id} room={room} />
            ))}
            {!activeRoomStats.length && (
              <Notice>Bu odada tank kaydı yok.</Notice>
            )}
          </View>
        </ScrollView>
      )}
      {selected && (
        <Panel title={selected.code} onClose={() => setSelected(undefined)}>
          <Text style={styles.muted}>
            {[selected.floorName, selected.roomName, selected.rackName]
              .filter(Boolean)
              .join(' · ')}
          </Text>
          <Text style={styles.label}>
            {selected.isActive ? selected.usage : 'Kapalı'}
          </Text>
          <ScrollView style={{ maxHeight: 270, flexGrow: 0 }}>
            {selectedStocks.map((stock, i) => (
              <View key={stock.id || i} style={local.detail}>
                <Text style={styles.label}>
                  {stock.fishTypeName || 'Balık'}
                </Text>
                <Text style={styles.muted}>
                  {stock.unknown
                    ? 'Sayım gerekli'
                    : (stock.estimated ? '≈ ' : '') +
                      number(stock.quantity) +
                      ' adet'}
                </Text>
              </View>
            ))}
          </ScrollView>
        </Panel>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  body: {
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingBottom: 20,
  },
  top: { paddingVertical: 12, gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chart: {
    width: 44,
    height: 44,
    borderRadius: 9,
    backgroundColor: color.white,
    borderWidth: 1,
    borderColor: color.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: color.edge,
    borderRadius: 8,
    paddingHorizontal: 11,
    backgroundColor: color.white,
  },
  input: { flex: 1, minHeight: 44, fontSize: 16, color: color.ink },
  row: {
    minHeight: 57,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: color.white,
  },
  marker: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: color.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    paddingVertical: 4,
    paddingHorizontal: 6,
    borderRadius: 5,
    backgroundColor: '#edf2f5',
    color: color.muted,
    fontSize: 11,
    fontWeight: '600',
  },
  full: { backgroundColor: '#e9f6f0', color: '#087c65' },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: color.edge },
  bar: {
    flexDirection: 'row',
    height: 10,
    width: '100%',
    borderRadius: 5,
    overflow: 'hidden',
  },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  detail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 6,
  },
});
