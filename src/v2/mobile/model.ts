import type { InventoryView } from '../services/tankService';
import type { BreedingPair, FryBatch } from '../types/breeding';
import type { TankStock } from '../types/tank';
import {
  tankListRows,
  tankListSummary,
  roomTankAnalysis,
  rowsForTankScope,
} from '../utils/tankList';
import { resolveSection } from '../utils/partitions';

export function selectableRooms(
  plan?: import('../types/layout').Plan,
  floorId?: string,
) {
  return (plan?.rooms || []).filter(
    (area) =>
      area.kind === 'room' &&
      (floorId === undefined || area.floorId === floorId),
  );
}

export function currentInventory(
  view: InventoryView,
  pairs: BreedingPair[],
  batches: FryBatch[],
) {
  const planned = new Set(view.published?.plan.tanks.map((t) => t.id) || []);
  const tanks = view.tanks.filter(
    (t) =>
      !!t.id &&
      planned.has(t.id) &&
      t.inventoryId === view.published?.inventoryId &&
      !t.archived,
  );
  const active = new Set(tanks.filter((t) => t.isActive).map((t) => t.id));
  const stocks = view.stocks.filter(
    (s) =>
      active.has(s.tankId) && s.inventoryId === view.published?.inventoryId,
  );
  const rows = rowsForTankScope(
    tankListRows(tanks, stocks, pairs, batches, view.published),
    'current',
  );
  const rooms = roomTankAnalysis(rows, view.published);
  const roomIds = new Set(selectableRooms(view.published?.plan).map((r) => r.id));
  return {
    tanks,
    stocks,
    rows,
    summary: tankListSummary(rows, view.published),
    rooms,
    roomOptions: rooms.filter((r) => roomIds.has(r.id)),
  };
}
export function stocksInSection(
  stocks: TankStock[],
  tank: InventoryView['tanks'][number],
  sectionId: string,
) {
  return stocks.filter(
    (s) =>
      s.tankId === tank.id &&
      resolveSection(tank, s.sectionId || 'main')?.id === sectionId &&
      (s.quantity > 0 || s.unknown),
  );
}
export function parseNumber(raw: string, integer = false) {
  const normalized = raw.trim().replace(',', '.');
  if (!/^\d+(?:\.\d+)?$/.test(normalized))
    throw Error('Geçerli bir sayı girin.');
  const number = Number(normalized);
  if (!Number.isFinite(number) || (integer && !Number.isSafeInteger(number)))
    throw Error('Geçerli bir sayı girin.');
  return number;
}
export const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'İşlem tamamlanamadı.';
