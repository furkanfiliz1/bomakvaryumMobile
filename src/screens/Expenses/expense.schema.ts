import yup from '../../validation';
import { fields } from '../../components/Form/schemas/_common';
import { SchemaField } from '../../components/Form/enums';
import { EXPENSE_CATEGORIES, PAYMENT_TYPES } from '../../types/expense';

export const createExpenseSchema = (
  userOptions: Array<{ id: string; name: string }>,
) =>
  yup.object({
    date: fields.date
      .required('Tarih zorunludur')
      .label('Tarih')
      .meta({
        field: SchemaField.InputDate,
        label: 'Tarih',
        autoFocus: false,
        mb: 14,
      }),
    category: fields
      .select(EXPENSE_CATEGORIES, 'string', ['id', 'name'])
      .required('Kategori zorunludur')
      .label('Kategori')
      .meta({
        field: SchemaField.InputSelect,
        label: 'Kategori',
        options: EXPENSE_CATEGORIES,
        entries: ['id', 'name'],
        defaultTitle: 'Kategori seçiniz...',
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
    paymentType: fields
      .select(PAYMENT_TYPES, 'string', ['id', 'name'])
      .label('Ödeme Tipi')
      .meta({
        field: SchemaField.InputSelect,
        label: 'Ödeme Tipi',
        options: PAYMENT_TYPES,
        entries: ['id', 'name'],
        defaultTitle: 'Ödeme tipi seçiniz...',
        mb: 14,
      }),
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
    description: fields.textarea
      .label('Açıklama')
      .optional()
      .meta({
        label: 'Açıklama',
        placeholder: 'Açıklama (opsiyonel)',
        mb: 14,
      }),
  });

export type ExpenseSchemaType = ReturnType<typeof createExpenseSchema>;
export type ExpenseFormValues = yup.InferType<ExpenseSchemaType>;
