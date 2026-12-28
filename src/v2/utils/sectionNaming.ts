import type { Plan, Published } from '../types/layout';
import type { Tank } from '../types/tank';
import { locationName, partitions } from './partitions';

export type SectionRename = { tankId: string; sectionId: string; old: string; name: string; version: number };
export function roomTankIds(plan: Plan, roomId: string) {
  const racks = new Set(plan.racks.filter((r) => r.roomId === roomId).map((r) => r.id));
  return plan.tanks
    .filter((t) => racks.has(t.rackId))
    .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }) || a.id.localeCompare(b.id))
    .map((t) => t.id);
}
export function sectionRenamePreview(published: Published, tanks: Tank[], roomId: string, rawPrefix: string) {
  const prefix = rawPrefix.trim().toLocaleUpperCase('tr-TR');
  if (!/^[A-ZÇĞİÖŞÜ]{1,5}$/.test(prefix)) throw Error('1–5 harfli bir önek girin.');
  const current = published.sectionNaming?.[roomId];
  if (Object.entries(published.sectionNaming || {}).some(([id, rule]) => id !== roomId && rule.prefix === prefix))
    throw Error('Bu önek başka bir odanın bölme numaralandırmasında kullanılıyor.');
  if (current && current.prefix !== prefix) throw Error('Mevcut numaraların öneki değiştirilemez.');
  const ids = roomTankIds(published.plan, roomId);
  if (!ids.length) throw Error('Odada akvaryum yok.');
  const byId = new Map(
    tanks.filter((t) => t.isActive && t.inventoryId === published.inventoryId).map((t) => [t.id, t]),
  );
  const reserved = new Set<string>();
  for (const t of byId.values()) {
    for (const part of partitions(t)) {
      if (!ids.includes(t.id!) || part.label) reserved.add(locationName(t, part.id).toLocaleUpperCase('tr-TR'));
    }
  }
  let next = current?.next || 1;
  const rows: SectionRename[] = [];
  for (const id of ids) {
    const t = byId.get(id);
    if (!t) throw Error('Güncel akvaryumlar okunamadı. Tekrar deneyin.');
    for (const part of partitions(t)) {
      const old = locationName(t, part.id);
      let name = part.label;
      if (!name) {
        while (reserved.has(prefix + next)) next++;
        name = prefix + next++;
        reserved.add(name);
      }
      rows.push({ tankId: id, sectionId: part.id, old, name, version: t.partitionVersion || 0 });
    }
  }
  // Future allocations must not collide with any already-visible code of this prefix.
  for (const name of reserved) {
    if (name.startsWith(prefix) && /^\d+$/.test(name.slice(prefix.length)))
      next = Math.max(next, Number(name.slice(prefix.length)) + 1);
  }
  return { rows, prefix, next };
}

