import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  StyleSheet,
} from 'react-native';
import { Controller } from 'react-hook-form';
import { IInputSelect } from '../types';
import { colors } from '../../../theme/colors';

export default function InputSelect(props: IInputSelect) {
  const {
    name,
    form,
    label,
    options = [],
    entries = ['id', 'name'],
    defaultTitle = 'Seçiniz...',
    readonly = false,
    disabled = false,
    visible = true,
    mb = 0,
  } = props;

  const [pickerVisible, setPickerVisible] = useState(false);
  const [search, setSearch] = useState('');

  if (!visible) return null;

  const [valueKey, labelKey] = entries;

  const getLabel = (option: Record<string, unknown>): string => {
    if (typeof labelKey === 'function') {
      return String(labelKey(option));
    }
    return String(option[labelKey] ?? '');
  };

  const getValue = (option: Record<string, unknown>): unknown => {
    return option[valueKey];
  };

  return (
    <Controller
      name={name}
      control={form.control}
      render={({ field: { onChange, value }, fieldState: { error } }) => {
        const selectedOption = options.find((o) => getValue(o) === value);
        const displayLabel = selectedOption
          ? getLabel(selectedOption)
          : defaultTitle;
        const isPlaceholder = !selectedOption;

        return (
          <View style={[styles.container, { marginBottom: mb }]}>
            {label ? <Text style={styles.label}>{label}</Text> : null}

            <TouchableOpacity
              style={[
                styles.selectButton,
                error && styles.selectButtonError,
                (readonly || disabled) && styles.selectButtonDisabled,
              ]}
              onPress={() => {
                if (!readonly && !disabled) {
                  setSearch('');
                  setPickerVisible((v) => !v);
                }
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.selectButtonText,
                  isPlaceholder && styles.placeholderText,
                ]}
              >
                {displayLabel}
              </Text>
              <Text style={styles.chevron}>▾</Text>
            </TouchableOpacity>

            {error?.message ? (
              <Text style={styles.errorText}>{error.message}</Text>
            ) : null}

            {pickerVisible && !readonly && !disabled && (
              <View style={styles.pickerSheet}>
                <TextInput
                  style={styles.search}
                  placeholder="Ara..."
                  value={search}
                  onChangeText={setSearch}
                />
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 190 }}
                >
                  {options
                    .filter((o) =>
                      getLabel(o)
                        .toLocaleLowerCase('tr')
                        .includes(search.toLocaleLowerCase('tr')),
                    )
                    .map((option, index) => {
                      const optValue = getValue(option);
                      const isSelected = optValue === value;
                      return (
                        <TouchableOpacity
                          key={String(optValue ?? index)}
                          style={[
                            styles.pickerOption,
                            isSelected && styles.pickerOptionActive,
                          ]}
                          onPress={() => {
                            onChange(optValue);
                            setPickerVisible(false);
                          }}
                        >
                          <Text
                            style={[
                              styles.pickerOptionText,
                              isSelected && styles.pickerOptionTextActive,
                            ]}
                          >
                            {getLabel(option)}
                          </Text>
                          {isSelected && (
                            <Text style={styles.pickerCheck}>✓</Text>
                          )}
                        </TouchableOpacity>
                      );
                    })}
                </ScrollView>
                <TouchableOpacity onPress={() => setPickerVisible(false)}>
                  <Text style={styles.pickerCheck}>Kapat</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: colors.dark[800],
    marginBottom: 6,
  },
  selectButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.grey.A300,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: colors.common.white,
  },
  selectButtonError: {
    borderColor: colors.error[700],
  },
  selectButtonDisabled: {
    backgroundColor: colors.neutral[200],
    opacity: 0.8,
  },
  selectButtonText: {
    fontSize: 15,
    color: colors.dark[900],
    flex: 1,
  },
  placeholderText: {
    color: colors.neutral[500],
  },
  chevron: {
    fontSize: 14,
    color: colors.neutral[500],
    marginLeft: 8,
  },
  errorText: {
    fontSize: 12,
    color: colors.error[700],
    marginTop: 4,
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
  },
  pickerHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.grey[300],
    alignSelf: 'center',
    marginBottom: 12,
  },
  pickerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.dark[900],
    textAlign: 'center',
    marginBottom: 16,
  },
  pickerSheet: {
    backgroundColor: colors.common.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.grey.A300,
    padding: 8,
    marginTop: 4,
  },
  search: {
    borderWidth: 1,
    borderColor: colors.grey.A300,
    borderRadius: 8,
    padding: 8,
    color: colors.dark[900],
  },
  pickerOption: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[200],
  },
  pickerOptionActive: {
    backgroundColor: colors.primary[200],
    paddingHorizontal: 8,
  },
  pickerOptionText: {
    fontSize: 15,
    color: colors.dark[900],
  },
  pickerOptionTextActive: {
    fontWeight: '600',
    color: colors.primary.main,
  },
  pickerCheck: {
    fontSize: 16,
    color: colors.primary.main,
    fontWeight: '700',
  },
});
