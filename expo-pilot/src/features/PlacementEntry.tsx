import { useRef, useState } from 'react';
import type { Fish } from '../../../src/v2/types/fish';
import type { Tank } from '../../../src/v2/types/tank';
import type { Partition } from '../../../src/v2/types/layout';
import { receiveMany } from '../../../src/v2/services/stockMovementService';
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
import { Button, Notice, Segments } from '../components/ui';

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
}: {
  tank: Tank & { id: string };
  part: Partition;
  fishes: (Fish & { id: string })[];
  hasPair: boolean;
  onClose: () => void;
  onActions: () => void;
  onSaved: () => void;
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
  const [error, setError] = useState('');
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

  async function save() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setError('');
    try {
      if (!fish)
        throw Error(
          mode === 'pair' ? 'Erkek balık türünü seçin.' : 'Balık türünü seçin.',
        );
      const target = { tankId: tank.id, sectionId: part.id };
      if (mode === 'pair') {
        if (hasPair) throw Error('Bu bölümde zaten aktif çift var.');
        if (trial === 'trial' && !validDay(trialDay))
          throw Error('Geçerli deneme başlangıç tarihi girin.');
        op.current ||= operationId();
        await receiveMany([], op.current, {
          ...target,
          pairCode: code.trim() || defaultCode,
          maleFishId: fish.id,
          femaleFishId: femaleId || fish.id,
          isActive: true,
          notes: 'Açılış / yerleşim girişi',
          ...(trial === 'trial' ? { trialStartedOn: trialDay } : {}),
        });
      } else {
        const n = count === 'unknown' ? 0 : parseNumber(quantity, true);
        if (count !== 'unknown' && n < 1) throw Error('Adet en az 1 olmalı.');
        const unitCost = origin === 'purchase' ? parseNumber(cost) : 0;
        const estimatedPrice = selling ? parseNumber(price) : 0;
        op.current ||= operationId();
        await receiveMany(
          [
            {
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
                unitCost,
                estimatedPrice,
              },
            },
          ],
          op.current,
        );
      }
      onSaved();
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
                label="Boy grubu"
                value={grade}
                options={sizes}
                onChange={(next) => {
                  setGrade(next);
                  setPrice(undefined);
                }}
              />
              <Choice
                label="Sayım türü"
                value={count}
                options={counts}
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
              {selling && (
                <Field
                  label="Tahmini birim fiyat"
                  keyboardType="decimal-pad"
                  value={price}
                  onChangeText={setPrice}
                />
              )}
            </>
          )}
          {error && <Notice warning>{error}</Notice>}
          <Button onPress={save} disabled={busy}>
            {busy
              ? 'Kaydediliyor…'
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
