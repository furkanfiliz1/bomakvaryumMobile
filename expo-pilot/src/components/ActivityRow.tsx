import Feather from '@expo/vector-icons/Feather';
import { StyleSheet, Text, View } from 'react-native';
import { color, money, type IconName } from './ui';

export type ActivityRowProps = {
  type: string;
  label: string;
  amount: number;
  dateLabel: string;
};

const appearances: Record<
  string,
  { icon: IconName; ink: string; background: string }
> = {
  Satış: { icon: 'shopping-cart', ink: '#097757', background: '#e7f5ef' },
  Tahsilat: { icon: 'credit-card', ink: '#097757', background: '#e7f5ef' },
  Gider: { icon: 'trending-down', ink: '#a3532b', background: '#fbefe8' },
  Alış: { icon: 'shopping-bag', ink: '#a3532b', background: '#fbefe8' },
};
const neutral = {
  icon: 'activity',
  ink: color.teal,
  background: color.pale,
} as const;

export function ActivityRow({
  type,
  label,
  amount,
  dateLabel,
}: ActivityRowProps) {
  const appearance = appearances[type] || neutral;
  const title = label ? type + ' · ' + label : type;
  return (
    <View
      style={styles.row}
      accessible
      accessibilityLabel={`${title}, ${money(amount)}, ${dateLabel}`}
    >
      <View style={[styles.icon, { backgroundColor: appearance.background }]}>
        <Feather name={appearance.icon} color={appearance.ink} size={17} />
      </View>
      <View style={styles.content}>
        <Text numberOfLines={1} style={styles.title}>
          {title}
        </Text>
        <Text style={[styles.amount, { color: appearance.ink }]}>
          {money(amount)}
        </Text>
      </View>
      <Text style={styles.date}>{dateLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 53,
    paddingVertical: 7,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  content: { flex: 1, minWidth: 0, gap: 2 },
  title: { color: color.ink, fontSize: 13, lineHeight: 18, fontWeight: '700' },
  amount: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  date: {
    color: color.muted,
    fontSize: 11,
    lineHeight: 18,
    fontVariant: ['tabular-nums'],
  },
});
