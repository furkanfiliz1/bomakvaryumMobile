// Only measured upward grade transitions with a known, independent fry cohort are evidence.
const ladder = ['Piç', 'Piç üstü', 'Sırtlanmış', 'Satış altının altı', 'Satış altı', 'Satış', 'Satış üstü'];
const dayMs = 86400000;
const saleIndex = ladder.indexOf('Satış');
const minSamples = 3;
export interface GrowthStock {
  id?: string;
  tankId?: string;
  tankName?: string;
  sectionName?: string;
  fishTypeId: string;
  fishTypeName?: string;
  grade?: string;
  quantity: number;
  estimated?: boolean;
  unknown?: boolean;
  purpose?: string;
  origin?: string;
  frySourceIds?: string[];
  fryAgeFrom?: string;
  fryAgeThrough?: string;
  ageUncertain?: boolean;
}
export interface GrowthMovement {
  type?: string;
  day: string;
  sources?: { grade?: string; quantity: number }[];
  outputs?: GrowthStock[];
}
function dayNumber(day?: string) {
  if (!day || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return NaN;
  const n = Date.parse(day);
  return Number.isFinite(n) && new Date(n).toISOString().slice(0, 10) === day ? n : NaN;
}
const asDay = (n: number) => new Date(n).toISOString().slice(0, 10);
const rank = (grade?: string) => ladder.indexOf(grade || '');
function originDay(s: GrowthStock) {
  return !s.ageUncertain && s.fryAgeFrom === s.fryAgeThrough && s.frySourceIds?.length === 1
    ? dayNumber(s.fryAgeFrom)
    : NaN;
}
const sampleKey = (fishId: string, grade: string) => JSON.stringify([fishId, grade]);
function quantile(sorted: number[], p: number) {
  const pos = (sorted.length - 1) * p;
  const i = Math.floor(pos);
  return Math.round(sorted[i] + (sorted[Math.ceil(pos)] - sorted[i]) * (pos - i));
}
export function growthSamples(movements: GrowthMovement[], today: string) {
  const byGrade = new Map<string, Map<string, number>>();
  for (const movement of movements) {
    if (movement.type !== 'grade' && movement.type !== 'transfer') continue;
    const from = movement.sources?.map((s) => rank(s.grade)) || [];
    if (!from.length || from.some((r) => r < 0 || r !== from[0])) continue;
    const at = dayNumber(movement.day);
    if (!Number.isFinite(at) || at > dayNumber(today)) continue;
    for (const output of movement.outputs || []) {
      const grade = rank(output.grade);
      const age = (at - originDay(output)) / dayMs;
      if (grade <= from[0] || grade > saleIndex || output.quantity <= 0 || output.unknown ||
          output.origin === 'purchase' || !Number.isFinite(age) || age <= 0) continue;
      const key = sampleKey(output.fishTypeId, output.grade!);
      const cohort = output.frySourceIds![0];
      const samples = byGrade.get(key) || new Map<string, number>();
      // One cohort is one observation, even if distributed into many tanks or graded repeatedly.
      samples.set(cohort, Math.min(samples.get(cohort) ?? Infinity, age));
      byGrade.set(key, samples);
    }
  }
  return byGrade;
}
export function growthForecast(stocks: GrowthStock[], movements: GrowthMovement[], today: string) {
  const now = dayNumber(today);
  const date = new Date(now);
  const monthStart = asDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1));
  const monthEnd = asDay(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 2, 0));
  const samples = growthSamples(movements, today);
  function estimate(s: GrowthStock, grade: string) {
    const age = originDay(s);
    const values = Array.from(samples.get(sampleKey(s.fishTypeId, grade)) || [])
      .filter(([cohort]) => cohort !== s.frySourceIds?.[0])
      .map(([, days]) => days)
      .sort((a, b) => a - b);
    if (!Number.isFinite(age) || age > now || values.length < minSamples) return null;
    return {
      samples: values.length,
      day: asDay(age + quantile(values, 0.5) * dayMs),
      low: asDay(age + quantile(values, 0.25) * dayMs),
      high: asDay(age + quantile(values, 0.75) * dayMs),
    };
  }
  const ready = stocks.filter((s) => s.purpose !== 'breeding' && !s.unknown && s.quantity > 0 && rank(s.grade) >= saleIndex);
  const young = stocks.filter((s) => s.purpose !== 'breeding' && s.origin !== 'purchase' && (s.unknown || s.quantity > 0) && rank(s.grade) >= 0 && rank(s.grade) < saleIndex);
  const forecast = young.map((stock) => ({ stock, estimate: estimate(stock, 'Satış') }));
  const nextMonth = forecast.filter(({ estimate: e, stock }) => !!e && !stock.unknown && e.day >= monthStart && e.day <= monthEnd);
  const grading = young.flatMap((stock) => {
    const target = ladder[rank(stock.grade) + 1];
    const e = estimate(stock, target);
    return e && dayNumber(e.day) <= now + 7 * dayMs
      ? [{ stock, target, ...e, overdue: e.day < today }]
      : [];
  }).sort((a, b) => a.day.localeCompare(b.day));
  const uncertain = forecast.filter(({ estimate: e, stock }) => !e || stock.unknown).length;
  const overdue = forecast.filter(({ estimate: e }) => e && e.day <= today).length;
  return { monthStart, monthEnd, ready, nextMonth, grading, uncertain, overdue };
}

