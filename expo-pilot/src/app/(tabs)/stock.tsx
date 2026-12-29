import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { InventoryRow } from '../../components/InventoryRow';
import {
  color,
  Loading,
  Notice,
  number,
  Segments,
  styles,
} from '../../components/ui';
import { usePilot } from '../../features/session';

const filters = [
  { value: 'all', label: 'Tümü' },
  { value: 'exact', label: 'Net' },
  { value: 'estimated', label: 'Tahmini' },
  { value: 'unknown', label: 'Sayılmadı' },
] as const;

export default function Stock() {
  const { data, dataError } = usePilot();
  const [search, setSearch] = useState('');
  const [filter, setFilter] =
    useState<(typeof filters)[number]['value']>('all');
  if (dataError)
    return (
      <View style={local.top}>
        <Notice warning>{dataError}</Notice>
      </View>
    );
  if (!data) return <Loading />;
  const tanks = new Map(data.tanks.map((tank) => [tank.id, tank.code]));
  const groups = new Map<
    string,
    {
      id: string;
      name: string;
      tank: string;
      grade: string;
      exact: number;
      estimated: number;
      unknown: number;
    }
  >();
  const term = search.trim().toLocaleLowerCase('tr');
  for (const stock of data.stocks) {
    if (!stock.unknown && !(stock.quantity > 0)) continue;
    const name = stock.fishTypeName || 'Balık';
    const tank = stock.tankName || tanks.get(stock.tankId) || 'Tank';
    const grade = stock.grade || 'Boy belirtilmemiş';
    if (
      !(name + ' ' + tank + ' ' + grade).toLocaleLowerCase('tr').includes(term)
    )
      continue;
    const id = JSON.stringify([
      stock.tankId,
      stock.sectionId || 'main',
      stock.fishTypeId,
      grade,
    ]);
    const group = groups.get(id) || {
      id,
      name,
      tank,
      grade,
      exact: 0,
      estimated: 0,
      unknown: 0,
    };
    if (stock.unknown) group.unknown += 1;
    else if (stock.estimated) group.estimated += stock.quantity;
    else group.exact += stock.quantity;
    groups.set(id, group);
  }
  const matching = [...groups.values()].filter(
    (group) => filter === 'all' || group[filter] > 0,
  );
  matching.sort(
    (a, b) =>
      a.tank.localeCompare(b.tank, 'tr', { numeric: true }) ||
      a.name.localeCompare(b.name, 'tr'),
  );
  const total = matching.reduce((n, row) => n + row.exact, 0);
  const estimated = matching.reduce((n, row) => n + row.estimated, 0);
  return (
    <View style={styles.page}>
      <FlatList
        data={matching}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={local.body}
        ListHeaderComponent={
          <View style={local.top}>
            <View>
              <Text accessibilityRole="header" style={styles.heading}>
                Güncel stok
              </Text>
              <Text style={styles.muted}>
                {matching.length} grup · {number(total)} net adet
                {estimated ? ' · ≈ ' + number(estimated) : ''}
              </Text>
            </View>
            <View style={local.search}>
              <Feather name="search" size={17} color={color.muted} />
              <TextInput
                accessibilityLabel="Stok ara"
                value={search}
                onChangeText={setSearch}
                placeholder="Tür, tank veya boy ara"
                placeholderTextColor={color.muted}
                autoCorrect={false}
                style={local.input}
              />
            </View>
            <Segments
              options={filters}
              value={filter}
              onChange={setFilter}
              label="Sayım filtresi"
            />
          </View>
        }
        ListEmptyComponent={
          <View style={local.top}>
            <Notice>Eşleşen stok yok.</Notice>
          </View>
        }
        ItemSeparatorComponent={() => <View style={local.separator} />}
        renderItem={({ item }) => (
          <View style={local.item}>
            <InventoryRow
              title={item.name}
              subtitle={item.tank + ' · ' + item.grade}
              exact={item.exact}
              estimated={item.estimated}
              unknown={item.unknown}
            />
          </View>
        )}
      />
    </View>
  );
}
const local = StyleSheet.create({
  body: {
    paddingBottom: 24,
    paddingHorizontal: 14,
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
  },
  top: { paddingVertical: 14, gap: 10 },
  search: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: color.edge,
    backgroundColor: color.white,
  },
  input: { flex: 1, minHeight: 44, fontSize: 16, color: color.ink },
  item: { backgroundColor: color.white },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: color.edge },
});
