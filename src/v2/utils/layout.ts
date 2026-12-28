function copyGeometry<T>(value:T):T{return JSON.parse(JSON.stringify(value)) as T}
import { refreshShelves, validateShelfRule } from './shelves';
import { measurementImport } from './measurementImport';
import type { Door, Floor, Plan, Point, Rack, Room, Zone, Placement } from '../types/layout';
export const areas: Record<Zone, string> = {
  room: 'Oda',
  corridor: 'Geçiş / koridor',
  pool: 'Havuz',
  storage: 'Malzeme rafı',
  void: 'Boş alan',
  stairs: 'Merdiven',
};
// Firestore map property order is not meaningful when comparing recovered drafts.
export function samePlan(a: Plan, b: Plan) {
  const canonical = (p: Plan) =>
    JSON.stringify(p, (_key, value) =>
      value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(
            Object.keys(value)
              .sort()
              .map((key) => [key, value[key]]),
          )
        : value,
    );
  return canonical(a) === canonical(b);
}
export const emptyPlan = (): Plan => ({ floors: [], rooms: [], racks: [], tanks: [], counters: {} });
export const rectangle = (w: number, d: number) => [
  { x: 0, z: 0 },
  { x: w, z: 0 },
  { x: w, z: d },
  { x: 0, z: d },
];
export function extent(pts: Point[]) {
  if (!pts.length) pts = rectangle(100, 100);
  const x = Math.min(...pts.map((p) => p.x)),
    z = Math.min(...pts.map((p) => p.z));
  return { x, z, w: Math.max(...pts.map((p) => p.x)) - x, d: Math.max(...pts.map((p) => p.z)) - z };
}
export function local(p: Point, r: Room, reverse = false) {
  const a = ((r.angle * Math.PI) / 180) * (reverse ? -1 : 1),
    x = p.x - (reverse ? r.x : 0),
    z = p.z - (reverse ? r.z : 0);
  return {
    x: x * Math.cos(a) - z * Math.sin(a) + (reverse ? 0 : r.x),
    z: x * Math.sin(a) + z * Math.cos(a) + (reverse ? 0 : r.z),
  };
}
export function edge(points: Point[], i: number) {
  const a = points[i],
    b = points[(i + 1) % points.length];
  if (!a || !b) throw Error('Kapının duvarını yeniden seçin.');
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  return {
    a,
    b,
    length,
    at: (cm: number) => ({ x: a.x + ((b.x - a.x) * cm) / length, z: a.z + ((b.z - a.z) * cm) / length }),
  };
}
export function wallSegments(r: Room) {
  return r.outline.flatMap((_, i) => {
    const { at, length } = edge(r.outline, i);
    let pos = 0;
    const segments: { from: Point; to: Point; door?: Door }[] = [];
    for (const door of r.doors.filter((d) => d.edge === i).sort((a, b) => a.start - b.start)) {
      if (door.start > pos) segments.push({ from: at(pos), to: at(door.start) });
      segments.push({ from: at(door.start), to: at(door.start + door.width), door });
      pos = door.start + door.width;
    }
    if (pos < length) segments.push({ from: at(pos), to: at(length) });
    return segments;
  });
}
export function checkDoors(r: Room) {
  for (const door of r.doors) {
    const { length } = edge(r.outline, door.edge);
    if (
      !Number.isFinite(door.start) ||
      !Number.isFinite(door.width) ||
      door.width < 1 ||
      door.start < 0 ||
      door.start + door.width > length + 1e-6
    )
      throw Error('Kapı duvarın sınırları içinde olmalı.');
    if (
      r.doors.some(
        (d) =>
          d !== door && d.edge === door.edge && d.start < door.start + door.width && door.start < d.start + d.width,
      )
    )
      throw Error('İki kapı çakışıyor.');
  }
}
export function checkOutline(pts: Point[]) {
  if (pts.length < 3 || pts.length > 100) throw Error('3–100 köşe gerekli.');
  let area = 0;
  const cross = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
  pts.forEach((p, i) => {
    const { a, b, length } = edge(pts, i);
    if (!Number.isFinite(p.x) || !Number.isFinite(p.z) || Math.max(Math.abs(p.x), Math.abs(p.z)) > 50000 || length < 1)
      throw Error('Geçersiz veya tekrarlı köşe.');
    area += a.x * b.z - a.z * b.x;
    for (let j = i + 2; j < pts.length; j++) {
      if (i === 0 && j === pts.length - 1) continue;
      const { a: c, b: d } = edge(pts, j);
      if (
        cross(a, b, c) * cross(a, b, d) <= 0 &&
        cross(c, d, a) * cross(c, d, b) <= 0 &&
        Math.max(Math.min(a.x, b.x), Math.min(c.x, d.x)) <= Math.min(Math.max(a.x, b.x), Math.max(c.x, d.x)) &&
        Math.max(Math.min(a.z, b.z), Math.min(c.z, d.z)) <= Math.min(Math.max(a.z, b.z), Math.max(c.z, d.z))
      )
        throw Error('Duvarlar birbirini kesemez.');
    }
  });
  if (Math.abs(area) < 200) throw Error('Alan çok küçük.');
}
// Keep door-to-wall references stable when changing polygon topology.
export function editOutlineCorner(area: Floor | Room, index: number, point?: Point) {
  const count = area.outline.length,
    previous = (index + count - 1) % count;
  if (!Number.isInteger(index) || index < 0 || index >= count) throw Error('Önce bir köşe seçin.');
  if (!point && count <= 3) throw Error('En az üç köşe gerekli.');
  if (point && count >= 100) throw Error('En fazla 100 köşe eklenebilir.');
  const doors = 'doors' in area ? area.doors : [];
  if (doors.some((d) => d.edge === index || (!point && d.edge === previous)))
    throw Error('Bu duvarda kapı var. Önce kapıyı başka duvara taşıyın.');
  area.outline.splice(point ? index + 1 : index, point ? 0 : 1, ...(point ? [point] : []));
  doors.forEach((d) => {
    if (d.edge > index) d.edge += point ? 1 : -1;
  });
}
export type GeometryKind = 'floor' | 'room' | 'rack' | 'tank';
// Remove geometry only. Published inventory documents, stock and counters remain intact.
export function removeGeometry(plan: Plan, kind: GeometryKind, id: string) {
  const rooms = new Set(
    plan.rooms.filter((r) => (kind === 'floor' ? r.floorId === id : kind === 'room' && r.id === id)).map((r) => r.id),
  );
  const racks = new Set(
    plan.racks.filter((r) => rooms.has(r.roomId) || (kind === 'rack' && r.id === id)).map((r) => r.id),
  );
  const tanks = plan.tanks.filter((t) => racks.has(t.rackId) || (kind === 'tank' && t.id === id));
  return {
    ...plan,
    floors: plan.floors.filter((f) => kind !== 'floor' || f.id !== id),
    rooms: plan.rooms.filter((r) => !rooms.has(r.id)),
    racks: plan.racks.filter((r) => !racks.has(r.id)),
    tanks: plan.tanks.filter((t) => !tanks.includes(t)),
  };
}
export function validatePlan(plan: Plan) {
  if (encodeURIComponent(JSON.stringify(plan)).replace(/%[0-9A-F]{2}/g,"_").length > 680000) throw Error('Plan tek kayıt sınırını aşıyor.');
  for (const n of Object.values(plan.counters))
    if (!Number.isSafeInteger(n) || n < 0 || n > 1000000) throw Error('Geçersiz tank sayacı.');
  const ids = new Set<string>(),
    codes = new Set<string>();
  for (const item of [...plan.floors, ...plan.rooms, ...plan.racks, ...plan.tanks]) {
    if (!/^[a-zA-Z0-9_-]{1,120}$/.test(item.id) || ids.has(item.id)) throw Error('Geçersiz veya tekrarlı kayıt.');
    ids.add(item.id);
    if ('name' in item && (!item.name.trim() || item.name.length > 80)) throw Error('Ad 1–80 karakter olmalı.');
    if ('outline' in item) checkOutline(item.outline);
    if ('angle' in item && [item.x, item.z, item.angle].some((n) => !Number.isFinite(n) || Math.abs(n) > 50000))
      throw Error('Geçersiz konum.');
    if ('w' in item && [item.w, item.d].some((n) => !Number.isFinite(n) || n < 1 || n > 5000))
      throw Error('Ölçüleri kontrol edin.');
    if ('h' in item && (!Number.isFinite(item.h) || item.h < 1 || item.h > 1000))
      throw Error('Yüksekliği kontrol edin.');
  }
  for (const r of plan.rooms) {
    if (!plan.floors.some((f) => f.id === r.floorId) || !Object.hasOwnProperty.call(areas, r.kind))
      throw Error('Geçersiz oda.');
    checkDoors(r);
  }
  for (const r of plan.racks) {
    if (r.shelfRule) validateShelfRule(r.shelfRule);
    if (
      !plan.rooms.some((m) => m.id === r.roomId) ||
      !r.shelfHeights.length ||
      r.shelfHeights.length > 12 ||
      r.shelfHeights.some((h, i) => !Number.isFinite(h) || h < 0 || h > 1000 || (i > 0 && h <= r.shelfHeights[i - 1]))
    )
      throw Error('Setin odasını ve raflarını kontrol edin.');
  }
  for (const t of plan.tanks) {
    if (
      t.initialCompartments != null &&
      (!Number.isSafeInteger(t.initialCompartments) || t.initialCompartments < 1 || t.initialCompartments > 20)
    )
      throw Error('Başlangıç bölme adedi 1–20 olmalı.');
    if (t.provisionalDimensions?.some((key) => !['w', 'd', 'h'].includes(key)))
      throw Error('Geçici ölçü alanı geçersiz.');
    if (t.waterDepthCm != null && (!Number.isFinite(t.waterDepthCm) || t.waterDepthCm <= 0 || t.waterDepthCm > t.h))
      throw Error('Su seviyesi tank yüksekliğini aşamaz.');
    if (t.fishWarningLimit != null && (!Number.isSafeInteger(t.fishWarningLimit) || t.fishWarningLimit < 1))
      throw Error('Adet uyarı eşiğini kontrol edin.');
    const r = plan.racks.find((r) => r.id === t.rackId);
    if (
      !r ||
      !Number.isInteger(t.level) ||
      t.level < 0 ||
      t.level >= r.shelfHeights.length ||
      codes.has(t.code) ||
      !t.code ||
      t.code.length > 24
    )
      throw Error('Tank kodunu veya rafını kontrol edin.');
    codes.add(t.code);
  }
}
export function nextCode(plan: Plan, prefix: string) {
  const p = prefix.trim().toLocaleUpperCase('tr-TR');
  if (!/^[A-ZÇĞİÖŞÜ0-9]{1,12}$/.test(p)) throw Error('Önek 1–12 harf veya rakam olmalı.');
  let n = Number(plan.counters[p] || 0);
  do {
    n++;
  } while (plan.tanks.some((t) => t.code === p + n));
  if (!Number.isSafeInteger(n) || n > 1000000) throw Error('Geçersiz tank sayacı.');
  plan.counters[p] = n;
  return p + n;
}
export function rackRemainingWidth(plan: Plan, rack: Rack, level: number, exclude?: string) {
  return Math.max(
    0,
    rack.w -
      plan.tanks
        .filter((t) => t.rackId === rack.id && t.level === level && t.id !== exclude)
        .reduce((sum, t) => sum + t.w, 0),
  );
}
// Add to an existing gap first. If the free space is fragmented, compact only this shelf.
export function autoPlaceTank(plan: Plan, rack: Rack, tank: Placement) {
  const others = plan.tanks
    .filter((t) => t.id !== tank.id && t.rackId === rack.id && t.level === tank.level)
    .sort((a, b) => a.x - b.x);
  if (tank.w > rackRemainingWidth(plan, rack, tank.level, tank.id) + 1e-6 || tank.d > rack.d + 1e-6)
    throw Error('Akvaryum seçili rafa sığmıyor.');
  let left = 0;
  const valid = others.every((t) => {
    if (t.x < left - 1e-6 || t.x + t.w > rack.w + 1e-6) return false;
    left = t.x + t.w;
    return true;
  });
  let spot: number | undefined;
  if (valid) {
    left = 0;
    for (const t of others) {
      if (t.x - left >= tank.w - 1e-6) {
        spot = left;
        break;
      }
      left = t.x + t.w;
    }
    if (spot === undefined && rack.w - left >= tank.w - 1e-6) spot = left;
  }
  if (spot === undefined) {
    left = 0;
    for (const t of others) {
      t.x = left;
      left += t.w;
    }
    spot = left;
  }
  tank.x = spot;
  tank.z = (rack.d - tank.d) / 2;
}
export function checkRackCapacity(plan: Plan, rack: Rack) {
  const tanks = plan.tanks.filter((t) => t.rackId === rack.id);
  for (const t of tanks) {
    if (t.w > rack.w + 1e-6 || t.d > rack.d + 1e-6)
      throw Error(`${t.code}: tank eni en fazla ${rack.w}, derinliği en fazla ${rack.d} cm olabilir.`);
  }
  for (let level = 0; level < rack.shelfHeights.length; level++) {
    const row = tanks.filter((t) => t.level === level);
    const width = row.reduce((sum, t) => sum + t.w, 0);
    const nextShelf = rack.shelfHeights[level + 1];
    if (
      nextShelf != null &&
      row.some((tank) => rack.shelfHeights[level] + tank.h > nextShelf - (rack.shelfRule?.board ?? 3) + 1e-6)
    )
      throw Error(`${rack.name} · ${level + 1}. raf: akvaryum üst rafa taşıyor.`);
    if (width > rack.w + 1e-6)
      throw Error(`${rack.name} · ${level + 1}. raf: toplam tank eni ${width} cm, en fazla ${rack.w} cm olabilir.`);
  }
}
// Old drafts can still be loaded and corrected; new capacity changes cannot exceed the shelf.
export function checkChangedRackCapacities(before: Plan, after: Plan) {
  const signature = (p: Plan, r: Rack) =>
    JSON.stringify([
      r.w,
      r.d,
      r.shelfHeights,
      r.shelfRule,
      p.rooms?.find((room) => room.id === r.roomId)?.h,
      p.tanks
        .filter((t) => t.rackId === r.id)
        .map((t) => [t.id, t.level, t.w, t.d, t.h])
        .sort((a, b) => String(a[0]).localeCompare(String(b[0]))),
    ]);
  for (const r of after.racks) {
    const previous = before.racks.find((x) => x.id === r.id);
    if (!previous || signature(before, previous) !== signature(after, r)) checkRackCapacity(after, r);
  }
}
export type RackClipboard = { rack: Rack; tanks: Placement[] };
export function captureRack(plan: Plan, rack: Rack): RackClipboard {
  return copyGeometry({ rack, tanks: plan.tanks.filter((t) => t.rackId === rack.id) });
}
export function pasteRack(plan: Plan, clipboard: RackClipboard, room: Room, id: () => string, anchor?: Rack) {
  const { rack: source, tanks } = clipboard;
  const bounds = extent(room.outline);
  const target: Rack = {
    ...copyGeometry(source),
    id: id(),
    roomId: room.id,
    name: source.name.slice(0, 70) + ' kopya',
  };
  const existing = plan.racks.filter((r) => r.roomId === room.id);
  const half = (r: Rack) => {
    const a = (r.angle * Math.PI) / 180,
      c = Math.abs(Math.cos(a)),
      s = Math.abs(Math.sin(a));
    return { x: (r.w * c + r.d * s) / 2, z: (r.w * s + r.d * c) / 2 };
  };
  const h = half(target);
  const near = (r: Rack) => {
    const b = half(r);
    return [
      { x: r.x, z: r.z + b.z + h.z + 10 },
      { x: r.x + b.x + h.x + 10, z: r.z },
      { x: r.x, z: r.z - b.z - h.z - 10 },
      { x: r.x - b.x - h.x - 10, z: r.z },
    ];
  };
  const center = { x: bounds.x + bounds.w / 2, z: bounds.z + bounds.d / 2 };
  const candidates = [...(anchor ? near(anchor) : []), center, ...existing.flatMap(near)];
  const fits = (p: Point) =>
    p.x - h.x >= bounds.x &&
    p.x + h.x <= bounds.x + bounds.w &&
    p.z - h.z >= bounds.z &&
    p.z + h.z <= bounds.z + bounds.d &&
    existing.every((r) => {
      const b = half(r);
      return Math.abs(p.x - r.x) >= h.x + b.x || Math.abs(p.z - r.z) >= h.z + b.z;
    });
  Object.assign(target, candidates.find(fits) || center);
  plan.racks.push(target);
  tanks.forEach((t) => plan.tanks.push({ ...t, id: id(), rackId: target.id, code: nextCode(plan, target.prefix) }));
  checkRackCapacity(plan, target);
  return target.id;
}
export function rackGrid(
  p: Plan,
  r: Rack,
  each: number,
  w: number,
  d: number,
  h: number,
  id: () => string,
  uniform = false,
) {
  if (!Number.isInteger(each) || each < 0 || each > 20) throw Error('Raf başına 0–20 akvaryum girin.');
  const old = p.tanks.filter((t) => t.rackId === r.id);
  const rows = r.shelfHeights.flatMap((_, level) => {
    const prev = old.filter((t) => t.level === level).sort((a, b) => a.x - b.x);
    const row = Array.from({ length: each }, (_, j) => {
      const t = prev[j] || {
        id: id(),
        rackId: r.id,
        code: nextCode(p, r.prefix),
        level,
        x: 0,
        z: 0,
        w,
        d,
        h,
        angle: 0,
      };
      return uniform ? { ...t, w, d, h, angle: 0 } : { ...t };
    });
    const span = row.reduce((s, t) => s + t.w, 0);
    if (span > r.w || row.some((t) => t.d > r.d))
      throw Error('Akvaryumlar sete sığmıyor. Raf başına adedi veya ölçüyü azaltın.');
    const gap = (r.w - span) / (each + 1);
    let left = gap;
    for (const t of row) {
      t.x = left;
      t.z = (r.d - t.d) / 2;
      left += t.w + gap;
    }
    return row;
  });
  p.tanks = [...p.tanks.filter((t) => t.rackId !== r.id), ...rows];
}
// Treat imported ids only as local references. No sample fish or operation data is accepted.
export function importGeometry(
  data: string,
  id: () => string,
  counters: Record<string, number>,
  physicalOrder = false,
): Plan {
  if (data.length > 5000000) throw Error('Yedek çok büyük.');
  let raw: unknown;
  try {
    raw = JSON.parse(data);
  } catch {
    throw Error('Dosya geçerli JSON değil. JSON dosyasını yeniden dışa aktarın.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error('Kroki bir JSON nesnesi olmalı.');
  const normalized = measurementImport(raw);
  const source = normalized || (raw as Record<string, unknown>);
  for (const key of ['floors', 'rooms', 'racks', 'tanks']) {
    if (!Array.isArray((source as Record<string, unknown>)[key]))
      throw Error('Kroki formatı uyumsuz: ' + key + ' listesi eksik.');
  }
  const src = source as unknown as {
    floors: (Floor & { w: number; d: number })[];
    rooms: (Room & { w: number; d: number; doorEdge?: number; doorOffset?: number; door?: number })[];
    racks: Rack[];
    tanks: Placement[];
    importNotes?: string[];
  };
  const p = emptyPlan();
  if (src.importNotes?.length) p.importNotes = src.importNotes.map(String);
  p.counters = { ...counters };
  const map = new Map<string, string>();
  function fresh(key: string) {
    if (!key || map.has(key)) throw Error('Geçersiz geometri kimliği.');
    const value = id();
    map.set(key, value);
    return value;
  }
  const points = (o: { outline: Point[]; w: number; d: number }) =>
    (o.outline || rectangle(o.w, o.d)).map(({ x, z }) => ({ x, z }));
  for (const f of src.floors) p.floors.push({ id: fresh(f.id), name: f.name, outline: points(f) });
  for (const a of src.rooms) {
    const r: Room = {
      id: fresh(a.id),
      floorId: map.get(a.floorId)!,
      name: a.name,
      x: a.x,
      z: a.z,
      angle: a.angle || 0,
      kind: a.kind || 'room',
      h: a.h,
      outline: points(a),
      doors: [],
    };
    if (a.doors?.length) r.doors = a.doors.map(({ edge, start, width }) => ({ id: id(), edge, start, width }));
    else if (a.door && ['room', 'corridor'].includes(r.kind)) {
      const i = a.doorEdge ?? 2,
        l = edge(r.outline, i).length,
        width = Math.min(a.door, l);
      r.doors.push({
        id: id(),
        edge: i,
        width,
        start: Math.max(0, Math.min(l - width, l * (a.doorOffset ?? 0.5) - width / 2)),
      });
    }
    p.rooms.push(r);
  }
  for (const a of src.racks)
    p.racks.push({
      id: fresh(a.id),
      name: a.name,
      roomId: map.get(a.roomId)!,
      prefix: a.prefix || 'E',
      w: a.w,
      d: a.d,
      x: a.x,
      z: a.z,
      angle: a.angle || 0,
      material: a.material === 'wood' ? 'wood' : 'metal',
      sump: !!a.sump,
      shelfHeights: a.shelfHeights.map(Number),
      ...(a.shelfRule
        ? {
            shelfRule: {
              leg: a.shelfRule.leg,
              board: a.shelfRule.board,
              gap: a.shelfRule.gap,
              empty: a.shelfRule.empty,
            },
          }
        : {}),
    });
  if (physicalOrder) {
    const order = new Map(src.racks.map((rack, index) => [rack.id, index]));
    src.tanks.sort((a, b) => order.get(a.rackId)! - order.get(b.rackId)! || a.level - b.level || a.x - b.x);
  }
  for (const a of src.tanks) {
    const rack = p.racks.find((r) => r.id === map.get(a.rackId));
    if (!rack) throw Error('Set bulunamadı.');
    p.tanks.push({
      id: fresh(a.id),
      rackId: rack.id,
      code: nextCode(p, rack.prefix),
      x: a.x,
      z: a.z,
      angle: a.angle || 0,
      w: a.w,
      h: a.h,
      d: a.d,
      level: a.level,
      ...(a.sourceCode ? { sourceCode: a.sourceCode } : {}),
      ...(a.measurementStatus ? { measurementStatus: a.measurementStatus } : {}),
      ...(a.provisionalDimensions?.length ? { provisionalDimensions: [...a.provisionalDimensions] } : {}),
      ...(a.initialCompartments ? { initialCompartments: a.initialCompartments } : {}),
      ...(a.waterDepthCm != null ? { waterDepthCm: a.waterDepthCm } : {}),
      ...(a.fishWarningLimit != null ? { fishWarningLimit: a.fishWarningLimit } : {}),
    });
  }
  refreshShelves(p);
  validatePlan(p);
  return p;
}

// Copy geometry only. Stock, sales and production links stay on the original tank IDs.
export function duplicateFloor(plan: Plan, floorId: string, id: () => string) {
  const floor = plan.floors.find((item) => item.id === floorId);
  if (!floor) throw Error('Kat bulunamadı.');
  const target = id();
  const base = floor.name.slice(0, 64);
  let name = base + ' kopya';
  for (let n = 2; plan.floors.some((item) => item.name === name); n++) name = base + ' kopya ' + n;
  plan.floors.push({ ...copyGeometry(floor), name, id: target });
  for (const room of plan.rooms.filter((item) => item.floorId === floorId)) {
    const roomId = id();
    plan.rooms.push({
      ...copyGeometry(room),
      id: roomId,
      floorId: target,
      doors: room.doors.map((door) => ({ ...door, id: id() })),
    });
    for (const rack of plan.racks.filter((item) => item.roomId === room.id)) {
      const rackId = id();
      plan.racks.push({ ...copyGeometry(rack), roomId, id: rackId });
      for (const tank of plan.tanks.filter((item) => item.rackId === rack.id)) {
        const copy = copyGeometry(tank);
        delete copy.sourceCode;
        plan.tanks.push({ ...copy, rackId, id: id(), code: nextCode(plan, rack.prefix) });
      }
    }
  }
  return target;
}

export function appendShelf(plan: Plan, rackId: string, id: () => string, sourceLevel?: number) {
  const rack = plan.racks.find((item) => item.id === rackId);
  if (!rack) throw Error('Set bulunamadı.');
  const level = rack.shelfHeights.length;
  if (level >= 12) throw Error('Bir sette en fazla 12 raf olabilir.');
  const tanks = plan.tanks.filter((tank) => tank.rackId === rackId);
  const top = rack.shelfHeights[level - 1];
  const lastHeight = Math.max(0, ...tanks.filter((t) => t.level === level - 1).map((t) => t.h));
  const step = level > 1 ? top - rack.shelfHeights[level - 2] : 0;
  // Manual racks keep their last pitch if the current top tank fits.
  rack.shelfHeights.push(top + (step >= lastHeight + 3 ? step : (lastHeight || 50) + 23));
  for (const tank of tanks.filter((item) => item.level === sourceLevel)) {
    const copy = copyGeometry(tank);
    delete copy.sourceCode;
    plan.tanks.push({ ...copy, id: id(), level, code: nextCode(plan, rack.prefix) });
  }
  refreshShelves(plan);
}

