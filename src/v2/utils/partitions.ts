import { stockPurpose } from './stockPurpose';
import type { StockPurpose } from '../types/tank';
import type { Partition, Destination } from '../types/layout';
import type { Tank, TankStock } from '../types/tank';

export const grades = [
  'Damızlık',
  'Damızlık altı',
  'Satış üstü',
  'Satış',
  'Satış altı',
  'Satış altının altı',
  'Sırtlanmış',
  'Piç üstü',
  'Piç',
  'Karışık boy',
];
// Existing grade keys are part of stock IDs and price dictionaries; rename only the display label.
export function gradeLabel(grade?: string) {
  return grade === 'Piç' ? 'Yeni yavru' : grade === 'Piç üstü' ? 'Yavru' : grade || '';
}
export const portion = (s: Pick<TankStock, 'quantity' | 'unknown' | 'estimated'>) =>
  s.unknown ? 'Sayılmadı' : (s.estimated ? '≈ ' : '') + s.quantity.toLocaleString('tr-TR');
export const partitions = (t?: Pick<Tank, 'partitions'>): Partition[] =>
  t?.partitions?.length ? t.partitions : [{ id: 'main', slots: ['main'], share: 10000 }];
export function initialPartitions(count = 1): Partition[] {
  if (!Number.isSafeInteger(count) || count < 1 || count > 20) throw Error('Başlangıç bölme adedi 1–20 olmalı.');
  if (count === 1) return partitions();
  const share = Math.floor(10000 / count);
  return Array.from({ length: count }, (_, i) => ({
    id: 'section-' + (i + 1),
    slots: ['section-' + (i + 1)],
    share: i === count - 1 ? 10000 - share * (count - 1) : share,
  }));
}
export function resolveSection(t: Pick<Tank, 'partitions'> | undefined, slot = 'main') {
  return partitions(t).find((p) => p.slots.includes(slot || 'main'));
}
export function sectionName(t: Tank | undefined, slot = 'main') {
  const parts = partitions(t),
    index = parts.findIndex((p) => p.slots.includes(slot || 'main'));
  return index < 0 ? 'Bölme bulunamadı' : parts.length === 1 ? '' : String.fromCharCode(65 + index);
}
export const locationName = (tank: Tank | undefined, slot = 'main') =>
  resolveSection(tank, slot)?.label || [tank?.name || 'Tank', sectionName(tank, slot)].filter(Boolean).join(' / ');
export function locations(tanks: Tank[]) {
  return tanks
    .filter((t) => t.isActive)
    .flatMap((t) =>
      partitions(t).map((p) => ({
        id: t.id! + '|' + p.id,
        name: locationName(t, p.id) + (p.label || t.name === t.code ? '' : ' · ' + t.code),
      })),
    );
}

export function isFryTank(t: Tank, slot = 'main') {
  const part = resolveSection(t, slot);
  const id = part?.id || slot;
  return t.fryTankPreferences?.[id] ?? /^YT\d/i.test(locationName(t, id));
}

/** All destinations remain selectable, even if several egg batches already share a tank. */
export function fryTankOptions(
  tanks: Tank[],
  stocks: TankStock[],
  pairs: import('../types/breeding').BreedingPair[],
  batches: import('../types/breeding').FryBatch[],
) {
  return tanks.filter((t) => t.isActive && t.id).flatMap((t) => partitions(t).map((p) => {
    const contains = (r: { tankId?: string | null; sectionId?: string }) =>
      r.tankId === t.id && (!resolveSection(t, r.sectionId) || p.slots.includes(r.sectionId || 'main'));
    const fry = batches.filter((b) => b.stage !== 'closed' && contains(b)).length;
    const occupied = stocks.some((s) => contains(s) && (s.quantity > 0 || s.unknown)) ||
      pairs.some((pair) => pair.isActive && contains(pair));
    const preferred = isFryTank(t, p.id);
    const free = !occupied && !fry;
    const name = locationName(t, p.id);
    const priority = preferred && free ? 0 : free ? 1 : preferred && !occupied ? 2 : !occupied && fry ? 3 : preferred ? 4 : 5;
    return { id: t.id + '|' + p.id, name: name + ' · ' + [
      preferred ? 'Yavru tankı' : '', free ? 'Boş' : '',
      fry ? fry + ' parti' : '', occupied ? 'Stok/çift var' : '',
    ].filter(Boolean).join(' · '), priority };
  })).sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name, 'tr', { numeric: true }))
    .map(({ id, name }) => ({ id, name }));
}

export function destination(key: string): Destination {
  const [tankId, sectionId = 'main'] = key.split('|');
  return { tankId, sectionId };
}
export function locationKey(t: Tank | undefined, slot?: string) {
  return t?.id ? t.id + '|' + (resolveSection(t, slot)?.id || 'main') : '';
}
export function stockLabel(s: TankStock) {
  return [
    s.sectionName ? 'Bölme ' + s.sectionName : '',
    gradeLabel(s.grade) || { small: 'Küçük', medium: 'Orta', large: 'Büyük' }[s.size || 'medium'],
    s.origin === 'purchase' || s.unitCost ? 'Alış' : 'Üretim',
    stockPurpose(s) === 'breeding' ? (s.colony ? 'Üretim kolonisi' : 'Üretim damızlığı') : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
// A physical divider changes where an immutable stock slot appears. Historical keys never move.
export type DividerAction =
  | { type: 'split'; id: string; leftPercent: number; keep: 'left' | 'right'; newId: string }
  | { type: 'join'; id: string }
  | { type: 'split-many'; id: string; newIds: string[]; keepIndex: number };
export function divide(parts: Partition[], act: DividerAction): Partition[] {
  const i = parts.findIndex((p) => p.id === act.id),
    part = parts[i];
  if (!part) throw Error('Bölme değişti. Tekrar seçin.');
  const out = parts.slice();
  if (act.type === 'join') {
    const next = parts[i + 1];
    if (!next) throw Error('Kaldırılacak ayırıcı yok.');
    out.splice(i, 2, {
      ...(part.label ? { label: part.label } : {}),
      id: part.id,
      slots: [...part.slots, ...next.slots],
      share: part.share + next.share,
    });
  } else if (act.type === 'split-many') {
    const n = act.newIds.length + 1;
    if (
      n < 2 ||
      parts.length + n - 1 > 12 ||
      !Number.isInteger(act.keepIndex) ||
      act.keepIndex < 0 ||
      act.keepIndex >= n ||
      new Set(act.newIds).size !== act.newIds.length ||
      act.newIds.some((id) => !id || parts.some((p) => p.slots.includes(id)))
    )
      throw Error('Geçerli bölme adedi ve mevcut stok bölümü seçin.');
    const share = Math.floor(part.share / n);
    if (share < 1) throw Error('Bölümler çok küçük.');
    let next = 0;
    out.splice(
      i,
      1,
      ...Array.from({ length: n }, (_, index) => {
        const id = index === act.keepIndex ? part.id : act.newIds[next++];
        return {
          id,
          ...(index === act.keepIndex && part.label ? { label: part.label } : {}),
          slots: index === act.keepIndex ? part.slots : [id],
          share: index === n - 1 ? part.share - share * (n - 1) : share,
        };
      }),
    );
  } else {
    if (parts.length >= 12 || !act.newId || parts.some((p) => p.slots.includes(act.newId)))
      throw Error('En fazla 12 farklı bölme kullanılabilir.');
    const a = Math.round((part.share * act.leftPercent) / 100),
      b = part.share - a;
    if (!Number.isFinite(a) || Math.min(a, b) < 1) throw Error('Geçerli iki farklı genişlik girin.');
    const fresh = { id: act.newId, slots: [act.newId] };
    out.splice(
      i,
      1,
      { ...(act.keep === 'left' ? part : fresh), share: a },
      { ...(act.keep === 'right' ? part : fresh), share: b },
    );
  }
  return out;
}
export function stockKey(
  tankId: string,
  slot: string,
  fish: string,
  grade: string,
  size: string,
  origin: string,
  precision: string,
  purpose: StockPurpose = 'sale',
  colony = false,
) {
  return [
    tankId,
    slot,
    fish,
    grade,
    size,
    origin,
    precision,
    ...(purpose === 'breeding' ? ['breeding'] : []),
    ...(colony && purpose === 'breeding' ? ['colony'] : []),
  ]
    .map((x) => encodeURIComponent(x).replace(/~/g, '%7E'))
    .join('~');
}
export function saleAmounts(q: number, g: number, price: number, cost: number) {
  if (
    !Number.isSafeInteger(q) ||
    !Number.isSafeInteger(g) ||
    q < 1 ||
    g < 0 ||
    ![price, cost].every((x) => Number.isFinite(x) && x >= 0)
  )
    throw Error('Geçerli satış adedi, hediye ve fiyat girin.');
  const total = Math.round(q * price * 100) / 100,
    profit = Math.round((total - (q + g) * cost) * 100) / 100;
  return { total, profit, profitMargin: total ? (profit / total) * 100 : 0, soldQuantity: q };
}

// Recounts can change a group's precision. Keep its immutable sale references and
// choose a different key when a future intake requires the original precision.
export async function intakeKey(
  base: string,
  item: { estimated?: boolean; unknown?: boolean; purpose?: StockPurpose; colony?: boolean },
  lookup: (
    id: string,
  ) => Promise<{ estimated?: boolean; unknown?: boolean; purpose?: StockPurpose; colony?: boolean } | undefined>,
) {
  for (let i = 0; i < 100; i++) {
    const id = i ? base + '~' + i : base;
    const row = await lookup(id);
    if (
      !row ||
      (!!row.estimated === !!item.estimated &&
        !!row.unknown === !!item.unknown &&
        stockPurpose(row) === stockPurpose(item) &&
        !!row.colony === !!item.colony)
    )
      return id;
  }
  throw Error('Stok sayımları için mutabakat gerekiyor.');
}


