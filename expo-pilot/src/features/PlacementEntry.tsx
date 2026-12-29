import { useRef, useState } from 'react';
import { View, Text } from 'react-native';
import type { Fish } from '../../../src/v2/types/fish';
import type { Tank } from '../../../src/v2/types/tank';
import type { Partition } from '../../../src/v2/types/layout';
import {
  receiveMany,
  type EntryGroup,
} from '../../../src/v2/services/stockMovementService';
import type { PairInput } from '../../../src/v2/services/breedingService';
import { operationId } from '../../../src/v2/mobile/data';
import { errorMessage, parseNumber } from '../../../src/v2/mobile/model';
import { validDay } from '../../../src/v2/utils/breeding';
import {
  gradeLabel,
  grades,
  locationName,
  sectionName,
} from '../../../src/v2/utils/partitions';
import { calendarDay } from '../../../src/v2/utils/reportPeriod';
import { Choice, Dialog, Field } from '../components/BusinessFormUI';
import { Button, Notice, Segments, styles } from '../components/ui';

const modes = [
  { value: 'stock', label: 'Stok' },
  { value: 'pair', label: 'Çift' },
  { value: 'colony', label: 'Koloni' },
] as const;
type EntryMode = (typeof modes)[number]['value'];
const counts = [
  { id: 'estimated', name: 'Tahmini' },
  { id: 'exact', name: 'Net' },
  { id: 'unknown', name: 'Sayılmadı' },
];
const sizes = grades.map((grade) => ({ id: grade, name: gradeLabel(grade) }));

export function PlacementEntry({
  tank,
  part,
  fishes,
  hasPair,
  onClose,
  onActions,
  onSaved,
  onNext,
}: {
  tank: Tank & { id: string };
  part: Partition;
  fishes: (Fish & { id: string })[];
  hasPair: boolean;
  onClose: () => void;
  onActions: () => void;
  onSaved: () => void;
  onNext?: () => void;
}) {
  const [mode, setMode] = useState<EntryMode>('stock');
  const [category, setCategory] = useState('');
  const [fishId, setFish] = useState('');
  const [femaleId, setFemale] = useState('');
  const [grade, setGrade] = useState('Satış');
  const [purpose, setPurpose] = useState('sale');
  const [count, setCount] = useState('estimated');
  const [quantity, setQuantity] = useState('');
  const [origin, setOrigin] = useState('own');
  const [cost, setCost] = useState('');
  const [priceOverride, setPrice] = useState<string | undefined>();
  const [code, setCode] = useState('');
  const [trial, setTrial] = useState('production');
  const [trialDay, setTrialDay] = useState(() => calendarDay(new Date()));
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(false);
  const [error, setError] = useState('');
  const [queued, setQueued] = useState<
    { label: string; group?: EntryGroup; pair?: PairInput }[]
  >([]);
  const op = useRef('');
  const saving = useRef(false);

  const categoryOptions = [
    ...new Map(
      fishes.map((fish) => [
        fish.categoryId || 'uncategorized',
        fish.categoryName || 'Kategorisiz',
      ]),
    ).entries(),
  ].map(([id, name]) => ({ id, name }));
  const fishOptions = fishes.filter(
    (fish) => !category || (fish.categoryId || 'uncategorized') === category,
  );
  const fish = fishes.find((item) => item.id === fishId);
  const defaultCode = [tank.code || tank.name, sectionName(tank, part.id)]
    .filter(Boolean)
    .join('-');
  const selling = mode === 'stock' && purpose === 'sale';
  const price = priceOverride ?? String(fish?.gradePrices?.[grade] ?? 0);

  function selectMode(next: EntryMode) {
    if (next === mode) return;
    setMode(next);
    setGrade(next === 'stock' ? 'Satış' : 'Damızlık');
    setCount(next === 'stock' ? 'estimated' : 'exact');
    setPrice(undefined);
    setError('');
  }

  function currentGroup(): {
    label: string;
    group?: EntryGroup;
    pair?: PairInput;
  } {
    if (!fish)
      throw Error(
        mode === 'pair' ? 'Erkek balık türünü seçin.' : 'Balık türünü seçin.',
      );
    const target = { tankId: tank.id, sectionId: part.id };
    if (mode === 'pair') {
      if (hasPair || queued.some((r) => r.pair))
        throw Error(
          'Bu bölümde zaten aktif veya eklenmek üzere seçilmiş çift var.',
        );
      if (trial === 'trial' && !validDay(trialDay))
        throw Error('Geçerli deneme başlangıç tarihi girin.');
      return {
        label: fish.name + ' · Çift',
        pair: {
          ...target,
          pairCode: code.trim() || defaultCode,
          maleFishId: fish.id,
          femaleFishId: femaleId || fish.id,
          isActive: true,
          notes: 'Açılış / yerleşim girişi',
          ...(trial === 'trial' ? { trialStartedOn: trialDay } : {}),
        },
      };
    }
    const n = count === 'unknown' ? 0 : parseNumber(quantity, true);
    if (count !== 'unknown' && n < 1) throw Error('Adet en az 1 olmalı.');
    return {
      label:
        fish.name +
        ' · ' +
        gradeLabel(grade) +
        ' · ' +
        (count === 'unknown'
          ? 'Sayılmadı'
          : (count === 'estimated' ? '≈ ' : '') + n),
      group: {
        input: {
          ...target,
          fishTypeId: fish.id,
          categoryName: fish.categoryName || '',
          purpose: selling ? 'sale' : 'breeding',
          colony: mode === 'colony',
          grade,
          quantity: n,
          estimated: count === 'estimated',
          unknown: count === 'unknown',
          origin: origin === 'purchase' ? 'purchase' : 'own',
          unitCost: origin === 'purchase' ? parseNumber(cost) : 0,
          estimatedPrice: selling ? parseNumber(price) : 0,
        },
      },
    };
  }
  function addGroup() {
    try {
      if (queued.length >= 19) throw Error('En fazla 20 grup eklenebilir.');
      setQueued([...queued, currentGroup()]);
      setFish('');
      setFemale('');
      setMode('stock');
      setGrade('Satış');
      setCount('estimated');
      setQuantity('');
      setPurpose('sale');
      setOrigin('own');
      setCost('');
      setPrice(undefined);
      setCode('');
      setDetails(false);
      setError('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  async function save(next = false) {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      // A completely empty last group is not an additional record.
      const rows =
        !fishId && queued.length && !quantity.trim()
          ? queued
          : [...queued, currentGroup()];
      const pairs = rows.flatMap((r) => (r.pair ? [r.pair] : []));
      if (pairs.length > 1) throw Error('Bir bölüme tek çift eklenebilir.');
      const groups = rows.flatMap((r) => (r.group ? [r.group] : []));
      op.current ||= operationId();
      await receiveMany(groups, op.current, pairs[0]);
      if (next && onNext) onNext();
      else onSaved();
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  return (
    <Dialog
      title={locationName(tank, part.id) + ' · Akvaryuma ekle'}
      onClose={onClose}
      busy={busy}
      headerAction={
        <Button
          label="Akvaryum işlemleri"
          outline
          onPress={onActions}
          disabled={busy}
        >
          İşlemler
        </Button>
      }
    >
      <Text style={styles.muted}>
        Hedef akvaryum: {locationName(tank, part.id)}
      </Text>
      {queued.map((r, i) => (
        <View
          key={i}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}
        >
          <Text style={[styles.label, { flex: 1 }]}>
            {i + 1}. {r.label}
          </Text>
          <Button
            outline
            disabled={busy}
            onPress={() => setQueued(queued.filter((_, j) => j !== i))}
          >
            Kaldır
          </Button>
        </View>
      ))}
      <Text style={styles.label}>
        {queued.length + 1}. balık grubu · Giriş şekli
      </Text>
      <Segments
        label="Giriş şekli"
        options={modes}
        value={mode}
        onChange={selectMode}
      />
      {mode === 'pair' && hasPair ? (
        <Notice warning>Bu bölümde zaten aktif çift var.</Notice>
      ) : (
        <>
          {categoryOptions.length > 1 && (
            <Choice
              label="Balık kategorisi"
              value={category}
              options={[
                { id: '', name: 'Tüm kategoriler' },
                ...categoryOptions,
              ]}
              onChange={(next) => {
                if (next === category) return;
                setCategory(next);
                setFish('');
                setFemale('');
                setPrice(undefined);
              }}
            />
          )}
          <Choice
            label={mode === 'pair' ? 'Erkek türü' : 'Balık türü'}
            value={fishId}
            options={fishOptions}
            onChange={(next) => {
              setFish(next);
              setFemale('');
              setPrice(undefined);
            }}
          />
          {mode === 'pair' ? (
            <>
              <Choice
                label="Dişi türü"
                value={femaleId}
                options={[{ id: '', name: 'Erkekle aynı tür' }, ...fishes]}
                onChange={setFemale}
              />
              <Choice
                label="Çift durumu"
                value={trial}
                options={[
                  { id: 'production', name: 'Üretim çifti' },
                  { id: 'trial', name: 'Deneme çifti' },
                ]}
                onChange={setTrial}
              />
              {trial === 'trial' && (
                <Field
                  label="Deneme başlangıcı"
                  placeholder="YYYY-AA-GG"
                  value={trialDay}
                  onChangeText={setTrialDay}
                />
              )}
              <Field
                label="Çift kodu"
                placeholder={defaultCode}
                value={code}
                onChangeText={setCode}
              />
            </>
          ) : (
            <>
              <Text style={styles.label}>Boy grubu</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
                {sizes.map((o) => (
                  <View key={o.id} style={{ width: '32%' }}>
                    <Button
                      outline={grade !== o.id}
                      onPress={() => {
                        setGrade(o.id);
                        setPrice(undefined);
                      }}
                    >
                      {o.name}
                    </Button>
                  </View>
                ))}
              </View>
              <Text style={styles.label}>Sayım türü</Text>
              <Segments
                label="Sayım türü"
                value={count}
                options={counts.map((c) => ({ value: c.id, label: c.name }))}
                onChange={setCount}
              />
              {count !== 'unknown' && (
                <Field
                  label="Adet"
                  keyboardType="number-pad"
                  value={quantity}
                  onChangeText={setQuantity}
                />
              )}
              {count !== 'unknown' && (
                <View
                  style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}
                >
                  {[10, 50, 100].map((n) => (
                    <Button
                      key={n}
                      outline
                      onPress={() =>
                        setQuantity(String((Number(quantity) || 0) + n))
                      }
                    >
                      +{n}
                    </Button>
                  ))}
                </View>
              )}
              {selling && (
                <Field
                  label="Tahmini birim fiyat"
                  keyboardType="decimal-pad"
                  value={price}
                  onChangeText={setPrice}
                />
              )}
              <Button outline onPress={() => setDetails(!details)}>
                {purpose === 'sale' && mode === 'stock' ? 'Satış' : 'Üretim'} ·{' '}
                {origin === 'own' ? 'Kendi üretim' : 'Alış'}{' '}
                {details ? '⌃' : '⌄'}
              </Button>
              {details && (
                <>
                  {mode === 'stock' && (
                    <Choice
                      label="Kullanım amacı"
                      value={purpose}
                      options={[
                        { id: 'sale', name: 'Satış' },
                        { id: 'breeding', name: 'Üretim' },
                      ]}
                      onChange={setPurpose}
                    />
                  )}
                  <Choice
                    label="Stok kaynağı"
                    value={origin}
                    options={[
                      { id: 'own', name: 'Kendi üretim' },
                      { id: 'purchase', name: 'Alış' },
                    ]}
                    onChange={setOrigin}
                  />
                  {origin === 'purchase' && (
                    <Field
                      label="Birim alış maliyeti"
                      keyboardType="decimal-pad"
                      value={cost}
                      onChangeText={setCost}
                    />
                  )}
                </>
              )}
            </>
          )}
          {error && <Notice warning>{error}</Notice>}
          <Button
            outline
            disabled={busy || queued.length >= 19}
            onPress={addGroup}
          >
            + Balık grubu ekle
          </Button>
          {onNext && (
            <Button outline disabled={busy} onPress={() => void save(true)}>
              Kaydet ve sonraki tanka geç
            </Button>
          )}
          <Button onPress={() => void save()} disabled={busy}>
            {busy
              ? 'Kaydediliyor…'
              : queued.length
                ? 'Tümünü kaydet'
                : mode === 'pair'
                  ? 'Çifti kaydet'
                  : mode === 'colony'
                    ? 'Koloniyi kaydet'
                    : 'Stoku kaydet'}
          </Button>
        </>
      )}
    </Dialog>
  );
}
