import { pairOccupancy } from '../../../src/v2/utils/layoutOccupancy';
import { fryOccupancy } from '../../../src/v2/utils/tankRisk';
import { useRef, useState } from 'react';
import { Keyboard, ScrollView, Text, TextInput, View } from 'react-native';
import { Panel, OptionList } from '../components/choice';
import { FormSelect, fieldStyle } from '../components/FormSelect';
import { Button, color, Segments, styles } from '../components/ui';
import { usePilot } from './session';
import { pairChoices } from './spawnOptions';
import { calendarDay } from '../../../src/v2/utils/reportPeriod';
import { VisualTargetPicker } from '../../../src/v2/mobile/VisualTarget';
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
  initialPairId,
}: {
  onClose: () => void;
  onSaved: () => void;
  initialPairId?: string;
}) {
  const { data, newSpawnId, saveSpawn } = usePilot();
  const operation = useRef<string | undefined>(undefined);
  const [field, setField] = useState<keyof typeof titles | null>(null);
  const [pairId, setPairId] = useState(initialPairId || '');
  const [fishId, setFishId] = useState(() => {
    const initial = data?.pairs.find(pair => pair.id === initialPairId);
    return initial && initial.maleFishId === initial.femaleFishId
      ? initial.maleFishId
      : '';
  });
  const [target, setTarget] = useState('');
  const [date, setDate] = useState(calendarDay(new Date()));
  const [quantity, setQuantity] = useState('');
  const [eggSite, setSite] = useState<'aquarium' | 'tile'>('tile');
  const [precision, setPrecision] = useState<'exact' | 'estimated'>('exact');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  if (!data) return null;
  const pairs = pairChoices(data);
  const pair = data.pairs.find(item => item.id === pairId);
  const pairFish = pair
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
  const fish = data.fishes?.length ? data.fishes : pairFish;
  const targets = fryTankOptions(
    data.tanks,
    data.stocks,
    data.pairs,
    data.batches,
  );
  const selected = { pair: pairId, fish: fishId, target };
  const options = { pair: pairs, fish, target: targets };
  function close() {
    if (saving.current) return;
    Keyboard.dismiss();
    if (field) setField(null);
    else onClose();
  }
  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    try {
      operation.current ??= newSpawnId();
      await saveSpawn(operation.current, {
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
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const content = (
    <>
      {field ? (
        <>
          <OptionList
            key={field}
            options={options[field]}
            value={selected[field]}
            searchable={field !== 'fish'}
            onChange={id => {
              if (field === 'pair') {
                setPairId(id);
                const next = data.pairs.find(item => item.id === id);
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
            <Text style={styles.muted}>Kayıt test envanterine eklenir.</Text>
            {initialPairId && pair ? (
              <Text style={styles.label}>
                {pair.maleFishName} / {pair.femaleFishName}
              </Text>
            ) : (
              <FormSelect
                label="Damızlık çift"
                value={pairs.find(item => item.id === pairId)?.name}
                onPress={() => setField('pair')}
              />
            )}
            {pair && (
              <FormSelect
                label="Yavru türü"
                value={fish.find(item => item.id === fishId)?.name}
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
              <>
                {initialPairId && (
                  <VisualTargetPicker
                    plan={data.published?.plan}
                    tanks={data.tanks}
                    options={targets}
                    value={target}
                    onChange={setTarget}
                    source={
                      pair?.tankId
                        ? pair.tankId + '|' + (pair.sectionId || 'main')
                        : undefined
                    }
                    occupancy={[
                      ...data.stocks,
                      ...pairOccupancy(data.pairs),
                      ...fryOccupancy(data.batches),
                    ]}
                    stepByStep
                  />
                )}
                <FormSelect
                  label="Hedef akvaryum"
                  value={targets.find(item => item.id === target)?.name}
                  onPress={() => setField('target')}
                />
              </>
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
            disabled={
              busy || !pairId || !fishId || (eggSite === 'tile' && !target)
            }
            onPress={save}
          >
            {busy ? 'Kaydediliyor…' : 'Yumurtayı kaydet'}
          </Button>
        </>
      )}
    </>
  );
  return (
    <Panel title={field ? titles[field] : 'Çiftten yavru al'} onClose={close}>
      {content}
    </Panel>
  );
}
