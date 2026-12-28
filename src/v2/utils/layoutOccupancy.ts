import type { Placement, Rack } from '../types/layout';
import type { BreedingPair } from '../types/breeding';
import type { Tank, TankStock } from '../types/tank';
import { isTrial, trialAge } from './breeding';
import { partitions, portion, gradeLabel } from './partitions';

export function pairOccupancy(pairs: BreedingPair[]): TankStock[] {
  return pairs
    .filter((p) => p.isActive && p.tankId)
    .map((p) => ({
      id: 'pair:' + p.id,
      tankId: p.tankId!,
      sectionId: p.sectionId || 'main',
      fishTypeId: p.maleFishId,
      fishTypeName: p.maleFishName === p.femaleFishName ? p.maleFishName : p.maleFishName + ' / ' + p.femaleFishName,
      quantity: 2,
      grade: isTrial(p) ? 'Deneme ' + trialAge(p) + '/40' : 'Çift',
      purpose: 'breeding',
    }));
}
export function displayGroup(s: TankStock) {
  const grade = gradeLabel(s.grade) || { small: 'Küçük', medium: 'Orta', large: 'Büyük' }[s.size || 'medium'];
  const type =
    s.purpose === 'breeding' && !s.id?.startsWith('pair:')
      ? s.colony
        ? grade + ' · koloni'
        : grade === 'Damızlık'
          ? grade
          : grade + ' · damızlık'
      : grade;
  return (s.fishTypeName || 'Tür bilinmiyor') + ' · ' + portion(s) + ' · ' + type;
}
// Sampling conveys relative density without rendering hundreds of meshes. Exact count always remains in the label.
export function displayFishCount(s: Pick<TankStock, 'quantity' | 'unknown'>, groupCount = 1, sectionBudget = 30) {
  if (s.unknown) return 1;
  if (s.quantity <= 0) return 0;
  const n =
    s.quantity <= 12 ? s.quantity : s.quantity <= 40 ? 14 : s.quantity <= 100 ? 18 : s.quantity <= 200 ? 23 : 30;
  return Math.min(s.quantity, n, Math.max(1, Math.floor(sectionBudget / Math.max(1, groupCount))));
}
export function rackOccupancy(tanks: Tank[], rows: TankStock[]) {
  let total = 0,
    occupied = 0,
    pairs = 0,
    brood = 0;
  for (const tank of tanks) {
    for (const part of partitions(tank)) {
      total++;
      const groups = rows.filter(
        (s) => s.tankId === tank.id && part.slots.includes(s.sectionId || 'main') && (s.quantity > 0 || s.unknown),
      );
      if (groups.length) occupied++;
      pairs += groups.filter((s) => s.id?.startsWith('pair:')).length;
      brood += groups.filter((s) => s.purpose === 'breeding' && !s.id?.startsWith('pair:')).length;
    }
  }
  return { total, occupied, pairs, brood };
}

export function displaySizeFactor(s: Pick<TankStock, 'grade' | 'size' | 'purpose'>) {
  if (s.grade?.startsWith('Çift')) return 1.5;
  const byGrade: Record<string, number> = {
    Damızlık: 1.5,
    'Damızlık altı': 1.2,
    'Satış üstü': 1,
    Satış: 0.72,
    'Satış altı': 0.58,
    'Satış altının altı': 0.48,
    Sırtlanmış: 0.44,
    'Piç üstü': 0.39,
    Piç: 0.31,
    Yavru: 0.26,
  };
  return (
    (s.grade && byGrade[s.grade]) ||
    (s.purpose === 'breeding' ? 1.5 : s.size === 'small' ? 0.7 : s.size === 'large' ? 1.2 : 1)
  );
}

// Fish size represents the grade in physical centimetres, not a percentage of its compartment.
// Clamp only to available glass/water space and retain the sprite's native proportions.
export function displayFishDimensions(factor: number, aspect: number, width: number, height: number, depth: number) {
  const w = Math.min(14 * factor, width * 0.55, height * 0.42 * aspect, depth * 0.7);
  return { width: w, height: w / aspect };
}

// Stock labels are mounted on the aisle side of the rack, not on recessed tank glass.
// Keep normal depth testing so other racks and walls still occlude the label naturally.
export function rackLabelPlacement(
  rack: Pick<Rack, 'w' | 'd' | 'shelfHeights'>,
  tank: Pick<Placement, 'x' | 'z' | 'w' | 'd' | 'h' | 'angle' | 'level'>,
  offset: number,
  sectionWidth: number,
  textureAspect: number,
) {
  const angle = (tank.angle * Math.PI) / 180;
  const maxWidth = Math.min(sectionWidth * 0.94, tank.h * 2, 100);
  const height = Math.min(tank.h * 0.46, maxWidth * textureAspect);
  // Resize the whole plate instead of vertically compressing multiline text.
  const width = height / textureAspect;
  const cx = tank.x + tank.w / 2 - rack.w / 2;
  const cz = tank.z + tank.d / 2 - rack.d / 2;
  const tankFront = cz + (Math.abs(Math.sin(angle)) * tank.w) / 2 + (Math.abs(Math.cos(angle)) * tank.d) / 2;
  return {
    x: cx + offset * Math.cos(angle),
    y: rack.shelfHeights[tank.level] + height / 2 + 2,
    z: Math.max(rack.d / 2 + 3, tankFront + 1.2),
    width,
    height,
  };
}

// Constrain the entire fish, not only its centre; reduce wave amplitude before gliding into glass.
export function swimAxis(center: number, amplitude: number, wave: number, span: number, halfExtent: number) {
  const limit = Math.max(0, span / 2 - halfExtent - 0.4);
  const origin = Math.max(-limit, Math.min(limit, center));
  return origin + Math.min(amplitude, Math.max(0, limit - Math.abs(origin))) * Math.max(-1, Math.min(1, wave));
}

export type FishMotion = 'swim' | 'bottom' | 'glass';
// A deterministic per-fish seed makes movements independent between compartments, but stable on rerender.
export function fishMotionVariation(key: string, index: number, surface: boolean | 'bottom' = false) {
  let state = 2166136261;
  for (const ch of key + ':' + index) {
    state ^= ch.charCodeAt(0);
    state = Math.imul(state, 16777619);
  }
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const mode: FishMotion = surface === 'bottom' ? 'bottom' : surface ? (next() < 0.46 ? 'glass' : 'bottom') : 'swim';
  const x = next(),
    y = next(),
    z = next(),
    phase = next(),
    route = next(),
    bob = next(),
    duration = next();
  return { mode, x, y, z, phase, route, bob, duration: mode === 'swim' ? 22 + duration * 21 : 75 + duration * 95 };
}

// Compact text layout: use the shared grade only when every group has the same grade.
export function compactStockLabel(rows: TankStock[]) {
  const grades = rows.map((s) => gradeLabel(s.grade) || stockLabelGrade(s));
  const shared = grades.length > 0 && grades.every((g) => g === grades[0]) ? grades[0] : '';
  const summary = rows.length ? shared || 'Karışık grup' : 'Boş';
  const lines = rows.slice(0, rows.length > 3 ? 2 : 3).map((s, i) => ({
    name: (s.fishTypeName || 'Tür bilinmiyor') + (shared ? '' : ' · ' + grades[i]),
    count: portion(s),
  }));
  if (rows.length > 3) lines.push({ name: '+' + (rows.length - 2) + ' grup', count: '' });
  const net = rows.filter((s) => !s.estimated && !s.unknown).reduce((n, s) => n + s.quantity, 0);
  const approx = rows.filter((s) => s.estimated && !s.unknown).reduce((n, s) => n + s.quantity, 0);
  const count =
    [net ? String(net) : '', approx ? '≈' + approx : '', rows.some((s) => s.unknown) ? '?' : '']
      .filter(Boolean)
      .join(' + ') || '0';
  return { summary, count: count + ' adet', lines };
}
function stockLabelGrade(s: TankStock) {
  return { small: 'Küçük', medium: 'Orta', large: 'Büyük' }[s.size || 'medium'];
}
export function compactLabelPlacement(rack: Rack, tank: Placement, offset: number, width: number, upper = false) {
  const pose = rackLabelPlacement(rack, tank, offset, width, 0.2);
  const w = width * 0.96;
  const board = rack.shelfRule?.board ?? 3;
  const height = Math.min(tank.h * (upper ? 0.12 : 0.18), w * (upper ? 0.22 : 0.3), upper ? 5.5 : 8);
  return {
    ...pose,
    width: w,
    height,
    y: rack.shelfHeights[tank.level] + (upper ? tank.h - height / 2 - 0.8 : Math.max(0, (height - board) / 2)),
  };
}

