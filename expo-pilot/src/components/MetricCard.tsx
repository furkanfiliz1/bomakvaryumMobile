import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, color, styles, type IconName } from './ui';

export function MetricCard({
  label,
  value,
  detail,
  icon,
  onPress,
}: {
  label: string;
  value: string;
  detail: string;
  icon: IconName;
  onPress?: () => void;
}) {
  const content = (
    <Card style={local.metric}>
      <View style={local.metricTop}>
        <Feather name={icon} size={16} color={color.ink} />
        <Text style={[styles.muted, { flex: 1 }]}>{label}</Text>
        {onPress && (
          <Feather name="arrow-up-right" size={13} color={color.muted} />
        )}
      </View>
      <Text style={local.amount} adjustsFontSizeToFit numberOfLines={1}>
        {value}
      </Text>
      <Text style={local.small}>{detail}</Text>
    </Card>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label + ' · ' + value}
      style={local.cell}
      onPress={onPress}
    >
      {content}
    </Pressable>
  ) : (
    <View style={local.cell}>{content}</View>
  );
}

const local = StyleSheet.create({
  cell: { flexBasis: '46%', flexGrow: 1, flexShrink: 1, minWidth: 0 },
  metric: {
    minHeight: 86,
    justifyContent: 'center',
    gap: 3,
    padding: 11,
    borderRadius: 14,
  },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amount: {
    color: color.ink,
    fontSize: 21,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  small: { color: color.muted, fontSize: 11 },
});
