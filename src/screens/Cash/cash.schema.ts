import yup from '../../validation';
import { fields } from '../../components/Form/schemas/_common';
import { SchemaField } from '../../components/Form/enums';
import { CASH_TRANSACTION_TYPES } from '../../types/cash';

export const createCashTransactionSchema = (
  userOptions: Array<{ id: string; name: string }>,
) =>
  yup.object({
    userId: fields
      .select(userOptions, 'string', ['id', 'name'])
      .required('Kullanıcı seçimi zorunludur')
      .label('Kullanıcı')
      .meta({
        field: SchemaField.InputSelect,
        label: 'Kullanıcı',
        options: userOptions,
        entries: ['id', 'name'],
        defaultTitle: 'Kullanıcı seçiniz...',
        mb: 14,
      }),
    type: fields
      .select(CASH_TRANSACTION_TYPES, 'string', ['id', 'name'])
      .required('İşlem tipi zorunludur')
      .label('İşlem Türü')
      .meta({
        field: SchemaField.InputSelect,
        label: 'İşlem Türü',
        options: CASH_TRANSACTION_TYPES,
        entries: ['id', 'name'],
        defaultTitle: 'İşlem türü seçiniz...',
        mb: 14,
      }),
    amount: fields.currency
      .required('Tutar zorunludur')
      .label('Tutar (₺)')
      .meta({
        field: SchemaField.InputCurrency,
        label: 'Tutar (₺)',
        placeholder: '0,00',
        mb: 14,
      }),
    description: fields.textarea
      .required('Açıklama zorunludur')
      .label('Açıklama')
      .meta({
        label: 'Açıklama',
        placeholder: 'Açıklama giriniz...',
        mb: 14,
      }),
  });

export type CashTransactionSchemaType = ReturnType<typeof createCashTransactionSchema>;
export type CashTransactionFormValues = yup.InferType<CashTransactionSchemaType>;
