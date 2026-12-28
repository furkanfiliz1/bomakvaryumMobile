import type { Plan, Published, Rack, TankNumberGroup } from '../types/layout';
import type { Tank } from '../types/tank';
import { locationName, partitions } from './partitions';
import type { SectionRename } from './sectionNaming';

export type GroupSelection = { rackIds: string[]; prefix: string; name: string };
const upper = (v: string) => v.trim().toLocaleUpperCase('tr-TR');
const natural = (a: string, b: string) => a.localeCompare(b, 'tr', { numeric: true }) || a.localeCompare(b);
// Imported FY racks can have FF as their original physical tank prefix.
export function rackDefaultPrefix(rack: Rack) {
  const named = /^([A-ZÇĞİÖŞÜ]+)\s*\d+$/i.exec(upper(rack.name || ''));
  return named?.[1] || upper(rack.prefix || rack.name.replace(/\d+$/, ''));
}
export function rackGroup(groups: TankNumberGroup[], rack?: Rack) {
  return (
    rack &&
    (groups.find((g) => g.rackIds.includes(rack.id)) || groups.find((g) => g.prefix === rackDefaultPrefix(rack)))
  );
}
export function groupPreview(published: Published, tanks: Tank[], selection?: GroupSelection) {
  const plan = published.plan;
  const prior = published.tankGrouping?.groups || [];
  const groups: TankNumberGroup[] = prior.map((g) => ({
    ...g,
    rackIds: g.rackIds.filter((id) => plan.racks.some((r) => r.id === id)),
  }));
  const groupFor = (prefix: string, name = prefix) => {
    let g = groups.find((x) => x.prefix === prefix);
    if (!g) {
      g = { prefix, name, next: 1, rackIds: [] };
      groups.push(g);
    }
    return g;
  };
  for (const rack of plan.racks) {
    const prefix = rackDefaultPrefix(rack);
    if (!groups.some((g) => g.rackIds.includes(rack.id))) groupFor(prefix).rackIds.push(rack.id);
  }
  if (selection) {
    const prefix = upper(selection.prefix);
    const name = selection.name.trim();
    if (!/^[A-ZÇĞİÖŞÜ]{1,5}$/.test(prefix) || !name || name.length > 60)
      throw Error('Grup adı ve 1–5 harfli önek girin.');
    if (!selection.rackIds.length || selection.rackIds.some((id) => !plan.racks.some((r) => r.id === id)))
      throw Error('Geçerli setleri seçin.');
    const target = groupFor(prefix, name);
    // Do not silently repurpose the prefix of another physical group.
    if (target.rackIds.some((id) => !selection.rackIds.includes(id)) && target.name !== name)
      throw Error('Bu önek başka bir grupta kullanılıyor. Başka önek seçin veya mevcut grup adını kullanın.');
    target.name = name;
    for (const g of groups) g.rackIds = g.rackIds.filter((id) => !selection.rackIds.includes(id));
    target.rackIds.push(...selection.rackIds);
  }
  if (groups.some((g) => !/^[A-ZÇĞİÖŞÜ]{1,5}$/.test(g.prefix))) throw Error('Set öneki geçersiz.');
  const active = tanks.filter((t) => t.isActive && t.inventoryId === published.inventoryId);
  const byId = new Map(active.map((t) => [t.id, t]));
  const inPlan = new Set(plan.tanks.map((t) => t.id));
  const reserved = new Set<string>();
  for (const t of active.filter((t) => !inPlan.has(t.id!))) {
    for (const part of partitions(t)) reserved.add(upper(locationName(t, part.id)));
  }
  const rows: SectionRename[] = [];
  // On the first explicit application, all physical groups are compactly numbered.
  // Later regrouping keeps all unchanged group labels and never reuses a retired number.
  const sortedRacks = [...plan.racks].sort((a, b) => natural(a.name, b.name) || natural(a.id, b.id));
  const entries = sortedRacks.flatMap((r) =>
    plan.tanks
      .filter((t) => t.rackId === r.id)
      .sort((a, b) => a.level - b.level || a.x - b.x || natural(a.code, b.code))
      .flatMap((p) => {
        const t = byId.get(p.id);
        if (!t) throw Error('Güncel akvaryumlar okunamadı. Tekrar deneyin.');
        const group = groups.find((g) => g.rackIds.includes(r.id))!;
        const prev = rackGroup(prior, r);
        return partitions(t).map((part) => ({
          t,
          part,
          group,
          keep:
            !!prev &&
            prev.prefix === group.prefix &&
            !!part.label &&
            new RegExp('^' + group.prefix + '[0-9]+$').test(part.label),
        }));
      }),
  );
  for (const { part, keep, group } of entries)
    if (keep) {
      const label = upper(part.label!);
      if (reserved.has(label)) throw Error('Mevcut akvaryum numarası çakışıyor: ' + label);
      reserved.add(label);
      group.next = Math.max(group.next, Number(label.slice(group.prefix.length)) + 1);
    }
  for (const { t, part, group, keep } of entries) {
    while (!keep && reserved.has(group.prefix + group.next)) group.next++;
    const name = keep ? part.label! : group.prefix + group.next++;
    reserved.add(upper(name));
    rows.push({
      tankId: t.id!,
      sectionId: part.id,
      old: locationName(t, part.id),
      name,
      version: t.partitionVersion || 0,
    });
  }
  // Maintain the high-water mark even for groups temporarily without racks.
  for (const g of groups)
    for (const label of reserved) {
      if (label.startsWith(g.prefix) && /^\d+$/.test(label.slice(g.prefix.length)))
        g.next = Math.max(g.next, Number(label.slice(g.prefix.length)) + 1);
    }
  return { rows, grouping: { version: (published.tankGrouping?.version || 0) + 1, groups } };
}

export function groupingSummary(plan: Plan, groups: TankNumberGroup[]) {
  return groups
    .filter((g) => g.rackIds.length)
    .map((g) => ({ ...g, tanks: plan.tanks.filter((t) => g.rackIds.includes(t.rackId)).length }));
}

// Rack geometry retains its original physical name. A reassigned rack shows its actual
// numbered compartments, not a second competing tank number or a stale physical prefix.
export function groupedRackLabels(
  plan: Plan,
  tanks: Tank[],
  grouping?: Published['tankGrouping'],
): Record<string, string> {
  if (!grouping) return {};
  const byId = new Map(tanks.map((t) => [t.id, t]));
  const labels: Record<string, string> = {};
  for (const rack of plan.racks) {
    const group = grouping.groups.find((g) => g.rackIds.includes(rack.id));
    if (!group || group.prefix === rackDefaultPrefix(rack)) continue;
    const numbers = [
      ...new Set(
        plan.tanks
          .filter((p) => p.rackId === rack.id)
          .flatMap((p) => {
            const t = byId.get(p.id);
            if (!t) return [];
            return partitions(t).flatMap((part) => {
              const label = part.label || '';
              return label.startsWith(group.prefix) && /^\d+$/.test(label.slice(group.prefix.length))
                ? [Number(label.slice(group.prefix.length))]
                : [];
            });
          }),
      ),
    ].sort((a, b) => a - b);
    if (!numbers.length) {
      labels[rack.id] = group.prefix + ' set';
      continue;
    }
    let end = 0;
    while (end + 1 < numbers.length && numbers[end + 1] === numbers[end] + 1) end++;
    const first = group.prefix + numbers[0] + (end ? '–' + numbers[end] : '');
    // A later split can introduce a nonconsecutive number. Never imply the missing
    // numbers belong to this rack; keep the initial consecutive range and count extras.
    labels[rack.id] = first + (end + 1 < numbers.length ? ' +' + (numbers.length - end - 1) : '');
  }
  return labels;
}

