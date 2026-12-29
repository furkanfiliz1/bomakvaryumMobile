import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, color, styles, type IconName } from './ui';

export function MetricCard({
  label,
  value,
  detail,
  icon,
  iconColor = color.ink,
  onPress,
}: {
  label: string;
  value: string;
  detail: string;
  icon: IconName;
  iconColor?: string;
  onPress?: () => void;
}) {
  const [valueWidth, setValueWidth] = useState(0);
  const amountSize =
    valueWidth > 0 && value.length
      ? Math.max(
          12,
          Math.min(21, Math.floor(valueWidth / (value.length * 0.6))),
        )
      : 21;
  const content = (
    <Card style={local.metric}>
      <Feather name={icon} size={19} color={iconColor} />
      <View
        style={local.content}
        onLayout={(event) => {
          setValueWidth(Math.floor(event.nativeEvent.layout.width));
        }}
      >
        <View style={local.metricTop}>
          <Text style={[styles.muted, { flex: 1 }]}>{label}</Text>
          {onPress && (
            <Feather name="arrow-up-right" size={12} color={color.muted} />
          )}
        </View>
        <Text
          style={[local.amount, { fontSize: amountSize }]}
          adjustsFontSizeToFit
          numberOfLines={1}
        >
          {value}
        </Text>
        <Text style={local.small}>{detail}</Text>
      </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 14,
  },
  content: { flex: 1, minWidth: 0, gap: 3 },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  amount: {
    color: color.ink,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  small: { color: color.muted, fontSize: 11 },
});
