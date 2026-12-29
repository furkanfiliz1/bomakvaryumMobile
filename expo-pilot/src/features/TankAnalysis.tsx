import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, color, styles } from '../components/ui';
import type { roomTankAnalysis } from '../../../src/v2/utils/tankList';

type Room = ReturnType<typeof roomTankAnalysis>[number];
export type TankDrilldown =
  | { roomId: string; view: 'physical'; status: 'empty' | 'partial' }
  | { roomId: string; view: 'sections'; status: 'empty' };

export function TankAnalysis({
  rooms,
  onDrilldown,
}: {
  rooms: Room[];
  onDrilldown: (item: TankDrilldown) => void;
}) {
  const sum = (key: 'physical' | 'empty' | 'partial' | 'full') =>
    rooms.reduce((total, room) => total + room[key], 0);
  return (
    <View style={local.stack}>
      <Card>
        <Text accessibilityRole="header" style={styles.label}>
          Odalara göre tank kullanımı
        </Text>
        <View style={local.metrics}>
          <Count label="Fiziksel tank" value={sum('physical')} />
          <Count label="Tamamen boş" value={sum('empty')} />
          <Count label="Kısmen dolu" value={sum('partial')} />
          <Count label="Tam dolu" value={sum('full')} />
        </View>
        {rooms.map((room) => (
          <View key={room.id || 'unknown'} style={local.room}>
            <Text style={styles.label}>{room.name}</Text>
            <Text style={styles.muted}>
              {[
                room.floor,
                room.physical + ' fiziksel tank',
                room.split ? room.split + ' bölünmüş' : '',
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            <View style={local.metrics}>
              <Count
                label="Tamamen boş"
                value={room.empty}
                action={() =>
                  onDrilldown({
                    roomId: room.id,
                    view: 'physical',
                    status: 'empty',
                  })
                }
              />
              <Count
                label="Kısmen dolu"
                value={room.partial}
                action={() =>
                  onDrilldown({
                    roomId: room.id,
                    view: 'physical',
                    status: 'partial',
                  })
                }
              />
              <Count label="Tam dolu" value={room.full} />
            </View>
            <Text style={styles.muted}>
              {room.sections} bölüm · {room.emptySections} boş bölüm
              {!!(room.uncertain + room.missing) &&
                ' · ' + (room.uncertain + room.missing) + ' kontrol gerekli'}
              {!!room.inactive && ' · ' + room.inactive + ' pasif'}
            </Text>
          </View>
        ))}
      </Card>
      <Card>
        <Text accessibilityRole="header" style={styles.label}>
          Odalara göre bölüm doluluğu
        </Text>
        {rooms.map((room) => (
          <View key={room.id || 'unknown'} style={local.room}>
            <View style={local.roomHeading}>
              <Text style={[styles.label, { flex: 1 }]}>
                {[room.floor, room.name].filter(Boolean).join(' / ')}
              </Text>
              <Text style={styles.muted}>
                {room.occupiedSections}/{room.sections} dolu
              </Text>
            </View>
            <View accessibilityLabel="Bölüm doluluğu" style={local.bar}>
              {room.occupiedSections > 0 && (
                <View
                  style={{
                    flex: room.occupiedSections,
                    backgroundColor: '#087c65',
                  }}
                />
              )}
              {room.emptySections > 0 && (
                <View
                  style={{
                    flex: room.emptySections,
                    backgroundColor: '#d5e5ed',
                  }}
                />
              )}
              {room.uncertainSections > 0 && (
                <View
                  style={{
                    flex: room.uncertainSections,
                    backgroundColor: '#bf791e',
                  }}
                />
              )}
              {room.inactiveSections > 0 && (
                <View
                  style={{
                    flex: room.inactiveSections,
                    backgroundColor: '#8496a1',
                  }}
                />
              )}
            </View>
            <View style={local.roomHeading}>
              {!!room.emptySections ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={room.name + ' boş bölümler'}
                  onPress={() =>
                    onDrilldown({
                      roomId: room.id,
                      view: 'sections',
                      status: 'empty',
                    })
                  }
                  style={local.link}
                >
                  <Text style={local.linkText}>
                    {room.emptySections} boş bölüm
                  </Text>
                </Pressable>
              ) : (
                <Text style={styles.muted}>0 boş bölüm</Text>
              )}
              <Text style={styles.muted}>
                {[
                  room.uncertainSections
                    ? room.uncertainSections + ' belirsiz'
                    : '',
                  room.inactiveSections ? room.inactiveSections + ' pasif' : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </View>
        ))}
      </Card>
    </View>
  );
}

function Count({
  label,
  value,
  action,
}: {
  label: string;
  value: number;
  action?: () => void;
}) {
  const content = (
    <>
      <Text
        style={[
          local.amount,
          action && value > 0 ? { color: color.teal } : undefined,
        ]}
      >
        {value}
      </Text>
      <Text style={local.caption}>{label}</Text>
    </>
  );
  return action && value > 0 ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label + ' ' + value}
      onPress={action}
      style={[local.count, local.clickable]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={local.count}>{content}</View>
  );
}

const local = StyleSheet.create({
  stack: { gap: 10 },
  room: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.edge,
    paddingTop: 9,
    gap: 5,
  },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
  count: {
    flexBasis: '22%',
    flexGrow: 1,
    minWidth: 62,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    minHeight: 44,
  },
  clickable: { backgroundColor: color.pale, borderRadius: 7 },
  amount: {
    color: color.ink,
    fontSize: 15,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  caption: {
    color: color.muted,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 13,
  },
  roomHeading: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bar: {
    height: 8,
    flexDirection: 'row',
    backgroundColor: color.edge,
    borderRadius: 4,
    overflow: 'hidden',
  },
  link: { minHeight: 40, justifyContent: 'center' },
  linkText: { color: color.teal, fontSize: 13, fontWeight: '600' },
});
