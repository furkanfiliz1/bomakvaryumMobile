import { useState, type ReactNode } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from 'react-native';
import { FormSelect, fieldStyle } from './FormSelect';
import { OptionList, Panel, type Option } from './choice';
import { Button, Card, Page, color, money, styles } from './ui';

export { Card, Page, money };
export const ui = StyleSheet.create({
  page: styles.page,
  heading: styles.heading,
  label: styles.label,
  muted: styles.muted,
  text: { color: color.ink, fontSize: 14 },
  error: { color: color.error, fontSize: 13 },
  input: fieldStyle,
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});

export function Btn({
  label,
  onPress,
  alt,
  disabled,
}: {
  label: string;
  onPress: () => void;
  alt?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button onPress={onPress} outline={alt} disabled={disabled}>
      {label}
    </Button>
  );
}

export function Field({
  label,
  style,
  ...props
}: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        {...props}
        style={[fieldStyle, style]}
        placeholderTextColor={color.muted}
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
  options: Option[];
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <FormSelect
        label={label}
        value={options.find(item => item.id === value)?.name}
        onPress={() => setOpen(true)}
      />
      {open && (
        <Card>
          <OptionList
            options={options}
            value={value}
            onChange={id => {
              onChange(id);
              setOpen(false);
            }}
          />
          <Button outline onPress={() => setOpen(false)}>
            Seçimi kapat
          </Button>
        </Card>
      )}
    </>
  );
}

export function Dialog({
  title,
  headerAction,
  footer,
  children,
  onClose,
  busy,
}: {
  title: string;
  headerAction?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
  onClose: () => void;
  busy?: boolean;
}) {
  return (
    <Panel
      title={title}
      headerAction={headerAction}
      onClose={() => {
        if (!busy) onClose();
      }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 9 }}
        style={{ flexGrow: 0 }}
      >
        {children}
      </ScrollView>
      {footer}
    </Panel>
  );
}
