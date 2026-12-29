import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Panel } from '../../components/choice';
import {
  CompactList,
  CompactRow,
  FilterIcon,
  ListHeading,
  ListToolbar,
} from '../../components/CompactList';
import {
  initialTankFilters,
  TankFilters,
  tankStatusOptions,
} from '../../features/TankFilters';
import {
  Button,
  Card,
  Loading,
  Notice,
  number,
  Page,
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
  { id: 'all', name: 'Tümü' },
  { id: 'empty', name: 'Boş' },
  { id: 'full', name: 'Dolu' },
] as const;

export default function Tanks() {
  const router = useRouter();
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
  const header = (
    <>
      <ListHeading
        title={mode === 'list' ? 'Tank listesi' : 'Tank analizi'}
        subtitle={summary.physical + ' tank · ' + summary.sections + ' bölüm'}
        analysis={mode === 'analysis'}
        onAnalysis={() => setMode(mode === 'list' ? 'analysis' : 'list')}
      />
      {summary.missing > 0 && (
        <Notice warning>{summary.missing} tankın envanter kaydı eksik.</Notice>
      )}
      {mode === 'list' ? (
        <>
          <ListToolbar
            searchLabel="Tank ara"
            search={search}
            onSearch={setSearch}
            selectionLabel="Tank durumu"
            options={[...filters]}
            value={detailedStatus || physicalView ? 'all' : filter}
            onSelect={(key) => {
              const status =
                filters.find((option) => option.id === key)?.id || 'all';
              setDrilldown(undefined);
              setFilterValues((previous) => ({ ...previous, status }));
            }}
            onFilters={() => setFilterOpen(true)}
            filterCount={filterCount}
          />
          {(filterContext || search.trim() || filter !== 'all') && (
            <Text style={styles.muted} numberOfLines={1}>
              {number(matching.length)}{' '}
              {physicalView ? 'fiziksel tank' : 'bölüm'}
              {filterContext ? ' · ' + filterContext : ''}
            </Text>
          )}
        </>
      ) : (
        <View style={local.filters}>
          <Text style={[styles.muted, { flex: 1 }]} numberOfLines={1}>
            {filterContext || 'Tüm odalar'}
          </Text>
          <FilterIcon count={filterCount} onPress={() => setFilterOpen(true)} />
        </View>
      )}
    </>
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
        <CompactList
          rows={matching}
          rowKey={(item) => item.id || item.tankId}
          header={header}
          empty="Eşleşen tank veya bölüm yok."
          renderRow={(item) => {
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
              <CompactRow
                title={item.code}
                value={usage}
                tone={
                  status === 'uncertain'
                    ? 'warning'
                    : status === 'full'
                      ? 'positive'
                      : 'neutral'
                }
                actions={[
                  {
                    label: 'Planda aç',
                    icon: 'map',
                    onPress: () =>
                      router.navigate({
                        pathname: '/placement',
                        params: { tank: item.tankId, section: item.slot },
                      }),
                  },
                  ...(item.isActive && item.slot && !item.physicalSections
                    ? [
                        {
                          label: 'Stok ekle',
                          icon: 'plus' as const,
                          onPress: () =>
                            router.navigate({
                              pathname: '/records',
                              params: {
                                screen: 'stock-operations',
                                tank: item.tankId,
                                section: item.slot!,
                              },
                            }),
                        },
                      ]
                    : []),
                ]}
                onPress={() => setSelected(item)}
              />
            );
          }}
        />
      ) : (
        <ScrollView contentContainerStyle={local.body}>
          <View style={local.top}>{header}</View>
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
          {selected.isActive && selected.slot && !selected.physicalSections && (
            <Button
              outline
              onPress={() => {
                setSelected(undefined);
                router.navigate({
                  pathname: '/records',
                  params: {
                    screen: 'stock-operations',
                    tank: selected.tankId,
                    section: selected.slot!,
                  },
                });
              }}
            >
              Stok ekle
            </Button>
          )}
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
  filters: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  detail: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 6,
  },
});
