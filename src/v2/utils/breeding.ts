import { calendarDay } from './reportPeriod';
import { BreedingPair, CountKind, FryBatch, SpawnEvent } from '../types/breeding';
export const countLabels: Record<CountKind, string> = { unknown: 'Sayılmadı', estimated: 'Tahmini', exact: 'Net' };
export function batchCount(batch: Pick<FryBatch, 'quantity' | 'countKind'>) {
  return batch.countKind === 'unknown' || batch.quantity == null
    ? 'Sayılmadı'
    : (batch.countKind === 'estimated' ? '≈ ' : '') + batch.quantity.toLocaleString('tr-TR');
}
export function daysSince(day: string | null | undefined, today = calendarDay(new Date())) {
  if (!day) return null;
  const days = (Date.parse(today + 'T00:00:00Z') - Date.parse(day + 'T00:00:00Z')) / 86400000;
  return Number.isFinite(days) ? Math.floor(days) : null;
}
export function validDay(day: string, today = calendarDay(new Date())) {
  return /^\d{4}-\d\d-\d\d$/.test(day) && calendarDay(new Date(day + 'T12:00:00+03:00')) === day && day <= today;
}
export function wholeQuantity(value: unknown, zero = false) {
  if (value === '' || value == null) throw new Error('Adet girin.');
  const n = Number(value);
  if (!Number.isSafeInteger(n) || n < (zero ? 0 : 1)) throw new Error('Geçerli bir tam adet girin.');
  return n;
}

export const pairEndLabels = {
  male_replaced: 'Erkek değişti',
  female_replaced: 'Dişi değişti',
  death: 'Ölüm',
  sold: 'Satıldı',
  retired: 'Emekli / kapatıldı',
};

export const effectiveFirstCheck = (b: FryBatch) => b.firstCheckCorrection || b.firstCheck;
export const effectiveGrowout = (b: FryBatch) => b.growoutCorrection || b.growoutCheckpoint;

export type PairTankFilter = '' | 'assigned' | 'unassigned';
export function matchesPairTank(pair: Pick<BreedingPair, 'tankId'>, filter: PairTankFilter) {
  // A missing tank document is not evidence that a stored assignment should be deleted.
  const assigned = typeof pair.tankId === 'string' && pair.tankId.trim().length > 0;
  return !filter || (filter === 'assigned' ? assigned : !assigned);
}

export function isTrial(pair: Pick<BreedingPair, 'trialStartedOn' | 'trialConfirmedOn'>) {
  return !!pair.trialStartedOn && !pair.trialConfirmedOn;
}
export function trialAge(pair: Pick<BreedingPair, 'trialStartedOn'>, today = calendarDay(new Date())) {
  return Math.max(0, daysSince(pair.trialStartedOn, today) ?? 0);
}
export function trialStatus(pair: BreedingPair, today = calendarDay(new Date())) {
  if (!isTrial(pair)) return '';
  const age = trialAge(pair, today);
  return (
    'Deneme · ' +
    age +
    '/40 gün' +
    (age >= 40 ? ' · karar gerekli' : age >= 30 ? ' · 30. gün kontrolü' : age >= 20 ? ' · 20. gün kontrolü' : '')
  );
}
export function pairPerformance(pairId: string, batches: FryBatch[], period = '', pair?: BreedingPair) {
  // Exclude eggs collected during the evaluation phase, including after later promotion.
  const eligible = (date: string) =>
    !pair?.trialStartedOn || date < pair.trialStartedOn || (!!pair.trialConfirmedOn && date >= pair.trialConfirmedOn);

  const roots = batches.filter(
    (b) =>
      (b.sourcePairId || b.pairId) === pairId &&
      !b.parentBatchId &&
      b.trackingVersion === 1 &&
      (b.sourceEggCollectedOn || b.eggCollectedOn).startsWith(period) &&
      eligible(b.sourceEggCollectedOn || b.eggCollectedOn),
  );
  const measured = [
    ...new Map(
      batches
        .map(effectiveGrowout)
        .filter(
          (c): c is NonNullable<typeof c> =>
            !!c && c.pairId === pairId && c.eggCollectedOn.startsWith(period) && eligible(c.eggCollectedOn),
        )
        .map((c) => [c.operationId, c]),
    ).values(),
  ];
  const ages = measured
    .filter((c) => !!c.freeSwimmingOn && c.freeSwimmingOn >= c.eggCollectedOn)
    .map((c) => daysSince(c.freeSwimmingOn, c.date))
    .filter((n): n is number => n != null && n >= 0);
  return {
    total: roots.length,
    checked: roots.filter((b) => effectiveFirstCheck(b)).length,
    swimming: roots.filter((b) => effectiveFirstCheck(b)?.outcome === 'swimming').length,
    pending: roots.filter((b) => !effectiveFirstCheck(b)).length,
    exact: measured.filter((c) => c.countKind === 'exact').reduce((n, c) => n + (c.quantity || 0), 0),
    estimated: measured.filter((c) => c.countKind === 'estimated').reduce((n, c) => n + (c.quantity || 0), 0),
    growoutCount: measured.length,
    minAge: ages.length ? Math.min(...ages) : null,
    maxAge: ages.length ? Math.max(...ages) : null,
  };
}

export interface ProductionTask {
  id: string;
  kind: 'check' | 'review';
  pairId: string | null;
  pairCode: string;
  batchId?: string;
  label: string;
  age: number | null;
  overdue: boolean;
  trialDay?: 20 | 30 | 40;
}
export function productionTasks(
  batches: FryBatch[],
  pairs: import('../types/breeding').BreedingPair[],
  today = calendarDay(new Date()),
): ProductionTask[] {
  const tracked = batches.filter((b) => b.trackingVersion === 1 && !b.parentBatchId && !b.sourceBatchIds?.length);
  const tasks: ProductionTask[] = tracked
    .filter(
      (b) =>
        b.stage !== 'closed' &&
        !b.firstCheck &&
        !b.productionReleased &&
        !b.growoutCheckpoint &&
        (daysSince(b.eggCollectedOn, today) ?? -1) >= 4 &&
        (!b.latestCheck || b.latestCheck.date < today),
    )
    .map((b) => ({
      id: b.spawnEventId + ':first-check',
      kind: 'check',
      pairId: b.pairId,
      pairCode: b.pairCode,
      batchId: b.id,
      label: b.freeSwimmingOn ? 'İlk kontrol sonucunu tamamla' : 'Serbest yüzüş kontrolü',
      age: daysSince(b.eggCollectedOn, today),
      overdue: (daysSince(b.eggCollectedOn, today) || 0) > 7,
    }));
  for (const pair of pairs.filter((p) => p.isActive)) {
    if (isTrial(pair)) {
      const age = trialAge(pair, today);
      const milestone = age >= 40 ? 40 : age >= 30 ? 30 : age >= 20 ? 20 : undefined;
      if (milestone)
        tasks.push({
          id: pair.id + ':trial:' + pair.trialStartedOn + ':' + milestone,
          kind: 'review',
          pairId: pair.id,
          pairCode: pair.pairCode,
          label:
            milestone === 40
              ? '40. gün · üretime al, eş değiştir veya kapat'
              : milestone + '. gün · deneme çiftini kontrol et',
          age,
          overdue: age >= 40 || age > milestone,
          trialDay: milestone,
        });
      continue;
    }
    const latest = tracked
      .filter(
        (b) =>
          b.pairId === pair.id &&
          (!pair.trialStartedOn ||
            b.eggCollectedOn < pair.trialStartedOn ||
            (!!pair.trialConfirmedOn && b.eggCollectedOn >= pair.trialConfirmedOn)),
      )
      .sort((a, b) => b.eggCollectedOn.localeCompare(a.eggCollectedOn) || b.id.localeCompare(a.id))
      .slice(0, 3);
    if (latest.length === 3 && latest.every((b) => b.firstCheck?.outcome === 'failed'))
      tasks.push({
        id: pair.id + ':review:' + latest.map((b) => b.spawnEventId).join(':'),
        kind: 'review',
        pairId: pair.id,
        pairCode: pair.pairCode,
        label: 'Son üç yumurtada olumsuz sonuç · çifti incele',
        age: null,
        overdue: true,
      });
  }
  return tasks.sort((a, b) => Number(b.overdue) - Number(a.overdue) || (b.age || 0) - (a.age || 0));
}

export function visibleProductionTasks(
  tasks: ProductionTask[],
  states: import('../types/breeding').ProductionTaskState[],
  today = calendarDay(new Date()),
) {
  const byId = new Map(states.map((s) => [s.taskId, s]));
  return tasks.filter((t) => {
    if (t.trialDay === 40) return true;
    const s = byId.get(t.id);
    return !s || (s.status !== 'done' && (s.status !== 'snoozed' || !s.until || s.until <= today));
  });
}

// Match by immutable pair/source identifiers, never by a reused display code.
export function pairFryHistory(pairId: string, batches: FryBatch[], events: SpawnEvent[]) {
  const pairEvents = events.filter((e) => e.pairId === pairId);
  const linkedIds = new Set(pairEvents.map((e) => e.fryBatchId).filter(Boolean));
  const linkedEvents = new Set(pairEvents.map((e) => e.id));
  const rows = batches.filter(
    (b) => b.pairId === pairId || b.sourcePairId === pairId || linkedIds.has(b.id) || linkedEvents.has(b.spawnEventId),
  );
  const covered = new Set(rows.map((b) => b.spawnEventId));
  const rowIds = new Set(rows.map((b) => b.id));
  return {
    batches: [...rows].sort((a, b) => (b.eggCollectedOn || '').localeCompare(a.eggCollectedOn || '')),
    events: pairEvents.filter((e) => !covered.has(e.id) && !rowIds.has(e.fryBatchId || '')),
  };
}

/** Legacy documents are displayed independently: no fabricated batches, counts or ages. */
export function legacyFryRows(
  events: SpawnEvent[],
  pairs: BreedingPair[],
  query = '',
  period = '',
  tankFilter: PairTankFilter = '',
) {
  const byId = new Map(pairs.map((pair) => [pair.id, pair]));
  const safeDay = (value: SpawnEvent['date'] | SpawnEvent['createdAt']) => {
    try {
      return calendarDay(value);
    } catch {
      return '';
    }
  };
  const search = query.trim().toLocaleLowerCase('tr-TR');
  return events
    .filter((event) => event.schemaVersion !== 1)
    .map((event) => ({
      event,
      id: event.id,
      pair: event.pairId ? byId.get(event.pairId) : undefined,
      day: safeDay(event.eggCollectedOn) || safeDay(event.date) || safeDay(event.createdAt),
    }))
    .filter(
      ({ event, pair, day }) =>
        (!period || day.startsWith(period)) &&
        (!tankFilter || (!!pair && matchesPairTank(pair, tankFilter))) &&
        [event.id, event.pairId, pair?.pairCode, pair?.maleFishName, pair?.femaleFishName, day]
          .join(' ')
          .toLocaleLowerCase('tr-TR')
          .includes(search),
    )
    .sort((a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id));
}

