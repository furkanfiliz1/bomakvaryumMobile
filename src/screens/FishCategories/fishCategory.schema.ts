import yup from '../../validation';
import { fields } from '../../components/Form/schemas/_common';

export const fishCategorySchema = yup.object({
  name: fields.text
    .label('Kategori Adı')
    .required('Kategori adı zorunludur')
    .meta({
      label: 'Kategori Adı',
      placeholder: 'Örn: Tropik Balıklar',
      autoFocus: true,
      mb: 14,
    }),
  description: fields.textarea
    .label('Açıklama')
    .optional()
    .meta({
      label: 'Açıklama',
      placeholder: 'Kısa açıklama (opsiyonel)',
      mb: 14,
    }),
});

export type FishCategoryFormValues = yup.InferType<typeof fishCategorySchema>;
