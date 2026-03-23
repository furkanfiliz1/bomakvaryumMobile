import React, { PropsWithChildren } from 'react';
import { View, StyleSheet } from 'react-native';
import { FieldValues, UseFormReturn } from 'react-hook-form';
import yup from '../../validation';
import DataFormInput from './DataFormInput';
import { formitMeta } from './formit';

export * from './schemas/_common';

interface DataFormProps<T extends FieldValues> {
  form: UseFormReturn<T>;
  schema: yup.ObjectSchema<T>;
}

export const Form = <T extends FieldValues>(
  props: PropsWithChildren<DataFormProps<T>>,
) => {
  const { form, schema, children } = props;
  const schemaMetas = Object.keys(schema?.fields).map(name =>
    formitMeta(schema as yup.ObjectSchema<yup.AnyObject>, name),
  );

  return (
    <View style={styles.container}>
      {schemaMetas.map(meta => {
        return meta.visible !== false ? (
          <View key={meta.name} style={styles.inputWrapper}>
            <DataFormInput
              meta={meta}
              form={form as UseFormReturn}
              name={meta.name}
              mb={meta.mb ?? 0}
              size={meta.size}
            />
          </View>
        ) : null;
      })}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  inputWrapper: {
    marginBottom: 4,
  },
});
