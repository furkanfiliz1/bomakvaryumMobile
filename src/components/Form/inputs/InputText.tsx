import React from 'react';
import { View, Text, TextInput, StyleSheet } from 'react-native';
import { Controller } from 'react-hook-form';
import { IInput } from '../types';
import { colors } from '../../../theme/colors';

export default function InputText(props: IInput) {
  const {
    name,
    form,
    label,
    type = 'text',
    readonly = false,
    disabled = false,
    visible = true,
    maxLength,
    inputType = 'string',
    autoFocus = false,
    placeholder,
    mb = 0,
    trim,
  } = props;

  if (!visible) return null;

  return (
    <Controller
      name={name}
      control={form.control}
      render={({ field: { onChange, value, ref }, fieldState: { error } }) => (
        <View style={[styles.container, { marginBottom: mb }]}>
          {label ? <Text style={styles.label}>{label}</Text> : null}
          <TextInput
            ref={ref}
            style={[
              styles.input,
              error && styles.inputError,
              (readonly || disabled) && styles.inputDisabled,
            ]}
            value={value ?? ''}
            onChangeText={text => {
              let newValue = text;
              if (trim) newValue = newValue.trim();
              onChange(newValue);
            }}
            placeholder={placeholder}
            placeholderTextColor={colors.neutral[500]}
            editable={!readonly && !disabled}
            maxLength={maxLength}
            autoFocus={autoFocus}
            keyboardType={inputType === 'number' ? 'numeric' : 'default'}
            multiline={type === 'textarea'}
            numberOfLines={type === 'textarea' ? 4 : 1}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {error?.message ? (
            <Text style={styles.errorText}>{error.message}</Text>
          ) : null}
        </View>
      )}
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
  input: {
    borderWidth: 1,
    borderColor: colors.grey.A300,
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.dark[900],
    backgroundColor: colors.common.white,
  },
  inputError: {
    borderColor: colors.error[700],
  },
  inputDisabled: {
    backgroundColor: colors.neutral[200],
    opacity: 0.8,
  },
  errorText: {
    fontSize: 12,
    color: colors.error[700],
    marginTop: 4,
  },
});
