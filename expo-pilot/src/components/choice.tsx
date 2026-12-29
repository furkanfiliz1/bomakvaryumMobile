import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Button, color, styles } from './ui';

type Option = { id: string; name: string };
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
      <Modal
        visible={open}
        transparent
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <View style={local.overlay}>
          <View style={local.dialog} accessibilityViewIsModal>
            <Text accessibilityRole="header" style={styles.heading}>
              {label}
            </Text>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0 }}
            >
              {options.map((option) => (
                <Pressable
                  key={option.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected: option.id === value }}
                  onPress={() => {
                    onChange(option.id);
                    setOpen(false);
                  }}
                  style={[
                    local.option,
                    option.id === value && { backgroundColor: color.pale },
                  ]}
                >
                  <Text style={styles.label}>{option.name}</Text>
                </Pressable>
              ))}
            </ScrollView>
            <Button outline onPress={() => setOpen(false)}>
              Kapat
            </Button>
          </View>
        </View>
      </Modal>
    </View>
  );
}
const local = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#102b3d88',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialog: {
    width: '100%',
    maxWidth: 440,
    maxHeight: '80%',
    backgroundColor: color.white,
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  option: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderBottomColor: color.edge,
    borderBottomWidth: 1,
  },
});
