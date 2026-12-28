import type { Tank, TankStock } from '../types/tank';
import type { BreedingPair, FryBatch } from '../types/breeding';
import type { Published, Partition } from '../types/layout';

export type TankListRow = Tank & {
  tankId: string;
  slot?: string;
  physicalCode: string;
  scope: 'current' | 'unplaced' | 'archive';
  usage: 'Stoklu' | 'Çift var' | 'Yavru var' | 'Konum belirsiz' | 'Boş';
  roomName?: string;
  roomId?: string;
  floorName?: string;
  rackName?: string;
  physicalSections?: TankListRow[];
};

/** One current row per real compartment; old physical codes remain metadata, not extra tanks. */
export function tankListRows(
  tanks: Tank[],
  stocks: TankStock[],
  pairs: BreedingPair[],
  batches: FryBatch[],
  published?: Published,
): TankListRow[] {
  const placements = new Map(published?.plan.tanks.map((p) => [p.id, p]));
  const racks = new Map(published?.plan.racks.map((r) => [r.id, r]));
  const rooms = new Map(published?.plan.rooms.map((r) => [r.id, r]));
  const floors = new Map(published?.plan.floors?.map((f) => [f.id, f]));
  const result: TankListRow[] = [];
  for (const tank of tanks) {
    if (!tank.id) continue;
    const tankId = tank.id;
    const placement = placements.get(tankId);
    const planned = !!published && !!placement && tank.inventoryId === published.inventoryId && !tank.archived;
    const scope = tank.archived ? 'archive' : published && !planned ? 'unplaced' : 'current';
    const rack = placement && racks.get(placement.rackId);
    const room = rack && rooms.get(rack.roomId);
    const location = {
      roomName: room?.name,
      roomId: room?.id,
      floorName: floors.get(room?.floorId || '')?.name,
      rackName: rack?.name,
    };
    const usage = (slots?: string[]): TankListRow['usage'] => {
      const matches = (r: { tankId?: string | null; sectionId?: string }) =>
        r.tankId === tankId && (!slots || slots.includes(r.sectionId || 'main'));
      if (stocks.some((s) => matches(s) && (s.quantity > 0 || s.unknown))) return 'Stoklu';
      if (pairs.some((p) => matches(p) && p.isActive)) return 'Çift var';
      if (batches.some((b) => matches(b) && b.stage !== 'closed')) return 'Yavru var';
      // An old row without a resolvable compartment must not make the actual section look empty.
      if (slots) {
        const known = new Set(tank.partitions?.flatMap((p) => p.slots) || ['main']);
        const unresolved = (r: { tankId?: string | null; sectionId?: string }) =>
          r.tankId === tankId && !known.has(r.sectionId || 'main');
        if (
          stocks.some((s) => unresolved(s) && (s.quantity > 0 || s.unknown)) ||
          pairs.some((p) => unresolved(p) && p.isActive) ||
          batches.some((b) => unresolved(b) && b.stage !== 'closed')
        )
          return 'Konum belirsiz';
      }
      return 'Boş';
    };
    if (planned) {
      const parts: Partition[] = tank.partitions?.length
        ? tank.partitions
        : [{ id: 'main', slots: ['main'], share: 10000 }];
      parts.forEach((part, index) => {
        const label = part.label || tank.name + (parts.length > 1 ? ' / ' + String.fromCharCode(65 + index) : '');
        result.push({
          ...tank,
          id: JSON.stringify([tankId, part.id]),
          tankId,
          slot: part.id,
          physicalCode: tank.code,
          code: label,
          name: label,
          scope,
          ...location,
          usage: usage(part.slots),
        });
      });
    } else {
      result.push({ ...tank, tankId, physicalCode: tank.code, scope, ...location, usage: usage() });
    }
  }
  return result.sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }));
}

export type TankListScope = TankListRow['scope'] | 'closedArchive';

export function rowsForTankScope(rows: TankListRow[], scope: TankListScope, showRemoved = false) {
  const visible = rows.filter(
    (row) => showRemoved || !(row.scope === 'archive' && row.legacyRemoved && row.usage === 'Boş'),
  );
  if (scope === 'closedArchive') return visible.filter((row) => row.scope === 'archive' && row.legacyClosed);
  return visible.filter((row) => row.scope === scope && (scope !== 'archive' || !row.legacyClosed));
}

export function canRemoveLegacyTank(row: TankListRow) {
  return row.scope === 'archive' && !row.inventoryId && !row.legacyRemoved && row.usage === 'Boş';
}

/** Display only: source stock IDs on the sale remain untouched for inventory reconciliation. */
export function saleTankDisplay(item: { tankId?: string; tankName?: string }, tanks: Tank[]) {
  if (!item.tankId) return item.tankName || '';
  const tank = tanks.find((t) => t.id === item.tankId);
  if (tank?.archived && tank.legacyRemoved) return '';
  return item.tankName || tank?.name || '';
}

export function matchesTankSearch(row: TankListRow, query: string) {
  const normalize = (value: string) => value.trim().toLocaleLowerCase('tr-TR');
  const q = normalize(query);
  if (!q) return true;
  if (row.physicalSections?.some((part) => matchesTankSearch(part, query))) return true;
  // A complete tank number is an exact search: D2 must not accidentally target D20.
  const fields = [row.code, row.name, row.roomName || ''].map(normalize);
  if (/^[a-z]+\d+(?:\s*[/.-]\s*[a-z0-9]+)?$/.test(q)) return fields.slice(0, 2).includes(q);
  // The historical physical code is deliberately not a search alias in the live plan.
  return fields.some((value) => value.includes(q));
}

export function tankListSummary(rows: TankListRow[], published?: Published) {
  const current = rowsForTankScope(rows, 'current');
  const mapped = new Set(current.map((row) => row.tankId));
  const physical = published ? new Set(published.plan.tanks.map((p) => p.id)) : mapped;
  return {
    physical: physical.size,
    sections: current.length,
    missing: [...physical].filter((id) => !mapped.has(id)).length,
    empty: current.filter((row) => row.usage === 'Boş').length,
    occupied: current.filter((row) => row.usage !== 'Boş' && row.usage !== 'Konum belirsiz').length,
    uncertain: current.filter((row) => row.usage === 'Konum belirsiz').length,
  };
}

export type PhysicalOccupancy = 'empty' | 'partial' | 'full' | 'uncertain' | 'inactive';
export function physicalOccupancy(parts: TankListRow[]): PhysicalOccupancy {
  if (!parts.length) return 'uncertain';
  if (parts.every((p) => !p.isActive)) return 'inactive';
  if (parts.some((p) => !p.isActive || p.usage === 'Konum belirsiz')) return 'uncertain';
  if (parts.every((p) => p.usage === 'Boş')) return 'empty';
  if (parts.every((p) => p.usage !== 'Boş')) return 'full';
  return 'partial';
}

export function physicalTankRows(rows: TankListRow[]) {
  const groups = new Map<string, TankListRow[]>();
  for (const row of rowsForTankScope(rows, 'current')) {
    const parts = groups.get(row.tankId) || [];
    parts.push(row);
    groups.set(row.tankId, parts);
  }
  return [...groups.values()].map((parts): TankListRow => {
    const first = parts[0];
    const code = parts.length === 1 ? first.code : parts.map((p) => p.code).join(' / ');
    return {
      ...first,
      code,
      name: code,
      physicalSections: parts,
      id: first.slot ? JSON.stringify([first.tankId, 'physical']) : first.id,
    };
  });
}
export function sectionOccupancy(row: TankListRow): 'empty' | 'full' | 'uncertain' | 'inactive' {
  return !row.isActive
    ? 'inactive'
    : row.usage === 'Boş'
      ? 'empty'
      : row.usage === 'Konum belirsiz'
        ? 'uncertain'
        : 'full';
}

export function roomTankAnalysis(rows: TankListRow[], published?: Published) {
  const physical = physicalTankRows(rows);
  const groups = new Map<
    string,
    {
      id: string;
      name: string;
      floor: string;
      physical: number;
      split: number;
      empty: number;
      partial: number;
      full: number;
      uncertain: number;
      inactive: number;
      missing: number;
      sections: number;
      emptySections: number;
      occupiedSections: number;
      uncertainSections: number;
      inactiveSections: number;
    }
  >();
  const get = (id: string, name: string, floor: string) => {
    if (!groups.has(id))
      groups.set(id, {
        id,
        name,
        floor,
        physical: 0,
        split: 0,
        empty: 0,
        partial: 0,
        full: 0,
        uncertain: 0,
        inactive: 0,
        missing: 0,
        sections: 0,
        emptySections: 0,
        occupiedSections: 0,
        uncertainSections: 0,
        inactiveSections: 0,
      });
    return groups.get(id)!;
  };
  for (const row of physical) {
    const room = get(row.roomId || '', row.roomName || 'Oda belirtilmemiş', row.floorName || '');
    const parts = row.physicalSections!;
    room.physical++;
    room[physicalOccupancy(parts)]++;
    if (parts.length > 1) room.split++;
    for (const part of parts) {
      room.sections++;
      const state = sectionOccupancy(part);
      if (state === 'empty') room.emptySections++;
      else if (state === 'full') room.occupiedSections++;
      else if (state === 'inactive') room.inactiveSections++;
      else room.uncertainSections++;
    }
  }
  const mapped = new Set(physical.map((r) => r.tankId));
  const seen = new Set<string>();
  for (const p of published?.plan.tanks || []) {
    if (mapped.has(p.id) || seen.has(p.id)) continue;
    seen.add(p.id);
    const rack = published?.plan.racks.find((r) => r.id === p.rackId);
    const room = published?.plan.rooms.find((r) => r.id === rack?.roomId);
    const floor = published?.plan.floors?.find((f) => f.id === room?.floorId);
    const entry = get(room?.id || '', room?.name || 'Oda belirtilmemiş', floor?.name || '');
    entry.physical++;
    entry.missing++;
  }
  return [...groups.values()].sort(
    (a, b) => a.floor.localeCompare(b.floor, 'tr') || a.name.localeCompare(b.name, 'tr'),
  );
}

