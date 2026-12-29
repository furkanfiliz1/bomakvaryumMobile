import Feather from '@expo/vector-icons/Feather';
import { useState, type ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, color, styles } from './ui';

export type Option = { id: string; name: string; detail?: string };

export function Panel({
  title,
  subtitle,
  headerAction,
  compact,
  children,
  onClose,
}: {
  title: string;
  subtitle?: string;
  headerAction?: ReactNode;
  compact?: boolean;
  children: ReactNode;
  onClose: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={[local.overlay, compact && local.compactOverlay]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {compact && (
          <Pressable
            accessible={false}
            tabIndex={-1}
            style={StyleSheet.absoluteFill}
            onPress={onClose}
          />
        )}
        <View
          style={[
            local.dialog,
            compact && {
              maxHeight: '60%',
              paddingBottom: Math.max(12, bottom),
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={local.header}>
            <View style={{ flex: 1 }}>
              <Text accessibilityRole="header" style={styles.heading}>
                {title}
              </Text>
              {subtitle && <Text style={styles.muted}>{subtitle}</Text>}
            </View>
            {headerAction}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={onClose}
              style={local.close}
            >
              <Feather name="x" size={20} color={color.muted} />
            </Pressable>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function OptionList({
  options,
  value,
  onChange,
  searchable = options.length > 6,
}: {
  options: Option[];
  value?: string;
  onChange: (id: string) => void;
  searchable?: boolean;
}) {
  const [search, setSearch] = useState('');
  const normalized = search.trim().toLocaleLowerCase('tr');
  const visible = options.filter(({ name, detail }) =>
    (name + ' ' + (detail || '')).toLocaleLowerCase('tr').includes(normalized),
  );
  return (
    <>
      {searchable && (
        <TextInput
          accessibilityLabel="Seçenek ara"
          placeholder="Ara…"
          value={search}
          onChangeText={setSearch}
          autoCorrect={false}
          autoCapitalize="none"
          placeholderTextColor={color.muted}
          style={local.input}
        />
      )}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        style={local.list}
      >
        {visible.map((option) => (
          <Pressable
            key={option.id}
            accessibilityRole="button"
            accessibilityLabel={option.name}
            accessibilityHint={option.detail}
            accessibilityState={{ selected: option.id === value }}
            onPress={() => onChange(option.id)}
            style={[
              local.option,
              option.id === value && { backgroundColor: color.pale },
            ]}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>{option.name}</Text>
              {option.detail && (
                <Text style={styles.muted}>{option.detail}</Text>
              )}
            </View>
            {option.id === value && (
              <Feather name="check" size={17} color={color.teal} />
            )}
          </Pressable>
        ))}
        {!visible.length && (
          <Text style={styles.muted}>Eşleşen seçenek yok.</Text>
        )}
      </ScrollView>
    </>
  );
}

export function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Option[];
  value?: string;
  onChange: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ flex: 1 }}>
      <Button
        outline
        icon="chevron-down"
        label={label}
        disabled={!options.length}
        onPress={() => setOpen(true)}
      >
        {options.find((option) => option.id === value)?.name || label}
      </Button>
      {open && (
        <Panel title={label} onClose={() => setOpen(false)}>
          <OptionList
            options={options}
            value={value}
            onChange={(id) => {
              onChange(id);
              setOpen(false);
            }}
          />
        </Panel>
      )}
    </View>
  );
}

const local = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#17171770',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  compactOverlay: { backgroundColor: '#17171740' },
  dialog: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    backgroundColor: color.white,
    padding: 16,
    paddingBottom: 30,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    gap: 12,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: color.edge,
    borderRadius: 8,
    color: color.ink,
    fontSize: 16,
  },
  list: { flexGrow: 0, maxHeight: 320 },
  option: {
    minHeight: 46,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomColor: color.edge,
    borderBottomWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
});
