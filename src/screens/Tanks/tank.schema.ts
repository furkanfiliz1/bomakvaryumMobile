import yup from '../../validation';
import { fields } from '../../components/Form/schemas/_common';

export const tankSchema = yup.object({
  name: fields.text
    .label('Tank Adı')
    .required('Tank adı zorunludur')
    .min(2, 'En az 2 karakter')
    .meta({
      label: 'Tank Adı',
      placeholder: 'Örn: Tank A1',
      autoFocus: true,
      mb: 14,
    }),
  code: fields.text
    .label('Tank Kodu')
    .required('Tank kodu zorunludur')
    .meta({
      label: 'Tank Kodu',
      placeholder: 'Örn: T-001',
      mb: 14,
    }),
});

export type TankFormValues = yup.InferType<typeof tankSchema>;
