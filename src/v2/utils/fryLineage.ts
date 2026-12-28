import type { TankStock } from '../types/tank';
import type { FryBatch } from '../types/breeding';
export type FryLineage = Pick<TankStock, 'frySourceIds' | 'fryAgeFrom' | 'fryAgeThrough' | 'ageUncertain'>;
export function mergeFryLineage(rows: FryLineage[]): FryLineage {
  const known = rows.filter((r) => r.fryAgeFrom);
  const ids = [...new Set(rows.flatMap((r) => r.frySourceIds || []))];
  if (!known.length && !ids.length) return {};
  return {
    frySourceIds: ids,
    ...(known.length
      ? {
          fryAgeFrom: known.map((r) => r.fryAgeFrom!).sort()[0],
          fryAgeThrough: known
            .map((r) => r.fryAgeThrough || r.fryAgeFrom!)
            .sort()
            .slice(-1)[0],
        }
      : {}),
    ageUncertain: rows.some((r) => r.ageUncertain || !r.fryAgeFrom),
  };
}
export function batchLineage(batch: FryBatch): FryLineage {
  return {
    frySourceIds: [...new Set([batch.id, ...(batch.sourceBatchIds || [])])],
    ...(batch.freeSwimmingOn
      ? { fryAgeFrom: batch.freeSwimmingOn, fryAgeThrough: batch.freeSwimmingThrough || batch.freeSwimmingOn }
      : {}),
    ageUncertain:
      !!batch.ageUncertain ||
      !batch.freeSwimmingOn ||
      (!!batch.eggCollectedOn && batch.freeSwimmingOn < batch.eggCollectedOn),
  };
}

