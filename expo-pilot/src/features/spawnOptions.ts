import { locationName } from '../../../src/v2/utils/partitions';
import type { PilotData } from './session';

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

export type SpawnInput = {
  pairId: string;
  fishTypeId: string;
  eggSite: 'aquarium' | 'tile';
  target: string;
  date: string;
  quantity: string;
  estimated: boolean;
};
