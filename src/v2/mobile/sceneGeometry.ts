import type { Placement, Rack } from '../types/layout';
export type P3 = { x: number; y: number; z: number };
export type Camera = {
  x: number;
  z: number;
  yaw: number;
  zoom: number;
  eye: number;
  mode: 'overview' | 'walk';
};
export const NEAR = 12;
export function rotate(x: number, z: number, degrees: number) {
  const a = (degrees * Math.PI) / 180;
  return {
    x: x * Math.cos(a) - z * Math.sin(a),
    z: x * Math.sin(a) + z * Math.cos(a),
  };
}
export function tankCorners(t: Placement, r: Rack): P3[] {
  const center = rotate(
    t.x + t.w / 2 - r.w / 2,
    t.z + t.d / 2 - r.d / 2,
    r.angle,
  );
  const y = r.shelfHeights[t.level] || 0;
  return [0, t.h].flatMap((h) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([x, z]) => {
      const p = rotate((x * t.w) / 2, (z * t.d) / 2, r.angle + t.angle);
      return { x: r.x + center.x + p.x, y: y + h, z: r.z + center.z + p.z };
    }),
  );
}
function worldToCamera(p: P3, c: Camera): P3 {
  const a = rotate(p.x - c.x, p.z - c.z, c.yaw);
  return { x: a.x, z: a.z, y: p.y - c.eye };
}
export function clipNear(poly: P3[], near = NEAR) {
  const result: P3[] = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i],
      b = poly[(i + 1) % poly.length],
      insideA = a.z >= near,
      insideB = b.z >= near;
    if (insideA) result.push(a);
    if (insideA !== insideB) {
      const t = (near - a.z) / (b.z - a.z);
      result.push({
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
        z: near,
      });
    }
  }
  return result;
}
export function projectFace(
  poly: P3[],
  c: Camera,
  scale: number,
  width: number,
  height: number,
) {
  if (c.mode === 'overview') {
    const transformed = poly.map((p) => {
      const a = rotate(p.x - c.x, p.z - c.z, c.yaw);
      return {
        x: width / 2 + a.x * scale * c.zoom,
        y: height * 0.67 + (a.z * 0.48 - p.y * 0.78) * scale * c.zoom,
        depth: a.z + p.y * 0.15,
      };
    });
    return {
      points: transformed,
      depth:
        transformed.reduce((n, p) => n + p.depth, 0) /
        Math.max(1, transformed.length),
    };
  }
  const local = clipNear(poly.map((p) => worldToCamera(p, c)));
  const f = width * 0.75 * c.zoom;
  return {
    points: local.map((p) => ({
      x: width / 2 + (p.x * f) / p.z,
      y: height * 0.5 - (p.y * f) / p.z,
    })),
    depth: -local.reduce((n, p) => n + p.z, 0) / Math.max(1, local.length),
  };
}
export const cuboidFaces = [
  [0, 1, 5, 4],
  [1, 2, 6, 5],
  [2, 3, 7, 6],
  [3, 0, 4, 7],
  [4, 5, 6, 7],
];
export const initialCamera = (
  x: number,
  z: number,
  mode: Camera['mode'] = 'overview',
): Camera => ({
  x,
  z,
  yaw: mode === 'walk' ? 0 : -35,
  zoom: 1,
  eye: 145,
  mode,
});

type Position = { x: number; z: number };
export function canWalk(p: Position, outline: Position[], racks: Rack[]) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const a = outline[i],
      b = outline[j];
    if (
      a.z > p.z !== b.z > p.z &&
      p.x < ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z) + a.x
    )
      inside = !inside;
  }
  return (
    inside &&
    !racks.some((r) => {
      const q = rotate(p.x - r.x, p.z - r.z, -r.angle);
      return Math.abs(q.x) < r.w / 2 + 8 && Math.abs(q.z) < r.d / 2 + 8;
    })
  );
}
export function walkStart(
  center: Position,
  outline: Position[],
  racks: Rack[],
) {
  if (canWalk(center, outline, racks)) return center;
  const xs = outline.map((p) => p.x),
    zs = outline.map((p) => p.z);
  const left = Math.min(...xs),
    top = Math.min(...zs),
    w = Math.max(...xs) - left,
    d = Math.max(...zs) - top;
  let best: Position | undefined,
    distance = Infinity;
  for (let i = 1; i < 32; i++)
    for (let j = 1; j < 32; j++) {
      const p = { x: left + (i * w) / 32, z: top + (j * d) / 32 },
        delta = Math.hypot(p.x - center.x, p.z - center.z);
      if (delta < distance && canWalk(p, outline, racks)) {
        best = p;
        distance = delta;
      }
    }
  return best;
}
export function faceRack(r: Rack, outline: Position[], racks: Rack[]) {
  for (const offset of [85, 55, 30, 12])
    for (const direction of [1, -1]) {
      const v = rotate(0, direction * (r.d / 2 + offset), r.angle),
        p = { x: r.x + v.x, z: r.z + v.z };
      if (canWalk(p, outline, racks))
        return {
          ...initialCamera(p.x, p.z, 'walk'),
          yaw: (Math.atan2(-v.x, -v.z) * 180) / Math.PI,
        };
    }
  return { ...initialCamera(r.x, r.z), zoom: 1.8 };
}
