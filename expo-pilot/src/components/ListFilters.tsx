import { useState } from 'react';
import { ScrollView } from 'react-native';
import { FormSelect } from './FormSelect';
import { OptionList, Panel, type Option } from './choice';
import { Button } from './ui';

export type FilterField = { key: string; label: string; options: Option[] };
export const allOption = { id: '', name: 'Tümü' };

export function ListFilters({
  fields,
  values,
  onApply,
  onClose,
}: {
  fields: FilterField[];
  values: Record<string, string>;
  onApply: (values: Record<string, string>) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState(values);
  const [field, setField] = useState<FilterField>();
  if (field)
    return (
      <Panel title={field.label} onClose={() => setField(undefined)}>
        <OptionList
          key={field.key}
          options={[allOption, ...field.options]}
          value={draft[field.key] || ''}
          onChange={(id) => {
            setDraft({ ...draft, [field.key]: id });
            setField(undefined);
          }}
        />
        <Button outline onPress={() => setField(undefined)}>
          Filtrelere dön
        </Button>
      </Panel>
    );
  return (
    <Panel title="Filtreler" onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
        {fields.map((item) => (
          <FormSelect
            key={item.key}
            label={item.label}
            value={
              item.options.find((option) => option.id === draft[item.key])
                ?.name || 'Tümü'
            }
            onPress={() => setField(item)}
          />
        ))}
      </ScrollView>
      <Button onPress={() => onApply(draft)}>Filtreleri uygula</Button>
      <Button outline onPress={() => setDraft({})}>
        Temizle
      </Button>
    </Panel>
  );
}
