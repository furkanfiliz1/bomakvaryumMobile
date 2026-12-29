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
import { Panel } from '../../components/choice';
import {
  initialTankFilters,
  TankFilters,
  tankStatusOptions,
} from '../../features/TankFilters';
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
import { TankAnalysis, type TankDrilldown } from '../../features/TankAnalysis';
import { usePilot } from '../../features/session';
import { resolveSection } from '../../../../src/v2/utils/partitions';
import {
  matchesTankSearch,
  physicalOccupancy,
  physicalTankRows,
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
] as const;

export default function Tanks() {
  const { data, dataError, refresh } = usePilot();
  const [mode, setMode] = useState<'list' | 'analysis'>('list');
  const [search, setSearch] = useState('');
  const [filterValues, setFilterValues] = useState(initialTankFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const { floorId, roomId, status: filter } = filterValues;
  const [drilldown, setDrilldown] = useState<TankDrilldown>();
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
  const { floors, rooms: planRooms } = data.published.plan;
  const roomById = new Map(planRooms.map((room) => [room.id, room]));
  const floorName = floors.find((floor) => floor.id === floorId)?.name;
  const roomName =
    roomId === '' ? 'Oda belirtilmemiş' : roomById.get(roomId)?.name;
  const detailedStatus = filter === 'uncertain' || filter === 'inactive';
  const filterCount =
    Number(floorId !== 'all') +
    Number(roomId !== 'all') +
    Number(mode === 'list' && detailedStatus);
  const filterContext = [
    drilldown?.view === 'physical' &&
      mode === 'list' &&
      (drilldown.status === 'partial'
        ? 'Kısmen dolu tanklar'
        : 'Tamamen boş tanklar'),
    floorName,
    roomName,
    mode === 'list' &&
      detailedStatus &&
      tankStatusOptions.find((option) => option.id === filter)?.name,
  ]
    .filter(Boolean)
    .join(' · ');
  const matchesLocation = (id?: string) =>
    (floorId === 'all' || roomById.get(id || '')?.floorId === floorId) &&
    (roomId === 'all' || (id || '') === roomId);
  const physicalView = drilldown?.view === 'physical';
  const sourceRows = physicalView ? physicalTankRows(rows) : rows;
  const matching = sourceRows.filter((row) => {
    const status = physicalView
      ? physicalOccupancy(row.physicalSections || [row])
      : sectionOccupancy(row);
    const matchesStatus =
      drilldown?.view === 'physical'
        ? status === drilldown.status
        : filter === 'all' || status === filter;
    return (
      matchesLocation(row.roomId) &&
      matchesStatus &&
      matchesTankSearch(row, search)
    );
  });
  function openDrilldown(item: TankDrilldown) {
    setSearch('');
    setFilterValues({
      ...initialTankFilters,
      roomId: item.roomId,
      status: item.view === 'sections' ? 'empty' : 'all',
    });
    setDrilldown(item);
    setMode('list');
  }
  const filterButton = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        filterCount
          ? 'Detaylı filtre · ' + filterCount + ' aktif'
          : 'Detaylı filtre'
      }
      onPress={() => setFilterOpen(true)}
      style={[local.filterButton, filterCount > 0 && local.filterActive]}
    >
      <Feather name="sliders" size={15} color={color.teal} />
      <Text style={local.filterText}>
        {filterCount ? 'Filtre ' + filterCount : 'Filtre'}
      </Text>
    </Pressable>
  );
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
            name={mode === 'list' ? 'pie-chart' : 'list'}
            size={20}
            color={color.teal}
          />
        </Pressable>
      </View>
      {summary.missing > 0 && (
        <Notice warning>{summary.missing} tankın envanter kaydı eksik.</Notice>
      )}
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
          <View style={local.filters}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Segments
                options={filters}
                value={detailedStatus || physicalView ? undefined : filter}
                onChange={(status) => {
                  setDrilldown(undefined);
                  setFilterValues((previous) => ({ ...previous, status }));
                }}
                label="Tank durumu"
              />
            </View>
            {filterButton}
          </View>
          <Text style={styles.muted} numberOfLines={1}>
            {number(matching.length)} {physicalView ? 'fiziksel tank' : 'bölüm'}
            {filterContext ? ' · ' + filterContext : ''}
          </Text>
        </>
      )}
      {mode === 'analysis' && (
        <View style={local.filters}>
          <Text style={[styles.muted, { flex: 1 }]} numberOfLines={1}>
            {filterContext || 'Tüm odalar'}
          </Text>
          {filterButton}
        </View>
      )}
    </View>
  );
  const activeRoomStats = rooms.filter((room) => matchesLocation(room.id));
  const selectedTank =
    selected && data.tanks.find((tank) => tank.id === selected.tankId);
  const selectedStocks =
    selected && selectedTank
      ? data.stocks.filter(
          (stock) =>
            stock.tankId === selected.tankId &&
            (selected.physicalSections || [selected]).some(
              (part) =>
                resolveSection(selectedTank, stock.sectionId)?.id === part.slot,
            ) &&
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
            const status = physicalView
              ? physicalOccupancy(item.physicalSections || [item])
              : sectionOccupancy(item);
            const usage =
              status === 'inactive'
                ? 'Kapalı'
                : physicalView
                  ? {
                      empty: 'Tamamen boş',
                      partial: 'Kısmen dolu',
                      full: 'Tam dolu',
                      uncertain: 'Kontrol gerekli',
                    }[status]
                  : item.usage;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.code + ' · ' + usage}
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
                </View>
                <Text style={[local.badge, status === 'full' && local.full]}>
                  {usage}
                </Text>
                <Feather name="chevron-right" size={14} color={color.muted} />
              </Pressable>
            );
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={local.body}>
          {header}
          {activeRoomStats.length > 0 ? (
            <TankAnalysis rooms={activeRoomStats} onDrilldown={openDrilldown} />
          ) : (
            <Notice>Bu odada tank kaydı yok.</Notice>
          )}
        </ScrollView>
      )}
      {filterOpen && (
        <TankFilters
          value={filterValues}
          floors={floors}
          rooms={planRooms}
          showStatus={mode === 'list'}
          onClose={() => setFilterOpen(false)}
          onApply={(value) => {
            if (mode === 'list') setDrilldown(undefined);
            setFilterValues(value);
            setFilterOpen(false);
          }}
        />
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
  filters: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  filterButton: {
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingHorizontal: 9,
    borderRadius: 9,
    backgroundColor: color.white,
    borderColor: color.edge,
    borderWidth: 1,
  },
  filterActive: { backgroundColor: color.pale, borderColor: '#b1d5e6' },
  filterText: { color: color.teal, fontWeight: '700', fontSize: 13 },
  chart: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
    minHeight: 48,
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
  detail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 6,
  },
});
