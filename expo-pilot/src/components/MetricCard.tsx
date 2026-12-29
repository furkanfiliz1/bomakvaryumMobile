import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, color, styles, type IconName } from './ui';

const tones = {
  teal: { ink: color.teal, bg: color.pale },
  orange: { ink: '#ac5a34', bg: '#f9eee9' },
  violet: { ink: '#6446ad', bg: '#f0edfa' },
};

export function MetricCard({
  label,
  value,
  detail,
  icon,
  tone = 'teal',
  onPress,
}: {
  label: string;
  value: string;
  detail: string;
  icon: IconName;
  tone?: keyof typeof tones;
  onPress?: () => void;
}) {
  const palette = tones[tone];
  const content = (
    <Card style={local.metric}>
      <View style={local.metricTop}>
        <View style={[local.icon, { backgroundColor: palette.bg }]}>
          <Feather name={icon} size={16} color={palette.ink} />
        </View>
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
      accessibilityLabel={label}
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
  cell: { flexBasis: '47%', flexGrow: 1, minWidth: 110 },
  metric: {
    minHeight: 111,
    justifyContent: 'center',
    gap: 5,
    padding: 11,
    borderRadius: 14,
  },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: {
    color: color.ink,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  small: { color: color.muted, fontSize: 11 },
});
