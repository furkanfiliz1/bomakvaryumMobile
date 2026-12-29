import { useState } from 'react';
import { Keyboard, ScrollView, Text, TextInput, View } from 'react-native';
import { Panel, OptionList } from '../components/choice';
import { FormSelect, fieldStyle } from '../components/FormSelect';
import { Button, color, Segments, styles } from '../components/ui';
import { usePilot } from './session';
import { pairChoices } from './demoSpawn';
import { calendarDay } from '../../../src/v2/utils/reportPeriod';
import { fryTankOptions } from '../../../src/v2/utils/partitions';

const sites = [
  { value: 'aquarium', label: 'Kendi akvaryumu' },
  { value: 'tile', label: 'Fayans' },
] as const;
const counts = [
  { value: 'exact', label: 'Net' },
  { value: 'estimated', label: 'Tahmini' },
] as const;
const titles = {
  pair: 'Çift seç',
  fish: 'Yavru türü',
  target: 'Hedef akvaryum',
};

export function SpawnForm({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => void;
}) {
  const { data, saveDemoSpawn } = usePilot();
  const [field, setField] = useState<keyof typeof titles | null>(null);
  const [pairId, setPairId] = useState('');
  const [fishId, setFishId] = useState('');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState(calendarDay(new Date()));
  const [quantity, setQuantity] = useState('');
  const [eggSite, setSite] = useState<'aquarium' | 'tile'>('aquarium');
  const [precision, setPrecision] = useState<'exact' | 'estimated'>('exact');
  const [error, setError] = useState('');
  if (!data) return null;
  const pairs = pairChoices(data);
  const pair = data.pairs.find((item) => item.id === pairId);
  const fish = pair
    ? [
        ...new Map([
          [pair.maleFishId, { id: pair.maleFishId, name: pair.maleFishName }],
          [
            pair.femaleFishId,
            { id: pair.femaleFishId, name: pair.femaleFishName },
          ],
        ]).values(),
      ]
    : [];
  const targets = fryTankOptions(
    data.tanks,
    data.stocks,
    data.pairs,
    data.batches,
  );
  const selected = { pair: pairId, fish: fishId, target };
  const options = { pair: pairs, fish, target: targets };
  function close() {
    Keyboard.dismiss();
    if (field) setField(null);
    else onClose();
  }
  function save() {
    try {
      saveDemoSpawn({
        pairId,
        fishTypeId: fishId,
        eggSite,
        target,
        date,
        quantity,
        estimated: precision === 'estimated',
      });
      Keyboard.dismiss();
      onSaved();
    } catch (issue) {
      setError(
        issue instanceof Error ? issue.message : 'Yumurta kaydı eklenemedi.',
      );
    }
  }
  return (
    <Panel title={field ? titles[field] : 'Çiftten yavru al'} onClose={close}>
      {field ? (
        <>
          <OptionList
            key={field}
            options={options[field]}
            value={selected[field]}
            searchable={field !== 'fish'}
            onChange={(id) => {
              if (field === 'pair') {
                setPairId(id);
                const next = data.pairs.find((item) => item.id === id);
                setFishId(
                  next?.maleFishId === next?.femaleFishId
                    ? next?.maleFishId || ''
                    : '',
                );
              } else if (field === 'fish') setFishId(id);
              else setTarget(id);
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
            <Text style={styles.muted}>Örnek kayıt bu oturumda kalır.</Text>
            <FormSelect
              label="Damızlık çift"
              value={pairs.find((item) => item.id === pairId)?.name}
              onPress={() => setField('pair')}
            />
            {pair && (
              <FormSelect
                label="Yavru türü"
                value={fish.find((item) => item.id === fishId)?.name}
                onPress={() => setField('fish')}
              />
            )}
            <Text style={styles.label}>Yumurta nerede?</Text>
            <Segments
              label="Yumurta nerede?"
              options={sites}
              value={eggSite}
              onChange={setSite}
            />
            {eggSite === 'tile' && (
              <FormSelect
                label="Hedef akvaryum"
                value={targets.find((item) => item.id === target)?.name}
                onPress={() => setField('target')}
              />
            )}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1.2, gap: 5 }}>
                <Text style={styles.label}>Yumurta tarihi</Text>
                <TextInput
                  accessibilityLabel="Yumurta tarihi"
                  placeholder="YYYY-AA-GG"
                  value={date}
                  onChangeText={setDate}
                  autoCorrect={false}
                  autoCapitalize="none"
                  style={fieldStyle}
                />
              </View>
              <View style={{ flex: 1, gap: 5 }}>
                <Text style={styles.label}>Adet</Text>
                <TextInput
                  accessibilityLabel="Yumurta adedi"
                  placeholder="Bilinmiyor"
                  value={quantity}
                  onChangeText={setQuantity}
                  inputMode="numeric"
                  style={fieldStyle}
                />
              </View>
            </View>
            {!!quantity.trim() && (
              <Segments
                label="Sayım türü"
                options={counts}
                value={precision}
                onChange={setPrecision}
              />
            )}
            {error && (
              <Text accessibilityRole="alert" style={{ color: color.error }}>
                {error}
              </Text>
            )}
          </ScrollView>
          <Button
            disabled={!pairId || !fishId || (eggSite === 'tile' && !target)}
            onPress={save}
          >
            Örnek yumurtayı kaydet
          </Button>
        </>
      )}
    </Panel>
  );
}
