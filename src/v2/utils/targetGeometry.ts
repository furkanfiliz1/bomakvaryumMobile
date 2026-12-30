import type { Plan, Room, Rack } from '../types/layout';
import type { Tank, TankStock } from '../types/tank';
import { partitions, locationName } from './partitions';
export function targetRoomBounds(room: Room) {
  const xs = room.outline.map(p => p.x),
    zs = room.outline.map(p => p.z);
  const x = Math.min(...xs, 0),
    z = Math.min(...zs, 0);
  const w = Math.max(...xs, 1) - x,
    h = Math.max(...zs, 1) - z;
  const m = Math.max(w, h) * 0.07;
  return [x - m, z - m, w + 2 * m, h + 2 * m].join(' ');
}
export function targetFront(
  plan: Plan,
  rack: Rack,
  tanks: Tank[],
  options: { id: string; name: string }[],
  occupancy: TankStock[] = [],
) {
  const physical = plan.tanks.filter(t => t.rackId === rack.id);
  const height = Math.max(
    1,
    ...physical.map(t => (rack.shelfHeights[t.level] || 0) + t.h),
  );
  const parts = physical.flatMap(t => {
    const tank = tanks.find(l => l.id === t.id);
    if (!tank?.isActive) return [];
    let x = t.x;
    return partitions(tank).map(p => {
      const width = (t.w * p.share) / 10000,
        id = t.id + '|' + p.id;
      const cell = {
        id,
        name: locationName(tank, p.id),
        x,
        y: height - (rack.shelfHeights[t.level] || 0) - t.h,
        w: width,
        h: t.h,
        enabled: options.some(o => o.id === id),
        occupied: occupancy.some(
          row =>
            row.tankId === t.id &&
            p.slots.includes(row.sectionId || 'main') &&
            (row.unknown || row.quantity > 0),
        ),
      };
      x += width;
      return cell;
    });
  });
  return { height, parts };
}
