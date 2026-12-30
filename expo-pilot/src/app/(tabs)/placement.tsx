import {
  useIsFocused,
  useLocalSearchParams,
  useRouter,
  type Href,
} from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Choice, Panel } from '../../components/choice';
import {
  Button,
  color,
  Loading,
  Notice,
  number,
  Segments,
  styles,
} from '../../components/ui';
import { usePilot } from '../../features/session';
import { FloorOverview, RackFront } from '../../features/PlacementViews';
import { PlanCanvas } from '../../features/PlanCanvas';
import { PlacementEntry } from '../../features/PlacementEntry';
import { PlacementViewer } from '../../features/PlacementViewer';
import { SpawnForm } from '../../features/SpawnForm';
import { QuickTransfer, type TransferSource } from '../../features/QuickTransfer';
import {
  pairOccupancy,
  rackOccupancy,
} from '../../../../src/v2/utils/layoutOccupancy';
import { fryOccupancy } from '../../../../src/v2/utils/tankRisk';
import type { ViewerEvent } from '../../features/placementViewerContract';
import { partitions, resolveSection } from '../../../../src/v2/utils/partitions';

const views = [
  { value: 'floor', label: 'Kat planı' },
  { value: '2D', label: '2D oda' },
  { value: 'front', label: 'Önden' },
  { value: '3D', label: '3D' },
] as const;

export default function PlacementScreen() {
  const { data, dataError, refresh } = usePilot();
  const router = useRouter();
  const focused = useIsFocused();
  const [panel, setPanel] = useState<'entry' | 'actions' | null>(null);
  const [spawnPair, setSpawnPair] = useState<string>();
  const [spawnSaved, setSpawnSaved] = useState(false);
  const [transfer, setTransfer] = useState<TransferSource>();
  const [transferBusy, setTransferBusy] = useState(false);
  const [transferSaved, setTransferSaved] = useState(false);
  const params = useLocalSearchParams<{ tank?: string; section?: string }>();
  const opened = useRef('');
  const { height } = useWindowDimensions();
  const [viewerUnavailable, setViewerUnavailable] = useState(false);
  const [floorId, setFloor] = useState('');
  const [roomId, setRoom] = useState('');
  const [rackId, setRack] = useState('');
  const [tankId, setTank] = useState('');
  const [partId, setPart] = useState('');
  const [mode, setMode] = useState<(typeof views)[number]['value']>('2D');
  const plan = data?.published?.plan;
  const occupancy = useMemo(() => {
    if (!plan || !data) return {};
    const tankById = new Map(data.tanks.map((tank) => [tank.id, tank]));
    const rows = [
      ...data.stocks,
      ...fryOccupancy(data.batches),
      ...pairOccupancy(data.pairs),
    ];
    const byRack = new Map<string, typeof data.tanks>();
    for (const placement of plan.tanks) {
      const tank = tankById.get(placement.id);
      if (!tank) continue;
      const list = byRack.get(placement.rackId) || [];
      list.push(tank);
      byRack.set(placement.rackId, list);
    }
    return Object.fromEntries(
      [...byRack].map(([id, tanks]) => [id, rackOccupancy(tanks, rows)]),
    );
  }, [data, plan]);
  const requestedTank = plan?.tanks.find((item) => item.id === params.tank);
  const requestedRack = plan?.racks.find(
    (item) => item.id === requestedTank?.rackId,
  );
  const requestedRoom = plan?.rooms.find(
    (item) => item.id === requestedRack?.roomId,
  );
  const requestedKey = params.tank
    ? params.tank + '/' + (params.section || '')
    : '';
  useEffect(() => {
    if (!requestedKey) {
      opened.current = '';
      return;
    }
    if (
      !requestedTank ||
      !requestedRack ||
      !requestedRoom ||
      opened.current === requestedKey
    )
      return;
    opened.current = requestedKey;
    setFloor(requestedRoom.floorId);
    setRoom(requestedRoom.id);
    setRack(requestedRack.id);
    setTank(requestedTank.id);
    setPart(params.section || '');
    setMode('front');
    setPanel('actions');
  }, [requestedKey, requestedTank, requestedRack, requestedRoom, params.section]);
  if (dataError) return <Notice warning>{dataError}</Notice>;
  if (!data) return <Loading />;
  if (!plan)
    return (
      <View style={{ padding: 16 }}>
        <Notice>Yayımlanmış yerleşim yok.</Notice>
        <Button
          onPress={() =>
            router.navigate({
              pathname: '/records',
              params: { screen: 'plan-editor' },
            })
          }
        >
          Plan oluştur
        </Button>
      </View>
    );
  const floor = plan.floors.find((item) => item.id === floorId) || plan.floors[0];
  const rooms = plan.rooms.filter(
    (item) => item.floorId === floor?.id && item.kind === 'room',
  );
  const areas = plan.rooms.filter((item) => item.floorId === floor?.id);
  const room = rooms.find((item) => item.id === roomId) || rooms[0];
  const racks = plan.racks.filter((item) => item.roomId === room?.id);
  const rack = racks.find((item) => item.id === rackId);
  const tanks = plan.tanks.filter((item) =>
    racks.some((parent) => parent.id === item.rackId),
  );
  const rackTanks = tanks.filter((item) => item.rackId === rack?.id);
  const tank = rackTanks.find((item) => item.id === tankId);
  const record = data.tanks.find((item) => item.id === tank?.id);
  const frontRack = rack || racks[0];
  const parts = record ? partitions(record) : [];
  const part = parts.find((item) => item.id === partId) || parts[0];
  const nextEntries = plan.tanks
    .flatMap((p) => {
      const t = data.tanks.find((t) => t.id === p.id && t.isActive);
      return t
        ? partitions(t).map((part) => ({
            tank: p.id,
            section: part.id,
            label: part.label || t.code || p.code,
          }))
        : [];
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'tr', { numeric: true }));
  const nextEntryIndex = nextEntries.findIndex(
    (x) => x.tank === tank?.id && x.section === part?.id,
  );
  const nextEntry =
    nextEntryIndex >= 0 ? nextEntries[nextEntryIndex + 1] : undefined;
  const entryTank =
    record?.isActive && record.id && part
      ? { ...record, id: record.id }
      : undefined;
  const locationMatches = (item: {
    tankId?: string | null;
    sectionId?: string;
  }) =>
    !!tank &&
    item.tankId === tank.id &&
    (!part ||
      (!!record &&
        resolveSection(record, item.sectionId || 'main')?.id === part.id));
  const stocks = data.stocks.filter(
    (item) => locationMatches(item) && (item.unknown || item.quantity > 0),
  );
  const batches = data.batches.filter(
    (item) => locationMatches(item) && item.stage !== 'closed',
  );
  const eggs = data.batches.filter(
    (item) => locationMatches(item) && item.stage === 'eggs' && !item.firstCheck,
  );
  const pairs = data.pairs.filter(
    (item) => locationMatches(item) && item.isActive,
  );
  function openRoom(id: string) {
    setRoom(id);
    setPanel(null);
    setRack('');
    setTank('');
    setPart('');
    setMode((current) => (current === 'floor' ? '2D' : current));
  }
  function openRack(id: string) {
    setRack(id);
    const firstTank =
      mode === '2D' || (mode === '3D' && viewerUnavailable)
        ? tanks.find((item) => item.rackId === id)?.id
        : undefined;
    setTank(firstTank || '');
    setPart('');
    setPanel(null);
    if (mode === '2D') setMode('front');
  }
  function openTank(id: string, section?: string, inspect = true) {
    const next = plan?.tanks.find((item) => item.id === id);
    const nextRack = plan?.racks.find((item) => item.id === next?.rackId);
    const nextRoom = plan?.rooms.find((item) => item.id === nextRack?.roomId);
    if (!next || !nextRack || nextRoom?.kind !== 'room') return;
    setFloor(nextRoom.floorId);
    setRoom(nextRoom.id);
    setRack(nextRack.id);
    setTank(next.id);
    setPart(section || '');
    setPanel(inspect ? 'actions' : null);
  }
  function viewerEvent(event: ViewerEvent) {
    if (event.kind === 'tank') openTank(event.id, event.section, event.inspect);
    if (event.kind === 'room') {
      const nextRoom = plan?.rooms.find(
        (item) => item.id === event.id && item.kind === 'room',
      );
      if (!nextRoom) return;
      setFloor(nextRoom.floorId);
      openRoom(nextRoom.id);
    }
  }
  function startTransfer(source: TransferSource) {
    setTransferSaved(false);
    setTransfer(source);
  }
  function openOperation(route: Href) {
    setPanel(null);
    router.navigate(route);
  }
  const richMode = mode === 'front' || mode === '3D' ? mode : undefined;
  const showViewer =
    focused &&
    richMode &&
    room &&
    (richMode !== 'front' || frontRack) &&
    !viewerUnavailable;
  return (
    <View style={styles.page}>
      <View style={local.content}>
        <Text accessibilityRole="header" style={styles.pageTitle}>
          Yerleşim
        </Text>
        {transferSaved && <Notice>Taşıma kaydedildi.</Notice>}
        {spawnSaved && <Notice>Yumurta partisi kaydedildi.</Notice>}
        <View style={local.row}>
          <Button
            outline
            icon="edit-2"
            onPress={() =>
              openOperation({
                pathname: '/records',
                params: { screen: 'plan-editor' },
              })
            }
          >
            Planı düzenle
          </Button>
          <Button
            outline
            icon="layers"
            onPress={() =>
              openOperation({
                pathname: '/records',
                params: { screen: 'tank-groups' },
              })
            }
          >
            Set grupları
          </Button>
        </View>
        <View style={local.row}>
          <Choice
            label="Kat seç"
            options={plan.floors}
            value={floor?.id}
            onChange={(id) => {
              setFloor(id);
              setPanel(null);
              setRoom('');
              setRack('');
              setTank('');
              setPart('');
            }}
          />
          <Choice
            label="Oda seç"
            options={rooms}
            value={room?.id}
            onChange={openRoom}
          />
        </View>
        <Segments
          options={views}
          value={mode}
          onChange={(next) => {
            setMode(next);
            setPanel(null);
          }}
          label="Yerleşim görünümü"
        />
        {mode === 'front' && (
          <View style={local.row}>
            <Choice
              label="Önden görülecek set"
              options={racks}
              value={frontRack?.id}
              onChange={openRack}
            />
          </View>
        )}
        {viewerUnavailable && richMode && (
          <Notice warning>Sahne yüklenemedi. Basit görünüm açık.</Notice>
        )}
        {showViewer ? (
          <PlacementViewer
            key={richMode}
            height={Math.round(Math.min(580, Math.max(240, height * 0.43)))}
            snapshot={{
              mode: richMode,
              plan,
              grouping: data.published?.tankGrouping,
              tanks: data.tanks,
              stocks: data.stocks,
              pairs: data.pairs,
              batches: data.batches,
              roomId: room.id,
              rackId: (richMode === 'front' ? frontRack : rack)?.id,
              tankId: tank?.id,
              sectionId: part?.id,
            }}
            onEvent={viewerEvent}
            onUnavailable={() => setViewerUnavailable(true)}
          />
        ) : mode === 'floor' && floor ? (
          <FloorOverview
            floor={floor}
            areas={areas}
            roomId={room?.id}
            onRoom={openRoom}
          />
        ) : mode === 'front' ? (
          <RackFront
            rack={frontRack}
            tanks={tanks.filter((item) => item.rackId === frontRack?.id)}
            selected={tank?.id}
            onTank={openTank}
            status={(id) => {
              const stock = data.stocks.filter((item) => item.tankId === id);
              if (
                stock.some((item) => item.unknown) ||
                data.batches.some(
                  (item) => item.tankId === id && item.stage === 'eggs',
                )
              )
                return 'warning';
              return stock.some((item) => item.quantity > 0) ||
                data.pairs.some((item) => item.isActive && item.tankId === id)
                ? 'active'
                : 'empty';
            }}
          />
        ) : room && mode !== 'floor' ? (
          <PlanCanvas
            key={room.id}
            room={room}
            racks={racks}
            tanks={tanks}
            mode={mode}
            selectedRack={rackId}
            selectedTank={tankId}
            onRack={openRack}
            onTank={openTank}
            codeFor={(item) => item.name || item.prefix}
            occupancy={occupancy}
          />
        ) : (
          <Notice>Bu katta seçilebilir oda yok.</Notice>
        )}
        {(mode === '2D' || (mode === '3D' && viewerUnavailable)) && (
          <View style={local.row}>
            <Choice
              label="Set seç"
              options={racks}
              value={rack?.id}
              onChange={openRack}
            />
          </View>
        )}
        {focused &&
          tank &&
          (panel === 'actions' || (panel === 'entry' && !entryTank)) && (
            <Panel
              compact={!transfer && !spawnPair}
              title={
                transfer
                  ? 'batch' in transfer
                    ? 'Yavru taşı'
                    : 'Balık taşı'
                  : spawnPair
                    ? 'Çiftten yavru al'
                    : part?.label || record?.code || tank.code
              }
              subtitle={
                transfer || spawnPair
                  ? undefined
                  : [room?.name, rack?.name].filter(Boolean).join(' · ')
              }
              onClose={() => {
                if (transferBusy) return;
                if (transfer) setTransfer(undefined);
                else if (spawnPair) setSpawnPair(undefined);
                else setPanel(null);
              }}
            >
              {transfer ? (
                <QuickTransfer
                  source={transfer}
                  data={data}
                  onBusy={setTransferBusy}
                  onSaved={() => {
                    setTransfer(undefined);
                    setPanel(null);
                    setTransferSaved(true);
                    refresh();
                  }}
                />
              ) : spawnPair ? (
                <SpawnForm
                  key={spawnPair}
                  embedded
                  initialPairId={spawnPair}
                  onBusy={setTransferBusy}
                  onClose={() => setSpawnPair(undefined)}
                  onSaved={() => {
                    setSpawnPair(undefined);
                    setSpawnSaved(true);
                  }}
                />
              ) : (
                <>
                  {record?.isActive && part && (
                    <Button icon="plus" onPress={() => setPanel('entry')}>
                      Balık ekle
                    </Button>
                  )}
                  <ScrollView
                    style={local.actionsScroll}
                    contentContainerStyle={local.actionsContent}
                    keyboardShouldPersistTaps="handled"
                  >
                    {rackTanks.length > 1 && (
                      <Segments
                        label="Set içindeki akvaryumlar"
                        options={rackTanks.map((item) => ({
                          value: item.id,
                          label: item.code,
                        }))}
                        value={tank.id}
                        onChange={openTank}
                      />
                    )}
                    {parts.length > 1 && (
                      <Segments
                        label="Akvaryum bölümleri"
                        options={parts.map((item, i) => ({
                          value: item.id,
                          label: item.label || 'Bölüm ' + (i + 1),
                        }))}
                        value={part.id}
                        onChange={setPart}
                      />
                    )}
                    {eggs.length > 0 && (
                      <Notice warning>
                        {eggs.filter((item) => item.eggSite === 'aquarium')
                          .length > 0
                          ? 'Akvaryumda yumurta'
                          : eggs.length + ' fayans bekliyor'}
                      </Notice>
                    )}
                    {pairs.map((pair) => (
                      <View key={pair.id} style={local.row}>
                        <Text style={[styles.label, { flex: 1 }]}>
                          {pair.maleFishName} / {pair.femaleFishName} · Damızlık
                          çift
                        </Text>
                        <Button
                          outline
                          onPress={() => {
                            setSpawnSaved(false);
                            setSpawnPair(pair.id);
                          }}
                        >
                          Yavru al
                        </Button>
                      </View>
                    ))}
                    {record?.isActive && part && (
                      <Button
                        outline
                        onPress={() =>
                          openOperation({
                            pathname: '/records',
                            params: {
                              screen: 'tank-detail',
                              tank: tank.id,
                              section: part.id,
                              source: 'placement',
                            },
                          })
                        }
                      >
                        Bölme ve akvaryum işlemleri
                      </Button>
                    )}
                    {batches.map((batch) => (
                      <View key={batch.id} style={{ gap: 6 }}>
                        <Text style={styles.label}>
                          {batch.fishTypeName} ·{' '}
                          {batch.stage === 'eggs' ? 'Yumurta' : 'Yavru'} ·{' '}
                          {batch.quantity ?? batch.eggQuantity ?? 'Sayılmadı'}
                        </Text>
                        <View style={local.row}>
                          <Button
                            outline
                            onPress={() => startTransfer({ batch })}
                          >
                            Yavru taşı
                          </Button>
                          {!batch.firstCheck &&
                            !batch.productionReleased &&
                            !batch.growoutCheckpoint &&
                            !batch.parentBatchId &&
                            !batch.sourceBatchIds?.length && (
                              <Button
                                outline
                                onPress={() =>
                                  openOperation({
                                    pathname: '/records',
                                    params: {
                                      screen: 'fry',
                                      batch: batch.id,
                                      operation: 'check',
                                      source: 'placement',
                                      tank: tank.id,
                                      section: part?.id,
                                    },
                                  })
                                }
                              >
                                İlk kontrol
                              </Button>
                            )}
                        </View>
                      </View>
                    ))}
                    {stocks.map((stock, index) => (
                      <View key={stock.id || index} style={{ gap: 6 }}>
                        <Text style={styles.label}>
                          {stock.fishTypeName || 'Balık'} ·{' '}
                          {stock.unknown
                            ? 'Sayım gerekli'
                            : (stock.estimated ? '≈ ' : '') +
                              number(stock.quantity) +
                              ' adet'}
                        </Text>
                        {stock.id && (
                          <View style={[local.row, { flexWrap: 'wrap' }]}>
                            <Button
                              outline
                              onPress={() =>
                                openOperation({
                                  pathname: '/records',
                                  params: {
                                    screen: 'stock-operations',
                                    stock: stock.id!,
                                    operation: 'count',
                                    source: 'placement',
                                  },
                                })
                              }
                            >
                              Sayım
                            </Button>
                            {!stock.unknown && stock.quantity > 0 && (
                              <Button
                                outline
                                onPress={() => startTransfer({ stock })}
                              >
                                Taşı
                              </Button>
                            )}
                            {stock.colony &&
                              !stock.unknown &&
                              stock.quantity >= 2 && (
                                <Button
                                  outline
                                  onPress={() =>
                                    openOperation({
                                      pathname: '/records',
                                      params: {
                                        screen: 'stock-operations',
                                        stock: stock.id!,
                                        operation: 'pair',
                                        source: 'placement',
                                      },
                                    })
                                  }
                                >
                                  Çift ayır
                                </Button>
                              )}
                            <Button
                              outline
                              onPress={() =>
                                openOperation({
                                  pathname: '/records',
                                  params: {
                                    screen: 'stock-operations',
                                    stock: stock.id!,
                                    source: 'placement',
                                  },
                                })
                              }
                            >
                              Diğer işlemler
                            </Button>
                          </View>
                        )}
                      </View>
                    ))}
                    {!stocks.length && !pairs.length && !batches.length && (
                      <Text style={styles.muted}>Bu bölümde kayıt yok.</Text>
                    )}
                  </ScrollView>
                </>
              )}
            </Panel>
          )}
        {focused && panel === 'entry' && entryTank && part && (
          <PlacementEntry
            key={entryTank.id + '|' + part.id}
            tank={entryTank}
            part={part}
            fishes={data.fishes || []}
            hasPair={pairs.length > 0}
            onClose={() => setPanel(null)}
            onActions={() => setPanel('actions')}
            onNext={
              nextEntry
                ? () => {
                    openTank(nextEntry.tank, nextEntry.section, false);
                    setPanel('entry');
                    refresh();
                  }
                : undefined
            }
            onSaved={() => {
              setPanel(null);
              refresh();
            }}
          />
        )}
      </View>
    </View>
  );
}
const local = StyleSheet.create({
  content: {
    flex: 1,
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
    padding: 12,
    gap: 9,
    backgroundColor: color.background,
  },
  actionsScroll: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  actionsContent: { gap: 10, paddingBottom: 4 },
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
