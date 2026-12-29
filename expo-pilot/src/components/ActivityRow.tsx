import Feather from '@expo/vector-icons/Feather';
import { StyleSheet, Text, View } from 'react-native';
import {
  amountTone,
  color,
  money,
  styles,
  valueColors,
  type IconName,
} from './ui';

export type ActivityRowProps = {
  type: string;
  label: string;
  amount: number;
  dateLabel: string;
};

const marks: Record<
  string,
  { icon: IconName; ink: string; direction: 1 | -1 }
> = {
  Satış: { icon: 'trending-up', ink: color.teal, direction: 1 },
  Tahsilat: { icon: 'credit-card', ink: color.teal, direction: 1 },
  Gider: { icon: 'trending-down', ink: color.error, direction: -1 },
  Alış: { icon: 'shopping-bag', ink: color.error, direction: -1 },
};

export function ActivityRow({
  type,
  label,
  amount,
  dateLabel,
}: ActivityRowProps) {
  const title = label ? type + ' · ' + label : type;
  const mark = marks[type];
  const tone = mark ? amountTone(mark.direction * amount) : 'neutral';
  return (
    <View
      style={local.row}
      accessible
      accessibilityLabel={`${title}, ${money(amount)}, ${dateLabel}`}
    >
      {mark && <Feather name={mark.icon} size={17} color={mark.ink} />}
      <View style={local.content}>
        <Text numberOfLines={2} style={styles.label}>
          {title}
        </Text>
        <Text style={styles.muted}>{dateLabel}</Text>
      </View>
      <Text style={[local.amount, { color: valueColors[tone] }]}>
        {money(amount)}
      </Text>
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
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
