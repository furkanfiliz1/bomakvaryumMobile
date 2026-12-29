import Feather from '@expo/vector-icons/Feather';
import { Pressable, StyleSheet, Text } from 'react-native';
import { color, styles } from './ui';

export function FormSelect({
  label,
  value,
  onPress,
}: {
  label: string;
  value?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={value}
      onPress={onPress}
      style={local.row}
    >
      <Text style={styles.label}>{label}</Text>
      <Text numberOfLines={2} style={local.value}>
        {value || 'Seç'}
      </Text>
      <Feather name="chevron-right" size={16} color={color.muted} />
    </Pressable>
  );
}
export const fieldStyle = {
  minHeight: 44,
  paddingHorizontal: 12,
  borderWidth: 1,
  borderColor: color.edge,
  borderRadius: 8,
  color: color.ink,
  fontSize: 16,
} as const;
const local = StyleSheet.create({
  row: {
    minHeight: 47,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: color.edge,
  },
  value: {
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
    color: color.ink,
    fontWeight: '600',
    fontSize: 14,
  },
});
