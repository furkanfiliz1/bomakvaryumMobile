import yup from '../../validation';
import { fields } from '../../components/Form/schemas/_common';
import { SchemaField } from '../../components/Form/enums';
import { FishCategory } from '../../types/fish';

export const createFishSpeciesSchema = (categories: FishCategory[]) =>
  yup.object({
    name: fields.text
      .label('Balık Adı')
      .required('Balık adı zorunludur')
      .meta({
        label: 'Balık Adı',
        placeholder: 'Örn: Japon Balığı',
        autoFocus: true,
        mb: 14,
      }),
    categoryId: yup
      .string()
      .label('Kategori')
      .required('Kategori seçiniz')
      .meta({
        field: SchemaField.InputSelect,
        label: 'Kategori',
        options: categories,
        entries: ['id', 'name'],
        defaultTitle: 'Kategori seçiniz...',
        mb: 14,
      }),
  });

export type FishSpeciesSchemaType = ReturnType<typeof createFishSpeciesSchema>;
export type FishSpeciesFormValues = yup.InferType<FishSpeciesSchemaType>;

