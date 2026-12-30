import type { FryBatch, SpawnEvent } from '../types/breeding';
import type { Tank } from '../types/tank';
import { batchCount, pairFryHistory } from './breeding';
import { locationName, resolveSection } from './partitions';
import { calendarDay } from './reportPeriod';

function countEggs(batch: FryBatch) {
  return batchCount({ quantity: batch.eggQuantity, countKind: batch.eggCountKind });
}

export function pairProduction(pairId: string, batches: FryBatch[], events: SpawnEvent[], openBatches = batches) {
  const history = pairFryHistory(pairId, batches, events);
  const linked = new Set(history.batches.map((batch) => batch.id));
  const active = openBatches.filter((batch) =>
    batch.stage !== 'closed' &&
    (linked.has(batch.id) || batch.sourceBatchIds?.some((id) => linked.has(id))),
  ).sort((a, b) => (b.eggCollectedOn || '').localeCompare(a.eggCollectedOn || ''));
  const roots = new Map<string, FryBatch>();
  for (const batch of history.batches) {
    if (!batch.parentBatchId) roots.set(batch.spawnEventId || batch.id, batch);
  }
  const eggs = [
    ...Array.from(roots.values(), (batch) => ({
      id: 'batch:' + batch.id,
      day: batch.eggCollectedOn,
      label: batch.fishTypeName,
      count: countEggs(batch),
      result: batch.firstCheck?.outcome === 'failed' ? 'Çıkmadı' :
        batch.firstCheck?.outcome === 'swimming' ? 'Serbest yüzüş' :
          batch.stage === 'closed' ? 'Kapalı' : batch.stage === 'eggs' ? 'Yumurta' : 'Yavru',
    })),
    ...history.events.map((event) => ({
      id: 'event:' + event.id,
      day: calendarDay(event.eggCollectedOn || event.date || event.createdAt),
      label: event.schemaVersion === 1 ? 'Yumurta kaydı' : 'Eski yavrulama kaydı',
      count: typeof event.quantity === 'number' ? event.quantity.toLocaleString('tr-TR') : 'Sayılmadı',
      result: '',
    })),
  ].sort((a, b) => (b.day || '').localeCompare(a.day || '') || a.id.localeCompare(b.id));
  return { active, eggs };
}

export function activeBatchDetails(batch: FryBatch, tanks: Tank[]) {
  const tank = tanks.find((item) => item.id === batch.tankId);
  const part = tank && resolveSection(tank, batch.sectionId);
  const eggs = batch.stage === 'eggs';
  return {
    title: eggs ? (batch.eggSite === 'aquarium' ? 'Akvaryumda yumurta' : 'Fayansta yumurta') : 'Yavru',
    count: eggs ? countEggs(batch) : batchCount(batch),
    tank: tank && part ? locationName(tank, part.id) : 'Konum bilinmiyor',
    day: eggs ? batch.eggCollectedOn : batch.freeSwimmingOn || batch.eggCollectedOn,
    group: !!batch.sourceBatchIds && batch.sourceBatchIds.length > 1 ? 'Birleşik parti' : '',
  };
}
