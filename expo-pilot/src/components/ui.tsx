import Feather from '@expo/vector-icons/Feather';
import type { ComponentProps, ReactNode } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export const color = {
  background: '#f2f2f2',
  white: '#ffffff',
  ink: '#171717',
  muted: '#595959',
  teal: '#23574b',
  pale: '#ededed',
  edge: '#dedede',
  amber: '#965600',
  amberBg: '#fff4da',
  error: '#9a362d',
};
export const valueColors = {
  positive: color.teal,
  negative: color.error,
  warning: color.amber,
  neutral: color.ink,
};
export function amountTone(amount: number): keyof typeof valueColors {
  if (amount > 0) return 'positive';
  if (amount < 0) return 'negative';
  return 'neutral';
}

export type IconName = ComponentProps<typeof Feather>['name'];
export const money = (value: number) =>
  new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 2,
  }).format(value);
export const number = (value: number) =>
  new Intl.NumberFormat('tr-TR').format(value);

export function Logo({ large = false }: { large?: boolean }) {
  return (
    <Image
      source={require('../../assets/bom.webp')}
      accessibilityLabel="Bom Akvaryum"
      style={{
        width: large ? 74 : 30,
        height: large ? 74 : 30,
        borderRadius: large ? 17 : 7,
      }}
    />
  );
}
export function Button({
  children,
  onPress,
  outline = false,
  disabled = false,
  icon,
  label,
}: {
  children: ReactNode;
  onPress: () => void;
  outline?: boolean;
  disabled?: boolean;
  icon?: IconName;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        label ?? (typeof children === 'string' ? children : undefined)
      }
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outline && styles.outline,
        (pressed || disabled) && { opacity: 0.62 },
      ]}
    >
      {icon && (
        <Feather
          name={icon}
          size={16}
          color={outline ? color.ink : color.white}
        />
      )}
      <Text style={[styles.buttonText, outline && { color: color.ink }]}>
        {children}
      </Text>
    </Pressable>
  );
}
export function Card({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return <View style={[styles.card, style]}>{children}</View>;
}
export function Page({ children }: { children: ReactNode }) {
  return (
    <ScrollView
      style={styles.page}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.contents}
    >
      <View style={styles.column}>{children}</View>
    </ScrollView>
  );
}
export function Notice({
  children,
  warning = false,
}: {
  children: ReactNode;
  warning?: boolean;
}) {
  return (
    <View
      style={[styles.notice, warning && { backgroundColor: color.amberBg }]}
    >
      <Feather
        name={warning ? 'alert-triangle' : 'info'}
        size={16}
        color={warning ? color.amber : color.teal}
      />
      <Text
        style={[styles.muted, { flex: 1 }, warning && { color: color.amber }]}
      >
        {children}
      </Text>
    </View>
  );
}
export function Loading() {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={color.teal} />
      <Text style={styles.muted}>Yükleniyor…</Text>
    </View>
  );
}
export function Segments<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { value: T; label: string }[];
  value?: T;
  onChange: (next: T) => void;
  label?: string;
}) {
  return (
    <View accessibilityLabel={label} style={styles.segments}>
      {options.map((item) => (
        <Pressable
          key={item.value}
          accessibilityRole="button"
          accessibilityState={{ selected: value === item.value }}
          onPress={() => onChange(item.value)}
          style={[
            styles.segment,
            value === item.value && styles.segmentSelected,
          ]}
        >
          <Text
            style={[
              styles.segmentText,
              value === item.value && styles.segmentActive,
            ]}
          >
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: color.background },
  contents: { padding: 14, paddingBottom: 24, alignItems: 'center' },
  column: {
    alignSelf: 'stretch',
    maxWidth: 740,
    width: '100%',
    marginHorizontal: 'auto',
    gap: 11,
  },
  card: {
    backgroundColor: color.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: color.edge,
    padding: 14,
    gap: 9,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    gap: 7,
    backgroundColor: color.ink,
  },
  outline: {
    backgroundColor: color.white,
    borderWidth: 1,
    borderColor: color.edge,
  },
  buttonText: { fontSize: 14, fontWeight: '700', color: color.white },
  heading: { color: color.ink, fontSize: 20, fontWeight: '700' },
  pageTitle: {
    color: color.ink,
    fontSize: 27,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  label: { color: color.ink, fontSize: 14, fontWeight: '600' },
  muted: { color: color.muted, fontSize: 13, lineHeight: 19 },
  notice: {
    backgroundColor: color.pale,
    padding: 11,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 36,
    gap: 10,
  },
  segments: {
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: 3,
    gap: 3,
    borderRadius: 9,
    backgroundColor: color.pale,
  },
  segment: {
    flex: 1,
    minHeight: 38,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
  },
  segmentSelected: { backgroundColor: color.white },
  segmentText: {
    color: color.muted,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  segmentActive: { color: color.teal, fontWeight: '700' },
});
