import type { Plan, Rack, Placement } from '../types/layout';

export const defaultShelfRule = { leg: 5, board: 10, gap: 20, empty: 50 };
export type ShelfRule = typeof defaultShelfRule;

export function shelfRows(rule: ShelfRule, count: number, tanks: Pick<Placement, 'level' | 'h'>[]) {
  const highest = Array<number>(count).fill(0);
  for (const tank of tanks) {
    if (tank.level >= 0 && tank.level < count) highest[tank.level] = Math.max(highest[tank.level], tank.h);
  }
  let base = rule.leg + rule.board;
  return highest.map((height) => {
    const h = height || rule.empty;
    const row = { base: Number(base.toFixed(3)), height: h, empty: !height };
    base += h + rule.gap + rule.board;
    return row;
  });
}

export function validateShelfRule(rule: ShelfRule) {
  for (const key of ['leg', 'board', 'gap', 'empty'] as const) {
    const value = rule[key];
    if (!Number.isFinite(value) || value < (key === 'board' || key === 'empty' ? 1 : 0) || value > 1000)
      throw Error('Ayak, tahta, boşluk ve tank ölçülerini kontrol edin.');
  }
}

export function refreshShelves(plan: Plan) {
  const byRack = new Map<string, Placement[]>();
  for (const tank of plan.tanks) {
    const row = byRack.get(tank.rackId) || [];
    row.push(tank);
    byRack.set(tank.rackId, row);
  }
  for (const rack of plan.racks) {
    if (!rack.shelfRule) continue;
    validateShelfRule(rack.shelfRule);
    const rows = shelfRows(rack.shelfRule, rack.shelfHeights.length, byRack.get(rack.id) || []);
    if (rows.some((row, i) => row.base !== rack.shelfHeights[i])) rack.shelfHeights = rows.map((row) => row.base);
  }
}

export function rackTop(rack: Rack, tanks: Placement[]) {
  const level = rack.shelfHeights.length - 1;
  const rule = rack.shelfRule;
  const height = Math.max(0, ...tanks.filter((t) => t.rackId === rack.id && t.level === level).map((t) => t.h));
  return rack.shelfHeights[level] + (rule ? (height || rule.empty) + rule.gap : Math.max(53, height));
}
