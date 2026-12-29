import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { OptionList, Panel, type Option } from '../components/choice';
import { FormSelect } from '../components/FormSelect';
import { Button } from '../components/ui';
import type { Floor, Room } from '../../../src/v2/types/layout';

export type TankStatusFilter =
  | 'all'
  | 'empty'
  | 'full'
  | 'uncertain'
  | 'inactive';
export type TankFiltersValue = {
  floorId: string;
  roomId: string;
  status: TankStatusFilter;
};
export const initialTankFilters: TankFiltersValue = {
  floorId: 'all',
  roomId: 'all',
  status: 'all',
};

export const tankStatusOptions: { id: TankStatusFilter; name: string }[] = [
  { id: 'all', name: 'Tümü' },
  { id: 'empty', name: 'Boş' },
  { id: 'full', name: 'Dolu' },
  { id: 'uncertain', name: 'Konum belirsiz' },
  { id: 'inactive', name: 'Kapalı' },
];

type Field = keyof TankFiltersValue;
const labels = { floorId: 'Kat', roomId: 'Oda', status: 'Doluluk durumu' };

export function TankFilters({
  value,
  floors,
  rooms,
  showStatus,
  onApply,
  onClose,
}: {
  value: TankFiltersValue;
  floors: Floor[];
  rooms: Room[];
  showStatus: boolean;
  onApply: (filters: TankFiltersValue) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const [field, setField] = useState<Field | null>(null);
  const options: Record<Field, Option[]> = {
    floorId: [{ id: 'all', name: 'Tüm katlar' }, ...floors],
    roomId: [
      { id: 'all', name: 'Tüm odalar' },
      ...rooms
        .filter(
          (room) =>
            room.kind === 'room' &&
            (draft.floorId === 'all' || draft.floorId === room.floorId),
        )
        .map((room) => ({
          id: room.id,
          name: room.name,
          detail: floors.find((floor) => floor.id === room.floorId)?.name,
        })),
    ],
    status: tankStatusOptions,
  };
  function select(key: Field, id: string) {
    if (key === 'floorId') {
      setDraft((previous) => ({
        ...previous,
        floorId: id,
        roomId:
          id === 'all' ||
          rooms.some(
            (room) => room.id === previous.roomId && room.floorId === id,
          )
            ? previous.roomId
            : 'all',
      }));
    } else if (key === 'roomId')
      setDraft((previous) => ({ ...previous, roomId: id }));
    else {
      const status = tankStatusOptions.find((option) => option.id === id);
      if (status) setDraft((previous) => ({ ...previous, status: status.id }));
    }
    setField(null);
  }
  function close() {
    if (field) setField(null);
    else onClose();
  }
  return (
    <Panel title={field ? labels[field] : 'Detaylı filtre'} onClose={close}>
      {field ? (
        <>
          <OptionList
            key={field}
            options={options[field]}
            value={draft[field]}
            onChange={(id) => select(field, id)}
          />
          <Button outline onPress={() => setField(null)}>
            Filtrelere dön
          </Button>
        </>
      ) : (
        <>
          <ScrollView
            style={{ flexGrow: 0 }}
            contentContainerStyle={local.fields}
          >
            {(showStatus
              ? (['floorId', 'roomId', 'status'] as const)
              : (['floorId', 'roomId'] as const)
            ).map((key) => (
              <FormSelect
                key={key}
                label={labels[key]}
                value={
                  options[key].find((item) => item.id === draft[key])?.name
                }
                onPress={() => setField(key)}
              />
            ))}
          </ScrollView>
          <View style={local.actions}>
            <View style={{ flex: 1 }}>
              <Button
                outline
                onPress={() =>
                  setDraft({
                    ...initialTankFilters,
                    status: showStatus ? 'all' : draft.status,
                  })
                }
              >
                Temizle
              </Button>
            </View>
            <View style={{ flex: 2 }}>
              <Button onPress={() => onApply(draft)}>Filtreleri uygula</Button>
            </View>
          </View>
        </>
      )}
    </Panel>
  );
}
const local = StyleSheet.create({
  fields: { gap: 4 },
  actions: { flexDirection: 'row', gap: 8 },
});
