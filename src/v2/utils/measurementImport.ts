import type { Plan, Placement, Point } from '../types/layout';
const object = (v: unknown, label: string): Record<string, unknown> => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw Error(label + ' nesne olmalı.');
  return v as Record<string, unknown>;
};
const list = (v: unknown, label: string): unknown[] => {
  if (!Array.isArray(v)) throw Error(label + ' listesi eksik veya geçersiz.');
  return v;
};
const positive = (v: unknown, fallback: number, label: string) => {
  if (v == null) return fallback;
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) throw Error(label + ' pozitif sayı olmalı.');
  return v;
};
const rect = (w: number, d: number): Point[] => [
  { x: 0, z: 0 },
  { x: w, z: 0 },
  { x: w, z: d },
  { x: 0, z: d },
];
// This is an inventory-to-preview adapter. All positions/room outlines are temporary,
// not a reconstruction of physical room adjacency or the text sketch directions.
export function measurementImport(raw: unknown): Plan | null {
  const root = object(raw, 'JSON');
  if (root.rooms !== undefined || root.racks !== undefined || root.tanks !== undefined) return null;
  const floors = list(root.floors, 'Kat');
  if (!floors.some((f) => object(f, 'Kat').rooms !== undefined)) return null;
  if (root.unit !== undefined && root.unit !== 'cm') throw Error('Ölçü envanteri cm biriminde olmalı.');
  const plan: Plan = {
    floors: [],
    rooms: [],
    racks: [],
    tanks: [],
    counters: {},
    importNotes: [
      'Geçici yerleşim: oda sınırları, set konumları ve yönleri gerçek kroki değildir. Kapılar/bağlantılar oluşturulmadı. Setleri sürükleyerek ve döndürerek yerleştir.',
      'Eksik tank ölçüleri yalnız çizim için 60 × 40 × 30 cm ile temsil edilir; bu tankların litre hesabı ölçü teyidine kadar kapalıdır.',
      'Bölme adedi korunur; bölme payları eşit kabul edilir. Gerçek bölme genişlikleri ayrıca düzenlenmelidir.',
    ],
  };
  const sourceIds = new Set<string>();
  let roomIndex = 0,
    rackIndex = 0,
    tankIndex = 0;
  const sourceId = (v: unknown, label: string) => {
    if (typeof v !== 'string' || !v || v.length > 120 || sourceIds.has(v))
      throw Error(label + ' kimliği eksik veya tekrarlı.');
    sourceIds.add(v);
    return v;
  };
  for (const [fi, rawFloor] of floors.entries()) {
    const f = object(rawFloor, 'Kat'),
      floorId = 'import-floor-' + fi;
    let roomLeft = 100,
      maxDepth = 500;
    for (const rawRoom of list(f.rooms, 'Oda')) {
      const r = object(rawRoom, 'Oda'),
        roomId = 'import-room-' + roomIndex++;
      const built: { rack: Plan['racks'][number]; tanks: Placement[] }[] = [];
      for (const rawZone of list(r.zones, 'Bölge')) {
        const z = object(rawZone, 'Bölge');
        const prefix = typeof z.id === 'string' && /^[A-Za-z]{1,8}$/.test(z.id) ? z.id.toUpperCase() : 'E';
        for (const rawRack of list(z.racks, 'Set')) {
          const s = object(rawRack, 'Set'),
            sid = sourceId(s.id, 'Set'),
            rackId = 'import-rack-' + rackIndex++;
          const tanks: Placement[] = [],
            heights: number[] = [];
          let shelfHeight = 45,
            maxWidth = 1,
            maxD = 1;
          const levels = list(s.levels, sid + ' raf');
          for (const [li, rawLevel] of levels.entries()) {
            const l = object(rawLevel, 'Raf');
            if (l.level !== li + 1) throw Error(sid + ': raflar alttan üste 1, 2, 3 şeklinde olmalı.');
            heights.push(shelfHeight);
            let left = 0,
              maxH = 30;
            for (const rawTank of list(l.tanks, sid + ' akvaryum')) {
              const t = object(rawTank, 'Akvaryum'),
                tid = sourceId(t.id, 'Akvaryum');
              const missing: ('w' | 'd' | 'h')[] = [];
              const dimension = (key: 'w' | 'd' | 'h', field: string, fallback: number) => {
                if (t[field] == null) missing.push(key);
                return positive(t[field], fallback, tid + ' ' + field);
              };
              const w = dimension('w', 'widthCm', 60),
                d = dimension('d', 'depthCm', 40),
                h = dimension('h', 'heightCm', 30);
              const count = positive(t.compartments, 1, tid + ' bölme');
              if (!Number.isSafeInteger(count) || count > 20) throw Error(tid + ': bölme adedi 1–20 olmalı.');
              const status = ['confirmed', 'sketch', 'estimate', 'unknown'].includes(String(t.sizeSource))
                ? (t.sizeSource as Placement['measurementStatus'])
                : 'unknown';
              tanks.push({
                id: 'import-tank-' + tankIndex++,
                rackId,
                code: tid,
                sourceCode: tid,
                measurementStatus: status,
                ...(missing.length ? { provisionalDimensions: missing } : {}),
                initialCompartments: count,
                x: left,
                z: 0,
                angle: 0,
                w,
                d,
                h,
                level: li,
              });
              left += w;
              maxD = Math.max(maxD, d);
              maxH = Math.max(maxH, h);
            }
            maxWidth = Math.max(maxWidth, left);
            shelfHeight += maxH + positive(root.defaultGapAboveTankCm, 20, 'Raf boşluğu');
          }
          const w = Math.max(positive(s.widthCm, maxWidth, sid + ' en'), maxWidth);
          const d = Math.max(positive(s.depthCm, maxD, sid + ' derinlik'), maxD);
          built.push({
            rack: {
              id: rackId,
              name: (sid + (s.location ? ' · ' + String(s.location) : '')).slice(0, 80),
              roomId,
              prefix,
              w,
              d,
              x: 0,
              z: 0,
              angle: 0,
              material: 'metal',
              sump: false,
              shelfHeights: heights,
            },
            tanks,
          });
        }
      }
      const cellW = Math.max(200, ...built.map((b) => b.rack.w)) + 100;
      const cellD = Math.max(100, ...built.map((b) => b.rack.d)) + 100;
      const columns = Math.min(3, Math.max(1, built.length));
      const width = columns * cellW + 200,
        depth = Math.max(400, Math.ceil(built.length / columns) * cellD + 200);
      let roomHeight = 270;
      for (const [i, b] of built.entries()) {
        b.rack.x = 100 + (i % columns) * cellW + b.rack.w / 2;
        b.rack.z = 100 + Math.floor(i / columns) * cellD + b.rack.d / 2;
        roomHeight = Math.max(roomHeight, ...b.tanks.map((t) => b.rack.shelfHeights[t.level] + t.h + 20));
        plan.racks.push(b.rack);
        plan.tanks.push(...b.tanks);
      }
      plan.rooms.push({
        id: roomId,
        name: String(r.name || 'Oda'),
        floorId,
        x: roomLeft,
        z: 100,
        angle: 0,
        h: roomHeight,
        kind: 'room',
        outline: rect(width, depth),
        doors: [],
      });
      roomLeft += width + 100;
      maxDepth = Math.max(maxDepth, depth + 200);
    }
    plan.floors.push({ id: floorId, name: String(f.name || 'Kat'), outline: rect(roomLeft, maxDepth) });
  }
  const missing = plan.tanks.filter((t) => t.provisionalDimensions?.length);
  plan.importNotes!.push(
    `${plan.tanks.length} fiziksel akvaryum; ${missing.length} tankta eksik ölçü: ${missing.map((t) => t.sourceCode).join(', ') || 'yok'}.`,
  );
  return plan;
}
