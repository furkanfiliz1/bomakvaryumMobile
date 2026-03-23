import React from 'react';
import { UseFormReturn } from 'react-hook-form';
import InputText from './inputs/InputText';
import InputPassword from './inputs/InputPassword';
import InputSelect from './inputs/InputSelect';
import { SchemaField } from './enums';
import { SchemaMeta } from './types';

interface IDataFormInput {
  name?: string;
  meta: SchemaMeta;
  mb?: number;
  form: UseFormReturn;
  size?: 'small' | 'medium';
}

export default function DataFormInput({
  name,
  meta,
  form,
  mb = 0,
}: IDataFormInput) {
  const inputName = name || meta.name;

  switch (meta.field) {
    case SchemaField.InputText:
      return (
        <InputText
          {...meta}
          key={inputName}
          name={inputName}
          form={form}
          mb={mb}
        />
      );
    case SchemaField.InputPassword:
      return (
        <InputPassword
          {...meta}
          key={inputName}
          name={inputName}
          form={form}
          mb={mb}
        />
      );
    case SchemaField.InputHidden:
      return null;
    case SchemaField.CustomComponent:
      return meta?.element?.() || null;

    case SchemaField.InputSelect:
      return (
        <InputSelect
          {...meta}
          key={inputName}
          name={inputName}
          form={form}
          mb={mb}
        />
      );
    // Diğer input tipleri ileride eklenecek
    case SchemaField.InputCurrency:
    case SchemaField.InputCheckbox:
    case SchemaField.InputRadio:
    case SchemaField.InputSwitch:
    case SchemaField.InputMultiSelect:
    case SchemaField.InputAutoComplete:
    case SchemaField.InputAsyncAutoComplete:
    case SchemaField.InputDate:
    case SchemaField.InputPhoneNumber:
    case SchemaField.InputIBAN:
    case SchemaField.InputNumericMask:
      // Placeholder — bu input tipleri henüz implement edilmedi
      return (
        <InputText
          {...meta}
          key={inputName}
          name={inputName}
          form={form}
          mb={mb}
        />
      );
    default:
      return null;
  }
}
