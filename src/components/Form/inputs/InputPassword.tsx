import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Controller } from 'react-hook-form';
import { IInput } from '../types';
import { colors } from '../../../theme/colors';

export default function InputPassword(props: IInput) {
  const {
    name,
    form,
    label,
    readonly = false,
    disabled = false,
    visible = true,
    mb = 0,
    autoFocus = false,
  } = props;

  const [showPassword, setShowPassword] = useState(false);

  if (!visible) return null;

  return (
    <Controller
      name={name}
      control={form.control}
      render={({ field: { onChange, value, ref }, fieldState: { error } }) => (
        <View style={[styles.container, { marginBottom: mb }]}>
          {label ? <Text style={styles.label}>{label}</Text> : null}
          <View
            style={[styles.inputWrapper, error && styles.inputWrapperError]}
          >
            <TextInput
              ref={ref}
              style={styles.input}
              value={value ?? ''}
              onChangeText={onChange}
              secureTextEntry={!showPassword}
              editable={!readonly && !disabled}
              autoFocus={autoFocus}
              autoCapitalize="none"
              autoCorrect={false}
              placeholderTextColor={colors.neutral[500]}
            />
            <TouchableOpacity
              style={styles.eyeButton}
              onPress={() => setShowPassword(!showPassword)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Text style={styles.eyeIcon}>{showPassword ? '👁️' : '👁️‍🗨️'}</Text>
            </TouchableOpacity>
          </View>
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
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.grey.A300,
    borderRadius: 8,
    backgroundColor: colors.common.white,
  },
  inputWrapperError: {
    borderColor: colors.error[700],
  },
  input: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.dark[900],
  },
  eyeButton: {
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeIcon: {
    fontSize: 18,
  },
  errorText: {
    fontSize: 12,
    color: colors.error[700],
    marginTop: 4,
  },
});
