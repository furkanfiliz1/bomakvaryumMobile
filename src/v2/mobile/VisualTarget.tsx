import { useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { G, Polygon, Rect, Text as Label } from 'react-native-svg';
import { useDataV2 } from './data';
import { Btn, Card, Choice, ui } from './ui';
import { targetFront, targetRoomBounds } from '../utils/targetGeometry';
import { destination } from '../utils/partitions';
import type { Plan } from '../types/layout';
import { pairOccupancy } from '../utils/layoutOccupancy';
import { fryOccupancy } from '../utils/tankRisk';
import type { Tank, TankStock } from '../types/tank';

type TargetProps = {
  options: { id: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
  source?: string;
  initiallyOpen?: boolean;
  stepByStep?: boolean;
};

export function VisualTarget(props: TargetProps) {
  const d = useDataV2();
  return (
    <VisualTargetPicker
      {...props}
      plan={d.view.published?.plan}
      tanks={d.current.tanks}
      occupancy={[
        ...d.current.stocks,
        ...pairOccupancy(d.pairs.rows),
        ...fryOccupancy(d.batches.rows),
      ]}
    />
  );
}

export function VisualTargetPicker({
  options,
  value,
  onChange,
  source,
  initiallyOpen = true,
  plan,
  tanks,
  stepByStep = false,
  occupancy = [],
}: TargetProps & { plan?: Plan; tanks: Tank[]; occupancy?: TankStock[] }) {
  const [open, setOpen] = useState(initiallyOpen);
  const [floorId, setFloor] = useState('');
  const [roomId, setRoom] = useState('');
  const [rackId, setRack] = useState('');
  const sourceTank = plan?.tanks.find(
    t => t.id === destination(source || value).tankId,
  );
  const sourceRack = plan?.racks.find(r => r.id === sourceTank?.rackId);
  const sourceRoom = plan?.rooms.find(r => r.id === sourceRack?.roomId);
  const floor =
    plan?.floors.find(f => f.id === (floorId || sourceRoom?.floorId)) ||
    plan?.floors[0];
  const rooms =
    plan?.rooms.filter(r => r.kind === 'room' && r.floorId === floor?.id) || [];
  const room = rooms.find(r => r.id === (roomId || sourceRoom?.id)) || rooms[0];
  const racks = plan?.racks.filter(r => r.roomId === room?.id) || [];
  const rack = racks.find(r => r.id === rackId);
  const front =
    plan && rack
      ? targetFront(plan, rack, tanks, options, occupancy)
      : undefined;
  const selected = options.find(o => o.id === value);
  function choose(id: string) {
    onChange(id);
    setOpen(false);
  }
  return (
    <Card>
      <Btn
        alt
        label={
          (open ? 'Planı kapat' : '2D plandan hedef seç') +
          (selected ? ' · ' + selected.name : '')
        }
        onPress={() => setOpen(!open)}
      />
      {open &&
        (!plan ? (
          <Text style={ui.muted}>
            Yayımlanmış plan yok. Listeden hedef seç.
          </Text>
        ) : (
          <>
            <View style={ui.row}>
              <View style={{ flex: 1 }}>
                <Choice
                  label="Kat"
                  value={floor?.id || ''}
                  options={plan.floors}
                  onChange={id => {
                    setFloor(id);
                    setRoom('');
                    setRack('');
                  }}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Choice
                  label="Oda"
                  value={room?.id || ''}
                  options={rooms}
                  onChange={id => {
                    setRoom(id);
                    setRack('');
                  }}
                />
              </View>
            </View>
            {room && (!stepByStep || !rack) && (
              <Svg
                width="100%"
                height={stepByStep ? 155 : 210}
                viewBox={targetRoomBounds(room)}
              >
                <Polygon
                  points={room.outline.map(p => p.x + ',' + p.z).join(' ')}
                  fill="#fff"
                  stroke="#777"
                  strokeWidth={2}
                />
                {racks.map(r => (
                  <G
                    key={r.id}
                    onPress={() => setRack(r.id)}
                    accessibilityLabel={r.name + ' önden seç'}
                    transform={
                      'translate(' +
                      r.x +
                      ' ' +
                      r.z +
                      ') rotate(' +
                      r.angle +
                      ')'
                    }
                  >
                    <Rect
                      width={r.w}
                      height={r.d}
                      x={-r.w / 2}
                      y={-r.d / 2}
                      rx={3}
                      fill={r.id === rackId ? '#23574b' : '#dedede'}
                      stroke="#595959"
                    />
                    <Label
                      textAnchor="middle"
                      alignmentBaseline="middle"
                      fontSize={Math.min(17, Math.max(7, r.d / 3))}
                      fill={r.id === rackId ? 'white' : '#171717'}
                      pointerEvents="none"
                    >
                      {r.name || r.prefix}
                    </Label>
                  </G>
                ))}
              </Svg>
            )}
            {(!stepByStep || !rack) && (
              <Choice
                label="Önden seçilecek set"
                value={rack?.id || ''}
                options={racks}
                onChange={setRack}
              />
            )}
            {stepByStep && rack && (
              <Btn
                alt
                label={rack.name + ' · Seti değiştir'}
                onPress={() => setRack('')}
              />
            )}
            {front && rack && (
              <>
                <Text style={ui.muted}>
                  Önden görünüm · Dolu bölümler turuncu
                </Text>
                <Svg
                  width="100%"
                  height={stepByStep ? 175 : 220}
                  viewBox={[-5, -5, rack.w + 10, front.height + 10].join(' ')}
                >
                  {front.parts.map(p => (
                    <G
                      key={p.id}
                      accessibilityLabel={
                        p.name +
                        (p.occupied ? ' · Dolu' : ' · Boş') +
                        (p.enabled ? '' : ' · Seçilemez')
                      }
                      onPress={p.enabled ? () => choose(p.id) : undefined}
                    >
                      <Rect
                        x={p.x}
                        y={p.y}
                        width={p.w}
                        height={p.h}
                        rx={1}
                        fill={
                          p.id === value
                            ? '#23574b'
                            : p.occupied
                              ? '#f7d6ae'
                              : p.enabled
                                ? '#e9f2ed'
                                : '#dedede'
                        }
                        stroke={
                          p.occupied && !p.enabled ? '#a35417' : '#595959'
                        }
                        strokeDasharray={
                          !p.enabled && p.occupied ? '2 1' : undefined
                        }
                        strokeWidth={0.8}
                      />
                      <Label
                        x={p.x + p.w / 2}
                        y={p.y + p.h / 2}
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        fontSize={Math.min(
                          13,
                          Math.max(4, p.w / (p.name.length * 0.65)),
                        )}
                        fill={p.id === value ? 'white' : '#171717'}
                        pointerEvents="none"
                      >
                        {p.name}
                      </Label>
                    </G>
                  ))}
                </Svg>
              </>
            )}
          </>
        ))}
    </Card>
  );
}
