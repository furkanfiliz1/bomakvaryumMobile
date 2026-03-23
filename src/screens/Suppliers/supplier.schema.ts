import yup from '../../validation';
import { fields } from '../../components/Form/schemas/_common';
import { SchemaField } from '../../components/Form/enums';
import { Fish } from '../../types/fish';

export const createSupplierSchema = (fishes: Fish[]) =>
  yup.object({
    name: fields.text
      .label('Tedarikçi Adı')
      .required('Tedarikçi adı zorunludur')
      .min(2, 'En az 2 karakter')
      .meta({
        label: 'Tedarikçi Adı',
        placeholder: 'Örn: Ahmet Tedarikçi',
        autoFocus: true,
        mb: 14,
      }),
    fishIds: yup
      .array()
      .of(yup.string().required())
      .default([])
      .label('Ürettiği Balık Türleri')
      .meta({
        field: SchemaField.InputMultiSelect,
        label: 'Ürettiği Balık Türleri',
        options: fishes,
        entries: ['id', 'name'],
        defaultTitle: 'Balık türü seçiniz...',
        mb: 14,
      }),
    phone: fields.text
      .label('Telefon')
      .optional()
      .meta({
        label: 'Telefon',
        placeholder: 'Örn: 05551234567',
        mb: 14,
      }),
    address: fields.textarea
      .label('Adres')
      .optional()
      .meta({
        label: 'Adres',
        placeholder: 'Adres (opsiyonel)',
        mb: 14,
      }),
    notes: fields.textarea
      .label('Notlar')
      .optional()
      .meta({
        label: 'Notlar',
        placeholder: 'Notlar (opsiyonel)',
        mb: 14,
      }),
  });

export type SupplierSchemaType = ReturnType<typeof createSupplierSchema>;
export type SupplierFormValues = yup.InferType<SupplierSchemaType>;
