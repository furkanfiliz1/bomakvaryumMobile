import { StyleSheet, Text, View } from 'react-native';
import { color, money, styles } from './ui';

export type ActivityRowProps = {
  type: string;
  label: string;
  amount: number;
  dateLabel: string;
};

export function ActivityRow({
  type,
  label,
  amount,
  dateLabel,
}: ActivityRowProps) {
  const title = label ? type + ' · ' + label : type;
  return (
    <View
      style={local.row}
      accessible
      accessibilityLabel={`${title}, ${money(amount)}, ${dateLabel}`}
    >
      <View style={local.content}>
        <Text numberOfLines={2} style={styles.label}>
          {title}
        </Text>
        <Text style={styles.muted}>{dateLabel}</Text>
      </View>
      <Text style={local.amount}>{money(amount)}</Text>
    </View>
  );
}

const local = StyleSheet.create({
  row: {
    minHeight: 46,
    paddingVertical: 5,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  content: { flex: 1, minWidth: 0 },
  amount: {
    color: color.ink,
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
