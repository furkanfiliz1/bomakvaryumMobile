import { tankListRows } from '../../../src/v2/utils/tankList';
import type { PilotData } from './session';

export const demoFish = [
  { id: 'silver', name: 'Silver Melek' },
  { id: 'gold', name: 'Gold Melek' },
  { id: 'marble', name: 'Marble Melek' },
  { id: 'black', name: 'Siyah Melek' },
  { id: 'tricolor', name: 'Tri Color Melek' },
];

export function emptyLocations(data: PilotData) {
  return tankListRows(
    data.tanks,
    data.stocks,
    data.pairs,
    data.batches,
    data.published,
  ).filter(
    (location) =>
      location.scope === 'current' &&
      location.isActive !== false &&
      location.usage === 'Boş' &&
      location.slot,
  );
}

export type DemoPairInput = {
  locationId: string;
  code: string;
  male: string;
  female: string;
};
export function appendDemoPair(
  data: PilotData,
  input: DemoPairInput,
): PilotData {
  const location = emptyLocations(data).find(
    (item) => item.id === input.locationId,
  );
  const male = demoFish.find((item) => item.id === input.male);
  const female = demoFish.find((item) => item.id === input.female);
  const code = input.code.trim();
  if (!location) throw Error('Boş bir tank veya bölüm seç.');
  if (!code) throw Error('Çift kodu gerekli.');
  if (
    data.pairs.some(
      (pair) =>
        pair.pairCode.trim().toLocaleUpperCase('tr') ===
        code.toLocaleUpperCase('tr'),
    )
  )
    throw Error('Bu çift kodu kullanılıyor.');
  if (!male || !female) throw Error('Erkek ve dişi türlerini seç.');
  return {
    ...data,
    pairs: [
      ...data.pairs,
      {
        id: 'demo-pair:' + location.id,
        pairCode: code,
        tankId: location.tankId,
        sectionId: location.slot,
        maleFishId: male.id,
        maleFishName: male.name,
        femaleFishId: female.id,
        femaleFishName: female.name,
        isActive: true,
        notes: '',
      },
    ],
  };
}
