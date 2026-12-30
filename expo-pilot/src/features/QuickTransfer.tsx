import { pairOccupancy } from '../../../src/v2/utils/layoutOccupancy';
import { fryOccupancy } from '../../../src/v2/utils/tankRisk';
import { useRef, useState } from 'react';
import { Keyboard, ScrollView, Text, View } from 'react-native';
import { breedingService } from '../../../src/v2/services/breedingService';
import { distribute } from '../../../src/v2/services/stockMovementService';
import { newId } from '../../../src/v2/services/layoutService';
import { errorMessage } from '../../../src/v2/mobile/model';
import { VisualTargetPicker } from '../../../src/v2/mobile/VisualTarget';
import type { FryBatch } from '../../../src/v2/types/breeding';
import type { TankStock } from '../../../src/v2/types/tank';
import {
  destination,
  fryTankOptions,
  locations,
  locationName,
  resolveSection,
} from '../../../src/v2/utils/partitions';
import { calendarDay } from '../../../src/v2/utils/reportPeriod';
import { Choice, Field } from '../components/BusinessFormUI';
import { Button, Notice, number, styles } from '../components/ui';
import type { PilotData } from './session';

export type TransferSource = { stock: TankStock } | { batch: FryBatch };

export function QuickTransfer({
  source,
  data,
  onBusy,
  onSaved,
  embedded = false,
}: {
  source: TransferSource;
  data: PilotData;
  onBusy: (busy: boolean) => void;
  onSaved: () => void;
  embedded?: boolean;
}) {
  const stock = 'stock' in source ? source.stock : undefined;
  const batch = 'batch' in source ? source.batch : undefined;
  const sourceTank = data.tanks.find(
    tank => tank.id === (stock?.tankId || batch?.tankId),
  );
  const sourcePart = resolveSection(
    sourceTank,
    stock?.sectionId || batch?.sectionId,
  );
  const sourceKey =
    sourceTank?.id && sourcePart ? sourceTank.id + '|' + sourcePart.id : '';
  const tanks = data.tanks.filter(
    tank => tank.id && tank.isActive && !tank.archived,
  );
  const options = (
    batch
      ? fryTankOptions(tanks, data.stocks, data.pairs, data.batches)
      : locations(tanks)
  ).filter(option => option.id !== sourceKey);
  const [target, setTarget] = useState('');
  const [quantity, setQuantity] = useState(String(stock?.quantity ?? ''));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const operation = useRef('');
  const targetOption = options.find(option => option.id === target);

  async function save() {
    if (pending.current || !targetOption) return;
    pending.current = true;
    setBusy(true);
    onBusy(true);
    setError('');
    Keyboard.dismiss();
    try {
      const next = destination(targetOption.id);
      operation.current ||= newId();
      if (stock) {
        const count = Number(quantity);
        if (
          stock.unknown ||
          !Number.isSafeInteger(count) ||
          count < 1 ||
          count > stock.quantity
        )
          throw Error(
            'Taşınacak adet 1 ile ' +
              number(stock.quantity) +
              ' arasında olmalı.',
          );
        await distribute(
          [stock],
          [
            {
              ...next,
              grade: stock.grade || '',
              quantity: count,
              estimated: !!stock.estimated,
            },
          ],
          0,
          operation.current,
          true,
        );
      } else if (batch) {
        await breedingService.move(batch.id, operation.current, {
          ...next,
          type: 'transfer',
          date: calendarDay(new Date()),
          note: '',
        });
      }
      setBusy(false);
      onBusy(false);
      onSaved();
    } catch (issue) {
      setError(errorMessage(issue));
      setBusy(false);
      onBusy(false);
    } finally {
      pending.current = false;
    }
  }

  const fields = (
    <>
      <Text style={styles.label}>
        {locationName(sourceTank, sourcePart?.id)} ·{' '}
        {stock?.fishTypeName || batch?.fishTypeName}
      </Text>
      {!options.length && (
        <Notice>Taşıma için başka bir aktif akvaryum bölümü yok.</Notice>
      )}
      {!!options.length && (
        <VisualTargetPicker
          plan={data.published?.plan}
          tanks={tanks}
          options={options}
          source={sourceKey}
          value={target}
          onChange={setTarget}
          occupancy={[
            ...data.stocks,
            ...pairOccupancy(data.pairs),
            ...fryOccupancy(data.batches),
          ]}
          stepByStep
        />
      )}
      {!!options.length && (
        <Choice
          label="Listeden hedef seç"
          options={options}
          value={target}
          onChange={setTarget}
        />
      )}
      {stock && (
        <Field
          label="Taşınacak adet"
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          editable={!busy}
        />
      )}
      {batch && (
        <Text style={styles.muted}>
          Partinin tamamı mevcut sayımıyla taşınır.
        </Text>
      )}
      {!!error && <Notice warning>{error}</Notice>}
    </>
  );
  return (
    <>
      {embedded ? (
        <View style={{ gap: 8 }}>{fields}</View>
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ flexGrow: 0, flexShrink: 1 }}
          contentContainerStyle={{ gap: 8, paddingBottom: 4 }}
        >
          {fields}
        </ScrollView>
      )}
      <Button onPress={save} disabled={busy || !targetOption}>
        {busy
          ? 'Taşınıyor…'
          : targetOption
            ? 'Taşımayı kaydet'
            : 'Hedef bölüm seç'}
      </Button>
    </>
  );
}
