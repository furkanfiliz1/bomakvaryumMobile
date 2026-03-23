import yup from '../../validation';
import { fields } from '../../components/Form/schemas/_common';

export const customerTypeOptions = [
  { id: 'arabacı', name: 'Arabacı' },
  { id: 'petshop', name: 'Petshop' },
  { id: 'bireysel', name: 'Bireysel' },
  { id: 'toptancı', name: 'Toptancı' },
  { id: 'alsatcı', name: 'Al Satçı' },
];

export const customerSchema = yup.object({
  name: fields.text
    .label('Müşteri Adı')
    .required('Müşteri adı zorunludur')
    .min(2, 'En az 2 karakter')
    .meta({
      label: 'Müşteri Adı',
      placeholder: 'Örn: Ahmet Yılmaz',
      autoFocus: true,
      mb: 14,
    }),
  type: fields
    .select(customerTypeOptions, 'string', ['id', 'name'])
    .label('Müşteri Tipi')
    .required('Müşteri tipi zorunludur')
    .meta({
      label: 'Müşteri Tipi',
      defaultTitle: 'Müşteri tipi seçiniz...',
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
  city: fields.text
    .label('Şehir')
    .optional()
    .meta({
      label: 'Şehir',
      placeholder: 'Örn: İstanbul',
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

export type CustomerFormValues = yup.InferType<typeof customerSchema>;
