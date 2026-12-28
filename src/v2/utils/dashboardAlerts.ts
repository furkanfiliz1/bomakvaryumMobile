import type { TankStock } from '../types/tank';

export function countAlerts(stocks: TankStock[]) {
  const rows = stocks.filter((s) =>
    s.purpose !== 'breeding' &&
    (s.grade === 'Satış' || s.grade === 'Satış altı') &&
    (s.unknown || (s.estimated && s.quantity > 0)),
  );
  return { rows, locations: new Set(rows.map((s) => s.tankId + '|' + (s.sectionId || 'main'))).size };
}

export function splitProductionAlerts<T extends { kind: string; trialDay?: number; overdue?: boolean }>(tasks: T[]) {
  return {
    fry: tasks.filter((t) => t.kind === 'check'),
    trial: tasks.filter((t) => !!t.trialDay),
    pair: tasks.filter((t) => t.kind === 'review' && !t.trialDay),
  };
}

