import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, spacing, typography, shadows } from '../../theme';
export const ui = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  body: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  heading: { ...typography.h2, color: colors.secondary.main },
  label: { ...typography.h5, color: colors.neutral[900] },
  text: { ...typography.body2, color: colors.neutral[800] },
  muted: { ...typography.caption, color: colors.neutral[700] },
  error: { ...typography.body2, color: colors.error[900] },
  card: {
    padding: spacing.md,
    borderRadius: 12,
    backgroundColor: colors.common.white,
    ...shadows.card,
    gap: spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flexWrap: 'wrap',
  },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  btn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: 8,
    minHeight: 44,
    justifyContent: 'center',
    backgroundColor: colors.primary.main,
  },
  btnAlt: { backgroundColor: colors.primary[200] },
  btnText: {
    ...typography.h6,
    color: colors.common.white,
    textAlign: 'center',
  },
  altText: { color: colors.primary.main },
  disabled: { opacity: 0.45 },
  input: {
    borderWidth: 1,
    borderColor: colors.grey[300],
    borderRadius: 8,
    padding: spacing.md,
    minHeight: 46,
    color: colors.neutral[900],
    backgroundColor: colors.common.white,
  },
  modal: { flex: 1, backgroundColor: colors.background },
});
export function Page({
  children,
  scrollEnabled = true,
}: {
  children: React.ReactNode;
  scrollEnabled?: boolean;
}) {
  return (
    <ScrollView
      style={ui.page}
      contentContainerStyle={ui.body}
      keyboardShouldPersistTaps="handled"
      scrollEnabled={scrollEnabled}
      pinchGestureEnabled={false}
    >
      {children}
    </ScrollView>
  );
}
export function Card({ children }: { children: React.ReactNode }) {
  return <View style={ui.card}>{children}</View>;
}
export function Btn({
  label,
  onPress,
  alt = false,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  alt?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[ui.btn, alt && ui.btnAlt, disabled && ui.disabled]}
    >
      <Text style={[ui.btnText, alt && ui.altText]}>{label}</Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={ui.muted}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={colors.neutral[500]}
        style={ui.input}
      />
    </View>
  );
}
export function Choice({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: { id: string; name: string }[];
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(30);
  const choice = options.find((o) => o.id === value);
  const filtered = options.filter((o) =>
    o.name.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')),
  );
  return (
    <View style={{ gap: 4 }}>
      <Text style={ui.muted}>{label}</Text>
      <Btn
        label={choice?.name || 'Seç…'}
        alt
        onPress={() => {
          setQuery('');
          setLimit(30);
          setOpen((v) => !v);
        }}
      />
      {open && (
        <View style={ui.card}>
          <Field
            label="Ara"
            value={query}
            onChangeText={(v) => {
              setQuery(v);
              setLimit(30);
            }}
          />
          {filtered.slice(0, limit).map((o) => (
            <Btn
              key={o.id}
              label={o.name}
              alt={o.id !== value}
              onPress={() => {
                onChange(o.id);
                setOpen(false);
              }}
            />
          ))}
          {!filtered.length && (
            <Text style={ui.muted}>Seçilebilir kayıt yok.</Text>
          )}
          {filtered.length > limit && (
            <Btn
              label="Daha fazla"
              alt
              onPress={() => setLimit((n) => n + 30)}
            />
          )}
          <Btn label="Kapat" alt onPress={() => setOpen(false)} />
        </View>
      )}
    </View>
  );
}
export function Dialog({
  title,
  children,
  onClose,
  busy = false,
}: {
  title: string;
  children: React.ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <SafeAreaView style={ui.modal}>
        <Page>
          <View style={ui.between}>
            <Text style={[ui.heading, { flex: 1 }]}>{title}</Text>
            <Btn label="Kapat" disabled={busy} alt onPress={onClose} />
          </View>
          {children}
        </Page>
      </SafeAreaView>
    </Modal>
  );
}
export const money = (n: number) =>
  Number(n || 0).toLocaleString('tr-TR', {
    style: 'currency',
    currency: 'TRY',
  });
