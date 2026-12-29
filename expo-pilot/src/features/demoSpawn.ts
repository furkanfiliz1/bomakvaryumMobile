import { validDay } from '../../../src/v2/utils/breeding';
import {
  destination,
  locationKey,
  locationName,
  resolveSection,
} from '../../../src/v2/utils/partitions';
import type { FryBatch } from '../../../src/v2/types/breeding';
import type { PilotData } from './session';

export type DemoSpawnInput = {
  pairId: string;
  fishTypeId: string;
  eggSite: 'aquarium' | 'tile';
  target: string;
  date: string;
  quantity: string;
  estimated: boolean;
};
export const pairChoices = (data: PilotData) =>
  data.pairs
    .filter(
      (pair) =>
        pair.isActive &&
        data.tanks.some(
          (tank) => tank.id === pair.tankId && tank.isActive !== false,
        ),
    )
    .map((pair) => ({
      id: pair.id,
      name: locationName(
        data.tanks.find((tank) => tank.id === pair.tankId),
        pair.sectionId,
      ),
      detail: pair.maleFishName + ' / ' + pair.femaleFishName,
    }));
export function appendDemoSpawn(
  data: PilotData,
  input: DemoSpawnInput,
): PilotData {
  const pair = data.pairs.find(
    (item) => item.isActive && item.id === input.pairId,
  );
  const source = data.tanks.find(
    (item) => item.isActive !== false && item.id === pair?.tankId,
  );
  if (!pair || !source?.id) throw Error('Aktif bir damızlık çift seç.');
  const fishTypeName =
    input.fishTypeId === pair.maleFishId
      ? pair.maleFishName
      : input.fishTypeId === pair.femaleFishId
        ? pair.femaleFishName
        : '';
  if (!fishTypeName) throw Error('Yavru türünü seç.');
  if (!validDay(input.date)) throw Error('Geçerli bir yumurta tarihi gir.');
  const target = destination(
    input.eggSite === 'aquarium'
      ? locationKey(source, pair.sectionId)
      : input.target,
  );
  const tank = data.tanks.find(
    (item) => item.isActive !== false && item.id === target.tankId,
  );
  const section = tank && resolveSection(tank, target.sectionId);
  if (!tank?.id || !section) throw Error('Yumurtanın bulunduğu tankı seç.');
  const raw = input.quantity.trim();
  const quantity = raw ? Number(raw) : null;
  if (
    quantity !== null &&
    (!/^\d+$/.test(raw) || !Number.isSafeInteger(quantity) || quantity < 1)
  )
    throw Error('Yumurta adedi pozitif tam sayı olmalı.');
  const id = 'demo-spawn-' + Date.now() + '-' + data.batches.length;
  const batch: FryBatch = {
    id,
    schemaVersion: 1,
    trackingVersion: 1,
    pairId: pair.id,
    sourcePairId: pair.id,
    pairCode: pair.pairCode,
    sourceTankId: source.id,
    sourceSectionId: pair.sectionId || 'main',
    sourceTankLabel: locationName(source, pair.sectionId),
    fishTypeId: input.fishTypeId,
    fishTypeName,
    eggSite: input.eggSite,
    eggCollectedOn: input.date,
    spawnEventId: id,
    tankId: tank.id,
    sectionId: section.id,
    stage: 'eggs',
    freeSwimmingOn: null,
    eggQuantity: quantity,
    eggCountKind:
      quantity === null ? 'unknown' : input.estimated ? 'estimated' : 'exact',
    quantity: null,
    countKind: 'unknown',
    parentBatchId: null,
    notes: '',
  };
  return { ...data, batches: [...data.batches, batch] };
}
