import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { OptionList, Panel } from '../components/choice';
import { Button, color, styles } from '../components/ui';
import { demoFish, emptyLocations } from './demoPairs';
import { usePilot } from './session';

type Field = 'tank' | 'male' | 'female';
const labels = {
  tank: 'Tank / bölüm',
  male: 'Erkek türü',
  female: 'Dişi türü',
};
export function PairForm({
  tank,
  section,
  onClose,
  onSaved,
}: {
  tank: string;
  section: string;
  onClose: () => void;
  onSaved: (tank: string, section: string) => void;
}) {
  const { data, saveDemoPair } = usePilot();
  const locations = data ? emptyLocations(data) : [];
  const initial = locations.find(
    (item) => item.tankId === tank && item.slot === section,
  );
  const [locationId, setLocation] = useState(initial?.id || '');
  const [code, setCode] = useState(initial?.code || '');
  const [codeEdited, setCodeEdited] = useState(false);
  const [male, setMale] = useState('');
  const [female, setFemale] = useState('');
  const [field, setField] = useState<Field | null>(null);
  const [error, setError] = useState('');
  const location = locations.find((item) => item.id === locationId);
  const selected = { tank: locationId, male, female };
  const names = {
    tank: location?.code,
    male: demoFish.find((item) => item.id === male)?.name,
    female: demoFish.find((item) => item.id === female)?.name,
  };
  const options =
    field === 'tank'
      ? locations.map((item) => ({
          id: item.id!,
          name: item.code,
          detail: item.roomName,
        }))
      : demoFish;
  const close = () => {
    Keyboard.dismiss();
    if (field) setField(null);
    else onClose();
  };
  const save = () => {
    try {
      if (!location?.slot) throw Error('Boş bir tank veya bölüm seç.');
      saveDemoPair({ locationId, code, male, female });
      Keyboard.dismiss();
      onSaved(location.tankId, location.slot);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Çift kaydedilemedi.');
    }
  };
  return (
    <Panel title={field ? labels[field] : 'Damızlık çift ekle'} onClose={close}>
      {field ? (
        <>
          <OptionList
            key={field}
            options={options}
            value={selected[field]}
            searchable
            onChange={(id) => {
              if (field === 'tank') {
                setLocation(id);
                if (!codeEdited)
                  setCode(locations.find((item) => item.id === id)?.code || '');
              } else if (field === 'male') setMale(id);
              else setFemale(id);
              setError('');
              Keyboard.dismiss();
              setField(null);
            }}
          />
          <Button outline onPress={close}>
            Forma dön
          </Button>
        </>
      ) : (
        <>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={{ flexGrow: 0 }}
            contentContainerStyle={{ gap: 8 }}
          >
            <Text style={styles.muted}>
              Örnek kayıt, yalnızca bu oturumda görünür.
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tank / bölüm"
              onPress={() => setField('tank')}
              style={local.row}
            >
              <Text style={styles.label}>Tank / bölüm</Text>
              <Text style={local.value}>{names.tank || 'Seç'}</Text>
              <Feather name="chevron-right" size={17} color={color.teal} />
            </Pressable>
            <Text style={styles.label}>Çift kodu</Text>
            <TextInput
              accessibilityLabel="Çift kodu"
              autoCapitalize="characters"
              autoCorrect={false}
              value={code}
              onChangeText={(next) => {
                setCodeEdited(true);
                setCode(next);
                setError('');
              }}
              style={local.input}
            />
            {(['male', 'female'] as const).map((key) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={labels[key]}
                onPress={() => setField(key)}
                style={local.row}
              >
                <Text style={styles.label}>{labels[key]}</Text>
                <Text style={local.value}>{names[key] || 'Seç'}</Text>
                <Feather name="chevron-right" size={17} color={color.teal} />
              </Pressable>
            ))}
            {male && !female && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setFemale(male)}
                style={local.copy}
              >
                <Text style={local.link}>Dişi de aynı tür</Text>
              </Pressable>
            )}
            {error && (
              <Text accessibilityRole="alert" style={{ color: color.error }}>
                {error}
              </Text>
            )}
          </ScrollView>
          <Button
            onPress={save}
            disabled={!location || !code.trim() || !male || !female}
          >
            Örnek çifti kaydet
          </Button>
        </>
      )}
    </Panel>
  );
}

const local = StyleSheet.create({
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: color.edge,
  },
  value: {
    flex: 1,
    textAlign: 'right',
    color: color.teal,
    fontWeight: '600',
    fontSize: 14,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: color.edge,
    borderRadius: 8,
    color: color.ink,
    fontSize: 16,
  },
  copy: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-end' },
  link: { color: color.teal, fontSize: 14, fontWeight: '600' },
});
