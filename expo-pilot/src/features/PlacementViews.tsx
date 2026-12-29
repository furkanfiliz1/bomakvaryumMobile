import Svg, { G, Polygon, Rect, Text as Label } from 'react-native-svg';
import { Platform, StyleSheet, View } from 'react-native';
import type {
  Floor,
  Placement,
  Rack,
  Room,
} from '../../../src/v2/types/layout';
import { extent, local } from '../../../src/v2/utils/layout';
import { color, Notice } from '../components/ui';

const polygon = (points: Floor['outline']) =>
  points.map(({ x, z }) => x + ',' + z).join(' ');

export function FloorOverview({
  floor,
  areas,
  roomId,
  onRoom,
}: {
  floor: Floor;
  areas: Room[];
  roomId?: string;
  onRoom: (id: string) => void;
}) {
  const points = [
    ...floor.outline,
    ...areas.flatMap((room) => room.outline.map((point) => local(point, room))),
  ];
  const { x, z, w, d } = extent(points);
  const margin = Math.max(w, d, 40) * 0.06;
  return (
    <View style={styles.frame}>
      <Svg
        width="100%"
        height={250}
        viewBox={[x - margin, z - margin, w + 2 * margin, d + 2 * margin].join(
          ' ',
        )}
      >
        <Polygon
          points={polygon(floor.outline)}
          fill={color.pale}
          stroke={color.muted}
          strokeWidth={2}
        />
        {areas.map((room) => {
          const roomBounds = extent(room.outline);
          const center = local(
            {
              x: roomBounds.x + roomBounds.w / 2,
              z: roomBounds.z + roomBounds.d / 2,
            },
            room,
          );
          const isRoom = room.kind === 'room';
          return (
            <G
              key={room.id}
              accessible={Platform.OS === 'web' ? undefined : isRoom}
              accessibilityRole={
                Platform.OS !== 'web' && isRoom ? 'button' : undefined
              }
              accessibilityLabel={
                isRoom ? 'Odayı aç · ' + room.name : undefined
              }
              onPress={isRoom ? () => onRoom(room.id) : undefined}
            >
              <Polygon
                points={polygon(
                  room.outline.map((point) => local(point, room)),
                )}
                fill={
                  room.id === roomId
                    ? '#d6ebe4'
                    : isRoom
                      ? color.white
                      : '#ebebeb'
                }
                stroke={isRoom ? color.teal : color.edge}
                strokeWidth={2}
              />
              {isRoom && (
                <Label
                  x={center.x}
                  y={center.z}
                  textAnchor="middle"
                  alignmentBaseline="middle"
                  fontSize={Math.min(
                    22,
                    Math.max(8, Math.min(roomBounds.w, roomBounds.d) / 7),
                  )}
                  fill={color.ink}
                  pointerEvents="none"
                >
                  {room.name}
                </Label>
              )}
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

export function RackFront({
  rack,
  tanks,
  selected,
  onTank,
  status,
}: {
  rack?: Rack;
  tanks: Placement[];
  selected?: string;
  onTank: (id: string) => void;
  status: (id: string) => 'active' | 'warning' | 'empty';
}) {
  if (!rack) return <Notice>Önden görünüm için set seçin.</Notice>;
  if (!tanks.length) return <Notice>Bu sette akvaryum yok.</Notice>;
  const top = Math.max(
    60,
    ...tanks.map((tank) => (rack.shelfHeights[tank.level] || 0) + tank.h),
  );
  const margin = Math.max(rack.w, top) * 0.08;
  return (
    <View style={[styles.frame, styles.front]}>
      <Svg
        width="100%"
        height={250}
        viewBox={[-margin, -margin, rack.w + 2 * margin, top + 2 * margin].join(
          ' ',
        )}
      >
        {rack.shelfHeights.map((shelf, index) => (
          <Rect
            key={index}
            x={0}
            y={top - shelf}
            width={rack.w}
            height={3}
            fill="#6d8a80"
          />
        ))}
        {tanks.map((tank) => {
          const y = top - (rack.shelfHeights[tank.level] || 0) - tank.h;
          const state = status(tank.id);
          return (
            <G
              key={tank.id}
              accessible={Platform.OS === 'web' ? undefined : true}
              accessibilityRole={Platform.OS === 'web' ? undefined : 'button'}
              accessibilityLabel={'Akvaryumu aç · ' + tank.code}
              onPress={() => onTank(tank.id)}
            >
              <Rect
                x={tank.x}
                y={y}
                width={tank.w}
                height={tank.h}
                rx={2}
                stroke={tank.id === selected ? '#ebba75' : '#7da798'}
                strokeWidth={tank.id === selected ? 2.5 : 1.4}
                fill={
                  state === 'warning'
                    ? '#624d32'
                    : state === 'active'
                      ? '#296554'
                      : '#31453f'
                }
              />
              <Label
                x={tank.x + tank.w / 2}
                y={y + tank.h / 2}
                textAnchor="middle"
                alignmentBaseline="middle"
                fontSize={Math.min(
                  17,
                  Math.max(6, tank.w / Math.max(5, tank.code.length + 1)),
                )}
                fill={color.white}
                pointerEvents="none"
              >
                {tank.code}
              </Label>
            </G>
          );
        })}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderWidth: 1,
    borderColor: color.edge,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: color.white,
  },
  front: { backgroundColor: '#182e28' },
});
