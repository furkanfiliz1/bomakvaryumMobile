import Feather from '@expo/vector-icons/Feather';
import { StyleSheet, Text, View } from 'react-native';
import { color, number, styles } from './ui';

export function InventoryRow({
  title,
  subtitle,
  exact,
  estimated,
  unknown,
}: {
  title: string;
  subtitle: string;
  exact: number;
  estimated: number;
  unknown: number;
}) {
  return (
    <View style={local.row}>
      <View style={local.marker}>
        <Feather name="box" size={17} color={color.teal} />
      </View>
      <View style={local.info}>
        <Text numberOfLines={1} style={styles.label}>
          {title}
        </Text>
        <Text numberOfLines={1} style={styles.muted}>
          {subtitle}
        </Text>
      </View>
      <View style={local.counts}>
        {exact > 0 && <Text style={local.exact}>{number(exact)} net</Text>}
        {estimated > 0 && (
          <Text style={local.estimated}>≈ {number(estimated)} tahmini</Text>
        )}
        {unknown > 0 && <Text style={local.unknown}>Sayım bekliyor</Text>}
      </View>
    </View>
  );
}
const local = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    minHeight: 57,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  marker: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: color.pale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: { minWidth: 0, flex: 1 },
  counts: { alignItems: 'flex-end', maxWidth: '45%' },
  exact: {
    color: color.ink,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  estimated: { color: color.teal, fontSize: 12, fontWeight: '600' },
  unknown: { color: color.amber, fontSize: 11, fontWeight: '600' },
});
