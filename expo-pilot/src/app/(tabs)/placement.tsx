import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Choice } from '../../components/choice';
import {
  Button,
  Card,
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
import { PlacementViewer } from '../../features/PlacementViewer';
import type { ViewerEvent } from '../../features/placementViewerContract';
import {
  partitions,
  resolveSection,
} from '../../../../src/v2/utils/partitions';

const views = [
  { value: 'floor', label: 'Kat planı' },
  { value: '2D', label: '2D oda' },
  { value: 'front', label: 'Önden' },
  { value: '3D', label: '3D' },
] as const;

export default function PlacementScreen() {
  const { data, dataError } = usePilot();
  const router = useRouter();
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
      </View>
    );
  const floor =
    plan.floors.find((item) => item.id === floorId) || plan.floors[0];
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
  const eggs = data.batches.filter(
    (item) =>
      locationMatches(item) && item.stage === 'eggs' && !item.firstCheck,
  );
  const pairs = data.pairs.filter(
    (item) => locationMatches(item) && item.isActive,
  );
  function openRoom(id: string) {
    setRoom(id);
    setRack('');
    setTank('');
    setPart('');
    setMode((current) => (current === 'floor' ? '2D' : current));
  }
  function openRack(id: string) {
    setRack(id);
    setTank(tanks.find((item) => item.rackId === id)?.id || '');
    setPart('');
  }
  function openTank(id: string, section?: string) {
    const next = plan?.tanks.find((item) => item.id === id);
    const nextRack = plan?.racks.find((item) => item.id === next?.rackId);
    const nextRoom = plan?.rooms.find((item) => item.id === nextRack?.roomId);
    if (!next || !nextRack || nextRoom?.kind !== 'room') return;
    setFloor(nextRoom.floorId);
    setRoom(nextRoom.id);
    setRack(nextRack.id);
    setTank(next.id);
    setPart(section || '');
  }
  function viewerEvent(event: ViewerEvent) {
    if (event.kind === 'tank') openTank(event.id, event.section);
    if (event.kind === 'room') {
      const nextRoom = plan?.rooms.find(
        (item) => item.id === event.id && item.kind === 'room',
      );
      if (!nextRoom) return;
      setFloor(nextRoom.floorId);
      openRoom(nextRoom.id);
    }
  }
  const richMode = mode === 'front' || mode === '3D' ? mode : undefined;
  const showViewer =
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
          <Choice
            label="Kat seç"
            options={plan.floors}
            value={floor?.id}
            onChange={(id) => {
              setFloor(id);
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
          onChange={setMode}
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
          />
        ) : (
          <Notice>Bu katta seçilebilir oda yok.</Notice>
        )}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: 10 }}
          keyboardShouldPersistTaps="handled"
        >
          {mode === 'floor' || (mode === 'front' && !tank) ? null : !tank ? (
            <View style={local.row}>
              <Choice
                label="Set seç"
                options={racks}
                value={rack?.id}
                onChange={openRack}
              />
            </View>
          ) : (
            <Card>
              <View style={local.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.heading}>
                    {part?.label || record?.code || tank.code}
                  </Text>
                  <Text style={styles.muted}>
                    {room?.name} · {rack?.name}
                  </Text>
                </View>
                <Button
                  outline
                  onPress={() => {
                    setTank('');
                    setRack('');
                  }}
                >
                  Kapat
                </Button>
              </View>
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
                  {eggs.filter((item) => item.eggSite === 'aquarium').length > 0
                    ? 'Akvaryumda yumurta'
                    : eggs.length + ' fayans bekliyor'}
                </Notice>
              )}
              {record?.isActive && part && (
                <View style={local.row}>
                  <Button
                    outline
                    onPress={() =>
                      router.navigate({
                        pathname: '/records',
                        params: {
                          screen: 'stock-operations',
                          tank: record.id,
                          section: part.id,
                          source: 'placement',
                        },
                      })
                    }
                  >
                    Stok ekle
                  </Button>
                </View>
              )}
              {pairs.map((pair) => (
                <View key={pair.id} style={local.row}>
                  <Text style={[styles.label, { flex: 1 }]}>
                    {pair.maleFishName} / {pair.femaleFishName} · Damızlık çift
                  </Text>
                  <Button
                    outline
                    onPress={() =>
                      router.navigate({
                        pathname: '/records',
                        params: {
                          screen: 'pairs',
                          pair: pair.id,
                          source: 'placement',
                          tank: tank.id,
                          section: part?.id,
                        },
                      })
                    }
                  >
                    Yavru al
                  </Button>
                </View>
              ))}
              {stocks.map((stock, index) => (
                <View key={stock.id || index} style={local.row}>
                  <Text style={[styles.label, { flex: 1 }]}>
                    {stock.fishTypeName || 'Balık'} ·{' '}
                    {stock.unknown
                      ? 'Sayım gerekli'
                      : (stock.estimated ? '≈ ' : '') +
                        number(stock.quantity) +
                        ' adet'}
                  </Text>
                  {stock.id && (
                    <Button
                      outline
                      onPress={() =>
                        router.navigate({
                          pathname: '/records',
                          params: {
                            screen: 'stock-operations',
                            stock: stock.id!,
                            source: 'placement',
                          },
                        })
                      }
                    >
                      Stok işlemi
                    </Button>
                  )}
                </View>
              ))}
              {!stocks.length && !pairs.length && !eggs.length && (
                <Text style={styles.muted}>Bu bölümde kayıt yok.</Text>
              )}
            </Card>
          )}
        </ScrollView>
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
  row: { flexDirection: 'row', gap: 8, alignItems: 'center' },
});
