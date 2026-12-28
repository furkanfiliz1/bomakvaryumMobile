const { test } = require('node:test');
const assert = require('node:assert/strict');
const store = require('./helpers/store.cjs');
function fixture() {
  const { state, load } = store();
  const service = load('src/v2/services/breedingService.ts').breedingService;
  const today = load('src/v2/utils/reportPeriod.ts').calendarDay(new Date());
  const move = (type, operationId, more = {}) =>
    service.move('batch', operationId, { type, date: today, note: '', ...more });
  async function growing() {
    await service.startBatch('batch', {
      pairId: 'p',
      fishTypeId: 'f',
      eggCollectedOn: today,
      tankId: 't',
      quantity: null,
      countKind: 'unknown',
      notes: '',
    });
    await move('check', 'first', { outcome: 'swimming', quantity: 500, countKind: 'estimated' });
    await move('growout', 'grow', { quantity: 400, countKind: 'estimated', tankId: 'u' });
  }
  return { state, load, service, today, move, growing };
}
test('litres use measured dimensions, water height and partition share, never a universal capacity', () => {
  const { load } = store();
  const risk = load('src/v2/utils/tankRisk.ts').tankRisk;
  const r = risk({ w: 150, d: 50, h: 50, waterDepthCm: 40 }, [], 0.5);
  assert.equal(r.grossLitres, 187.5);
  assert.equal(r.waterLitres, 150);
  assert.equal(
    r.notices.some((n) => n.code === 'water-quality'),
    true,
  );
  assert.equal(risk({ w: 0, d: 50, h: 50 }, []).grossLitres, null);
  assert.equal(risk({ w: 150, d: 50, h: 50, waterDepthCm: 51 }, []).waterLitres, null);
});
test('tank warnings keep unknown and estimated distinct and do not allocate a full-tank threshold to a partition', () => {
  const { load } = store();
  const risk = load('src/v2/utils/tankRisk.ts').tankRisk;
  const rows = [
    { fishTypeId: 'a', grade: 'Satış', quantity: 10 },
    { fishTypeId: 'b', grade: 'Piç', quantity: 5, estimated: true },
    { fishTypeId: 'b', quantity: 0, unknown: true },
  ];
  const g = { w: 100, d: 40, h: 40, fishWarningLimit: 12 };
  const r = risk(g, rows);
  assert.equal(r.exact, 10);
  assert.equal(r.estimated, 5);
  assert.equal(r.unknown, 1);
  for (const code of ['count', 'species', 'grades', 'custom-limit']) assert.ok(r.notices.some((n) => n.code === code));
  const split = risk(g, rows, 0.5);
  assert.ok(split.notices.some((n) => n.code === 'partition-limit'));
  assert.ok(!split.notices.some((n) => n.code === 'custom-limit'));
});
test('fry can enter an empty tank directly with estimated quantity, zero price and lineage, retry once only', async () => {
  const { state, move, growing, today } = fixture();
  await growing();
  await move('ready', 'ready');
  const input = { quantity: 100, tankId: 'u', grade: 'Satış', price: 0 };
  await move('stock', 'release', input);
  await move('stock', 'release', input);
  const id = state['fryMovements/release'].stockId;
  assert.ok(id);
  const stock = state['tankStocks/' + id];
  assert.equal(stock.quantity, 100);
  assert.equal(stock.estimated, true);
  assert.equal(stock.estimatedPrice, 0);
  assert.equal(stock.purpose, 'sale');
  assert.equal(stock.fryAgeFrom, today);
  assert.deepEqual(Array.from(stock.frySourceIds), ['batch']);
  assert.equal(state['fryBatches/batch'].quantity, 300);
});
test('existing stock with unknown age makes mixed age explicitly uncertain', async () => {
  const { state, move, growing, today } = fixture();
  await growing();
  await move('ready', 'ready');
  state['tankStocks/s'].estimated = true;
  await move('stock', 'release', { quantity: 100, stockId: 's' });
  assert.equal(state['tankStocks/s'].quantity, 140);
  assert.equal(state['tankStocks/s'].ageUncertain, true);
  assert.equal(state['tankStocks/s'].fryAgeFrom, today);
});
test('unknown source age survives stock transfers and receives without becoming a fabricated exact age', async () => {
  const { load } = store();
  const merge = load('src/v2/utils/fryLineage.ts').mergeFryLineage;
  const result = merge([{ frySourceIds: ['b'], fryAgeFrom: '2026-12-01', fryAgeThrough: '2026-12-03' }, {}]);
  assert.equal(result.ageUncertain, true);
  assert.equal(result.fryAgeThrough, '2026-12-03');
  const more = merge([result, { frySourceIds: ['c'], fryAgeFrom: '2026-11-25', fryAgeThrough: '2026-12-05' }]);
  assert.equal(more.fryAgeFrom, '2026-11-25');
  assert.equal(more.fryAgeThrough, '2026-12-05');
  assert.equal(more.ageUncertain, true);
});
test('measurement correction audits previous values and changes analysis without rewriting live fry or stock counts', async () => {
  const { state, load, move, growing } = fixture();
  await growing();
  await move('ready', 'ready');
  await move('stock', 'release', { quantity: 400, tankId: 'u', grade: 'Satış' });
  const id = state['fryMovements/release'].stockId;
  assert.equal(state['fryBatches/batch'].stage, 'closed');
  await assert.rejects(move('correctGrowout', 'bad', { quantity: 350, countKind: 'estimated' }), /açıklama/);
  await move('correctGrowout', 'fix', {
    quantity: 350,
    countKind: 'estimated',
    note: 'Not defterindeki sayı düzeltildi',
  });
  await move('correctGrowout', 'fix', {
    quantity: 350,
    countKind: 'estimated',
    note: 'Not defterindeki sayı düzeltildi',
  });
  const batch = state['fryBatches/batch'];
  assert.equal(batch.growoutCheckpoint.quantity, 400);
  assert.equal(batch.growoutCorrection.quantity, 350);
  assert.equal(batch.quantity, 0);
  assert.equal(state['tankStocks/' + id].quantity, 400);
  assert.equal(state['fryMovements/fix'].previousCheckpoint.quantity, 400);
  const performance = load('src/v2/utils/breeding.ts').pairPerformance('p', [{ ...batch, id: 'batch' }]);
  assert.equal(performance.estimated, 350);
  await move('correctGrowout', 'fix2', { quantity: 360, countKind: 'estimated', note: 'Tekrar kontrol' });
  assert.equal(state['fryMovements/fix2'].previousCheckpoint.quantity, 350);
});
test('first check correction keeps observation outcome and date immutable', async () => {
  const { state, move, growing } = fixture();
  await growing();
  const old = state['fryBatches/batch'].firstCheck;
  await move('correctCheck', 'fix', { quantity: 450, countKind: 'exact', note: 'Yazım hatası' });
  const corrected = state['fryBatches/batch'].firstCheckCorrection;
  assert.equal(corrected.outcome, old.outcome);
  assert.equal(corrected.date, old.date);
  assert.equal(old.quantity, 500);
  assert.equal(state['fryBatches/batch'].quantity, 400);
});
test('task snooze comes back on due day, done review can reopen, check cannot be silently completed', async () => {
  const { load, state, today } = fixture();
  const tasks = load('src/v2/services/productionTaskService.ts').productionTaskService;
  const visible = load('src/v2/utils/breeding.ts').visibleProductionTasks;
  const next = new Date(Date.parse(today + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10);
  const task = {
    id: 'p:review:x:y:z',
    kind: 'review',
    pairId: 'p',
    pairCode: '18',
    label: 'Kontrol',
    overdue: true,
    age: null,
  };
  await tasks.update(task, 'snoozed', next, 'Yarın kontrol', 'snooze');
  await tasks.update(task, 'snoozed', next, 'Yarın kontrol', 'snooze');
  let states = await tasks.getStates();
  assert.equal(visible([task], states, today).length, 0);
  assert.equal(visible([task], states, next).length, 1);
  await tasks.update(task, 'done', null, 'Çift incelendi', 'done');
  assert.equal(visible([task], await tasks.getStates(), next).length, 0);
  await tasks.update(task, 'open', null, 'Yeniden incele', 'open');
  assert.equal(visible([task], await tasks.getStates(), today).length, 1);
  assert.equal(Object.keys(state).filter((k) => k.startsWith('productionTaskHistory/')).length, 3);
  await assert.rejects(tasks.update({ ...task, kind: 'check' }, 'done', null, 'Atla', 'bad'), /kontrol sonucunu/);
  await assert.rejects(tasks.update(task, 'snoozed', today, 'Bugün', 'today'), /gelecek/);
  await assert.rejects(tasks.update(task, 'done', null, '', 'no-note'), /açıklama/);
});
test('fry server paging respects date bounds and equal-day cursors with no skipped or duplicate rows', async () => {
  const { state, service } = fixture();
  for (let i = 0; i < 107; i++)
    state['fryBatches/id' + String(i).padStart(3, '0')] = {
      eggCollectedOn: i < 5 ? '2025-12-01' : '2026-12-01',
      schemaVersion: 1,
    };
  let page = await service.getBatchesPage('2026', undefined, 50);
  const ids = page.rows.map((r) => r.id);
  assert.equal(page.hasMore, true);
  assert.equal(ids.length, 50);
  while (page.hasMore) {
    page = await service.getBatchesPage('2026', page.cursor, 50);
    ids.push(...page.rows.map((r) => r.id));
  }
  assert.equal(ids.length, 102);
  assert.equal(new Set(ids).size, 102);
  assert.equal((await service.getBatchesPage('2026-11')).rows.length, 0);
});

test('tank load includes unreleased free-swimming fry, excludes eggs and closed released batches', () => {
  const { load } = store();
  const utils = load('src/v2/utils/tankRisk.ts');
  const base = {
    id: 'b',
    tankId: 't',
    fishTypeId: 'f',
    freeSwimmingOn: '2026-12-01',
    stage: 'growing',
    quantity: 400,
    countKind: 'estimated',
  };
  const occupied = utils.fryOccupancy([
    base,
    { ...base, id: 'closed', stage: 'closed', quantity: 0 },
    { ...base, id: 'eggs', freeSwimmingOn: null, stage: 'eggs' },
    { ...base, id: 'unknown', quantity: null, countKind: 'unknown' },
  ]);
  assert.equal(occupied.length, 2);
  const result = utils.tankRisk({ w: 100, d: 40, h: 40 }, occupied);
  assert.equal(result.estimated, 400);
  assert.equal(result.unknown, 1);
});
