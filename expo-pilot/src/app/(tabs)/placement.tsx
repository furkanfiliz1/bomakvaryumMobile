import {
  useIsFocused,
  useLocalSearchParams,
  useRouter,
  type Href,
} from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Choice } from '../../components/choice';
import {
  Button,
  color,
  Loading,
  Notice,
  Segments,
  styles,
} from '../../components/ui';
import { usePilot } from '../../features/session';
import { FloorOverview, RackFront } from '../../features/PlacementViews';
import { PlanCanvas } from '../../features/PlanCanvas';
import { PlacementEntry } from '../../features/PlacementEntry';
import { PlacementViewer } from '../../features/PlacementViewer';
import { SpawnForm } from '../../features/SpawnForm';
import { QuickTransfer } from '../../features/QuickTransfer';
import {
  pairOccupancy,
  rackOccupancy,
} from '../../../../src/v2/utils/layoutOccupancy';
import { fryOccupancy } from '../../../../src/v2/utils/tankRisk';
import type { ViewerEvent } from '../../features/placementViewerContract';
import { partitions } from '../../../../src/v2/utils/partitions';

import { TankDetail } from '../../../../src/v2/mobile/InventoryScreens';
import { DataProvider, useDataV2 } from '../../../../src/v2/mobile/data';
import { Dialog } from '../../components/BusinessFormUI';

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
  const [detailOpen, setDetailOpen] = useState(false);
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
    const tankById = new Map(data.tanks.map(tank => [tank.id, tank]));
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
  const requestedTank = plan?.tanks.find(item => item.id === params.tank);
  const requestedRack = plan?.racks.find(
    item => item.id === requestedTank?.rackId,
  );
  const requestedRoom = plan?.rooms.find(
    item => item.id === requestedRack?.roomId,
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
    setDetailOpen(true);
  }, [
    requestedKey,
    requestedTank,
    requestedRack,
    requestedRoom,
    params.section,
  ]);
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
  const floor = plan.floors.find(item => item.id === floorId) || plan.floors[0];
  const rooms = plan.rooms.filter(
    item => item.floorId === floor?.id && item.kind === 'room',
  );
  const areas = plan.rooms.filter(item => item.floorId === floor?.id);
  const floorArea = areas.find(item => item.id === roomId);
  const room = rooms.find(item => item.id === roomId) || rooms[0];
  const racks = plan.racks.filter(item => item.roomId === room?.id);
  const rack = racks.find(item => item.id === rackId);
  const tanks = plan.tanks.filter(item =>
    racks.some(parent => parent.id === item.rackId),
  );
  const rackTanks = tanks.filter(item => item.rackId === rack?.id);
  const tank = rackTanks.find(item => item.id === tankId);
  const record = data.tanks.find(item => item.id === tank?.id);
  const frontRack = rack || racks[0];
  const parts = record ? partitions(record) : [];
  const part = parts.find(item => item.id === partId) || parts[0];
  function openRoom(id: string, showRoomPlan = false) {
    setRoom(id);
    setDetailOpen(false);
    setRack('');
    setTank('');
    setPart('');
    setMode(current => showRoomPlan || current === 'floor' ? '2D' : current);
  }
  function openRack(id: string) {
    setRack(id);
    const firstTank =
      mode === '2D' || (mode === '3D' && viewerUnavailable)
        ? tanks.find(item => item.rackId === id)?.id
        : undefined;
    setTank(firstTank || '');
    setPart('');
    setDetailOpen(false);
    if (mode === '2D') setMode('front');
  }
  function openTank(id: string, section?: string, inspect = true) {
    const next = plan?.tanks.find(item => item.id === id);
    const nextRack = plan?.racks.find(item => item.id === next?.rackId);
    const nextRoom = plan?.rooms.find(item => item.id === nextRack?.roomId);
    if (!next || !nextRack || nextRoom?.kind !== 'room') return;
    setFloor(nextRoom.floorId);
    setRoom(nextRoom.id);
    setRack(nextRack.id);
    setTank(next.id);
    setPart(section || '');
    setDetailOpen(inspect);
  }
  function viewerEvent(event: ViewerEvent) {
    if (event.kind === 'tank') openTank(event.id, event.section, event.inspect);
    if (event.kind === 'room') {
      const nextRoom = plan?.rooms.find(
        item => item.id === event.id && item.kind === 'room',
      );
      if (!nextRoom) return;
      setFloor(nextRoom.floorId);
      openRoom(nextRoom.id);
    }
  }
  function openOperation(route: Href) {
    setDetailOpen(false);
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
            onChange={id => {
              setFloor(id);
              setDetailOpen(false);
              setRoom('');
              setRack('');
              setTank('');
              setPart('');
            }}
          />
          <Choice
            label={mode === 'floor' ? 'Oda veya alan seç' : 'Oda seç'}
            options={mode === 'floor' ? areas : rooms}
            value={mode === 'floor' ? (floorArea?.id || room?.id) : room?.id}
            onChange={(id) => {
              if (rooms.some((item) => item.id === id)) openRoom(id, true);
              else setRoom(id);
            }}
          />
        </View>
        <Segments
          options={views}
          value={mode}
          onChange={next => {
            setMode(next);
            setDetailOpen(false);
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
            roomId={floorArea?.id || room?.id}
            onRoom={openRoom}
          />
        ) : mode === 'front' ? (
          <RackFront
            rack={frontRack}
            tanks={tanks.filter(item => item.rackId === frontRack?.id)}
            selected={tank?.id}
            onTank={openTank}
            status={id => {
              const stock = data.stocks.filter(item => item.tankId === id);
              if (
                stock.some(item => item.unknown) ||
                data.batches.some(
                  item => item.tankId === id && item.stage === 'eggs',
                )
              )
                return 'warning';
              return stock.some(item => item.quantity > 0) ||
                data.pairs.some(item => item.isActive && item.tankId === id)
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
            codeFor={item => item.name || item.prefix}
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
        {focused && detailOpen && tank && (
          <DataProvider>
            <PlacementTank
              tankId={tank.id}
              section={part?.id}
              onSectionChange={setPart}
              onClose={() => setDetailOpen(false)}
              onSell={id =>
                openOperation({
                  pathname: '/records',
                  params: { screen: 'sales', stock: id },
                })
              }
            />
          </DataProvider>
        )}
      </View>
    </View>
  );
}
function PlacementTank({
  tankId,
  section,
  onSectionChange,
  onClose,
  onSell,
}: {
  tankId: string;
  section?: string;
  onSectionChange: (id: string) => void;
  onClose: () => void;
  onSell: (id?: string) => void;
}) {
  const { data, refresh } = usePilot();
  const inventory = useDataV2();
  const rows = inventory.current.rows.filter(
    r => r.tankId === tankId && r.slot,
  );
  const row = rows.find(r => r.slot === section) || rows[0];
  const activeSection =
    row && partitions(row).find(part => part.id === row.slot);
  if (!data || !row || !activeSection)
    return (
      <Dialog title="Akvaryum" onClose={onClose}>
        <Notice>
          {inventory.error ||
            (inventory.ready
              ? 'Akvaryum kaydı bulunamadı.'
              : 'Akvaryum yükleniyor…')}
        </Notice>
      </Dialog>
    );
  return (
    <TankDetail
      key={row.tankId + '|' + row.slot}
      row={row}
      onClose={() => {
        refresh();
        onClose();
      }}
      onSectionChange={onSectionChange}
      onSellStock={stock => onSell(stock.id)}
      addToCart={() => {
        throw Error('Satış sepetini açın.');
      }}
      renderEntry={(close, saved) => (
        <PlacementEntry
          tank={{ ...row, id: row.tankId }}
          part={activeSection}
          fishes={data.fishes || []}
          hasPair={inventory.pairs.rows.some(
            pair =>
              pair.isActive &&
              pair.tankId === row.tankId &&
              activeSection.slots.includes(pair.sectionId || 'main'),
          )}
          onClose={close}
          onSaved={() => {
            saved();
            refresh();
          }}
        />
      )}
      renderSpawn={(pair, close, saved) => (
        <SpawnForm initialPairId={pair.id} onClose={close} onSaved={saved} />
      )}
      renderTransfer={(source, saved, busy) => (
        <QuickTransfer
          source={source}
          data={data}
          embedded
          onBusy={busy}
          onSaved={() => {
            saved();
            refresh();
          }}
        />
      )}
    />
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
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
