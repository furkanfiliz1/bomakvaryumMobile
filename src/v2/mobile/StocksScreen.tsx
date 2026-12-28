import React, { useState } from 'react';
import { Text, View, TouchableOpacity, StyleSheet } from 'react-native';
import Icon from '../../components/Icon';
import { colors } from '../../theme';
import { useDataV2 } from './data';
import { Btn, Card, Choice, Field, Page, ui, money } from './ui';
import { TankDetail, StockForm, type AddToCart } from './InventoryScreens';
import {
  portion,
  stockLabel,
  resolveSection,
  grades,
  gradeLabel,
} from '../utils/partitions';
import { stockPurpose } from '../utils/stockPurpose';
import { countAlerts } from '../utils/dashboardAlerts';
import { growthForecast } from '../utils/growthForecast';
import { calendarDay } from '../utils/reportPeriod';
import type { TankStock } from '../types/tank';
import type { TankListRow } from '../utils/tankList';
type Mode = 'all' | 'count' | 'grade' | 'sell';
export function StocksScreen({
  addToCart,
  initialFilter = 'all',
  onTankSelect,
  onCart,
}: {
  addToCart: AddToCart;
  initialFilter?: Mode;
  onTankSelect: () => void;
  onCart: () => void;
}) {
  const d = useDataV2();
  const [query, setQuery] = useState('');
  const [room, setRoom] = useState('');
  const [fish, setFish] = useState('');
  const [grade, setGrade] = useState('');
  const [filter, setFilter] = useState<Mode>(initialFilter);
  const [limit, setLimit] = useState(40);
  const [selected, setSelected] = useState<{
    row: TankListRow;
    stock: TankStock;
    action?: 'count' | 'move' | 'sell' | 'purpose';
  }>();
  const alertIds = new Set(countAlerts(d.current.stocks).rows.map((s) => s.id));
  const gradeIds = new Set(
    d.movements
      ? growthForecast(
          d.current.stocks,
          d.movements,
          calendarDay(new Date()),
        ).grading.map((g) => g.stock.id)
      : [],
  );
  const rows = d.current.stocks
    .flatMap((s) => {
      const t = d.current.tanks.find((t) => t.id === s.tankId);
      const slot = t && resolveSection(t, s.sectionId || 'main')?.id;
      const row = d.current.rows.find(
        (r) => r.tankId === s.tankId && r.slot === slot,
      );
      return row && row.isActive && (s.unknown || s.quantity > 0)
        ? [{ row, stock: s }]
        : [];
    })
    .filter(
      ({ row, stock: s }) =>
        (!room || row.roomId === room) &&
        (!fish || s.fishTypeId === fish) &&
        (!grade || s.grade === grade) &&
        (!query ||
          (row.code + ' ' + s.fishTypeName)
            .toLocaleLowerCase('tr')
            .includes(query.toLocaleLowerCase('tr'))) &&
        (filter === 'all' ||
          (filter === 'count' && alertIds.has(s.id)) ||
          (filter === 'grade' && gradeIds.has(s.id)) ||
          (filter === 'sell' &&
            !s.unknown &&
            s.quantity > 0 &&
            stockPurpose(s) !== 'breeding')),
    );
  return (
    <Page>
      <View style={ui.between}>
        <Text style={ui.label}>{rows.length} stok grubu</Text>
        <View style={ui.row}>
          <Btn label="Sepet" alt onPress={onCart} />
          <Btn label="+ Stok" onPress={onTankSelect} />
        </View>
      </View>
      <Field
        label="Tank / tür ara"
        value={query}
        onChangeText={(v) => {
          setQuery(v);
          setLimit(40);
        }}
      />
      <Choice
        label="Oda"
        value={room}
        options={[
          { id: '', name: 'Tüm odalar' },
          ...d.current.rooms.map((r) => ({ id: r.id, name: r.name })),
        ]}
        onChange={setRoom}
      />
      <Choice
        label="Tür"
        value={fish}
        options={[
          { id: '', name: 'Tüm türler' },
          ...d.fish.rows
            .filter((f) => f.id)
            .map((f) => ({ id: f.id!, name: f.name })),
        ]}
        onChange={setFish}
      />
      <Choice
        label="Boy"
        value={grade}
        options={[
          { id: '', name: 'Tüm boylar' },
          ...grades.map((g) => ({ id: g, name: gradeLabel(g) })),
        ]}
        onChange={setGrade}
      />
      <View style={ui.row}>
        {(
          [
            ['all', 'Tümü'],
            ['count', 'Sayım'],
            ['grade', 'Boylama'],
            ['sell', 'Satış'],
          ] as const
        ).map(([id, label]) => (
          <Btn
            key={id}
            label={label}
            alt={filter !== id}
            onPress={() => setFilter(id)}
          />
        ))}
      </View>
      {!d.ready && <Text style={ui.muted}>{d.error || 'Yükleniyor...'}</Text>}
      {rows.slice(0, limit).map(({ row, stock: s }) => (
        <Card key={s.id}>
          <View style={ui.between}>
            <View style={{ flex: 1 }}>
              <Text style={ui.label}>
                {row.code} · {s.fishTypeName}
              </Text>
              <Text style={ui.muted}>
                {row.roomName} · {stockLabel(s)}
              </Text>
            </View>
            <Text style={ui.label}>{portion(s)}</Text>
          </View>
          <Text style={ui.text}>
            {money(s.estimatedPrice || 0)} birim · {s.deathCount || 0} ölüm
          </Text>
          <View style={ui.row}>
            {(
              [
                { icon: 'edit-2', action: 'count', label: 'Sayım' },
                { icon: 'arrow-up-right', action: 'move', label: 'Taşı / boy' },
                { icon: 'shopping-cart', action: 'sell', label: 'Sat' },
                {
                  icon: 'sliders-horizontal',
                  action: 'purpose',
                  label: 'Amaç',
                },
              ] as const
            ).map((a) => (
              <TouchableOpacity
                key={a.action}
                accessibilityLabel={a.label}
                disabled={
                  (a.action === 'sell' &&
                    (s.unknown ||
                      !s.quantity ||
                      stockPurpose(s) === 'breeding')) ||
                  (a.action === 'move' && (s.unknown || !s.quantity))
                }
                onPress={() => setSelected({ row, stock: s, action: a.action })}
                style={styles.action}
              >
                <Icon name={a.icon} color={colors.primary.main} size={17} />
                <Text style={styles.label}>{a.label}</Text>
              </TouchableOpacity>
            ))}
            <Btn
              alt
              label="Tankı aç"
              onPress={() => setSelected({ row, stock: s })}
            />
          </View>
        </Card>
      ))}
      {rows.length > limit && (
        <Btn label="Daha fazla" alt onPress={() => setLimit((n) => n + 40)} />
      )}
      {d.ready && !rows.length && (
        <Text style={ui.muted}>Bu filtrede stok yok.</Text>
      )}
      {selected &&
        (selected.action ? (
          <StockForm
            action={selected.action}
            stock={selected.stock}
            row={selected.row}
            onClose={() => setSelected(undefined)}
            addToCart={addToCart}
          />
        ) : (
          <TankDetail
            row={selected.row}
            onClose={() => setSelected(undefined)}
            addToCart={addToCart}
          />
        ))}
    </Page>
  );
}
const styles = StyleSheet.create({
  action: {
    minHeight: 44,
    backgroundColor: colors.primary[200],
    borderRadius: 8,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  label: { fontSize: 12, color: colors.primary.main, fontWeight: '600' },
});
