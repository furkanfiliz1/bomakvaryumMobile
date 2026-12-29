import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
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
import { PlanCanvas } from '../../features/PlanCanvas';
import { PairForm } from '../../features/PairForm';
import { emptyLocations } from '../../features/demoPairs';
import {
  partitions,
  resolveSection,
} from '../../../../src/v2/utils/partitions';

const views = [
  { value: '2D', label: '2D plan' },
  { value: '3D', label: '3D önizleme' },
] as const;

export default function PlacementScreen() {
  const { data, dataError, session } = usePilot();
  const [pairForm, setPairForm] = useState(false);
  const [floorId, setFloor] = useState('');
  const [roomId, setRoom] = useState('');
  const [rackId, setRack] = useState('');
  const [tankId, setTank] = useState('');
  const [partId, setPart] = useState('');
  const [mode, setMode] = useState<'2D' | '3D'>('2D');
  if (dataError) return <Notice warning>{dataError}</Notice>;
  if (!data) return <Loading />;
  const plan = data.published?.plan;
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
  const room = rooms.find((item) => item.id === roomId) || rooms[0];
  const racks = plan.racks.filter((item) => item.roomId === room?.id);
  const rack = racks.find((item) => item.id === rackId);
  const tanks = plan.tanks.filter((item) =>
    racks.some((parent) => parent.id === item.rackId),
  );
  const rackTanks = tanks.filter((item) => item.rackId === rack?.id);
  const tank = rackTanks.find((item) => item.id === tankId);
  const record = data.tanks.find((item) => item.id === tank?.id);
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
  const stocks = data.stocks.filter(locationMatches);
  const eggs = data.batches.filter(
    (item) =>
      locationMatches(item) && item.stage === 'eggs' && !item.firstCheck,
  );
  const pairs = data.pairs.filter(
    (item) => locationMatches(item) && item.isActive,
  );
  const canAddPair =
    session?.kind === 'demo' &&
    tank &&
    part &&
    emptyLocations(data).some(
      (row) => row.tankId === tank.id && row.slot === part.id,
    );
  function openRack(id: string) {
    setRack(id);
    setTank(tanks.find((item) => item.rackId === id)?.id || '');
    setPart('');
  }
  function openTank(id: string) {
    const next = tanks.find((item) => item.id === id);
    if (!next) return;
    setRack(next.rackId);
    setTank(next.id);
    setPart('');
  }
  return (
    <View style={styles.page}>
      <View style={local.content}>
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
            }}
          />
          <Choice
            label="Oda seç"
            options={rooms}
            value={room?.id}
            onChange={(id) => {
              setRoom(id);
              setRack('');
              setTank('');
            }}
          />
        </View>
        <Segments
          options={views}
          value={mode}
          onChange={setMode}
          label="Yerleşim görünümü"
        />
        {room ? (
          <PlanCanvas
            key={room.id}
            room={room}
            racks={racks}
            tanks={tanks}
            mode={mode}
            selectedRack={rackId}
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
          {!tank ? (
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
              {pairs.map((pair) => (
                <Text key={pair.id} style={styles.label}>
                  {pair.maleFishName} / {pair.femaleFishName} · Damızlık çift
                </Text>
              ))}
              {stocks.map((stock, index) => (
                <Text key={stock.id || index} style={styles.label}>
                  {stock.fishTypeName || 'Balık'} ·{' '}
                  {stock.unknown
                    ? 'Sayım gerekli'
                    : (stock.estimated ? '≈ ' : '') +
                      number(stock.quantity) +
                      ' adet'}
                </Text>
              ))}
              {!stocks.length && !pairs.length && !eggs.length && (
                <Text style={styles.muted}>Bu bölümde kayıt yok.</Text>
              )}
              {canAddPair && (
                <Button onPress={() => setPairForm(true)}>
                  Damızlık çift ekle
                </Button>
              )}
            </Card>
          )}
        </ScrollView>
      </View>
      {pairForm && tank && part && (
        <PairForm
          tank={tank.id}
          section={part.id}
          onClose={() => setPairForm(false)}
          onSaved={(id, slot) => {
            const target = plan.tanks.find((item) => item.id === id);
            const targetRack = plan.racks.find(
              (item) => item.id === target?.rackId,
            );
            const targetRoom = plan.rooms.find(
              (item) => item.id === targetRack?.roomId,
            );
            if (target && targetRack && targetRoom) {
              setFloor(targetRoom.floorId);
              setRoom(targetRoom.id);
              setRack(targetRack.id);
              setTank(target.id);
              setPart(slot);
            }
            setPairForm(false);
          }}
        />
      )}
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
