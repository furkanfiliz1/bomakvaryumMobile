const { test } = require('node:test');
const assert = require('node:assert/strict');
const modulePromise = Promise.resolve(require('./helpers/store.cjs')().load('src/v2/utils/growthForecast.ts'));
const stock = (cohort, grade = 'Satış altı', extra = {}) => ({
  fishTypeId: 'silver', grade, quantity: 20, frySourceIds: [cohort],
  fryAgeFrom: '2026-10-01', fryAgeThrough: '2026-10-01', ...extra,
});
const transition = (cohort, day, grade = 'Satış', type = 'grade') => ({
  type, day, sources: [{ grade: 'Satış altı', quantity: 20 }],
  outputs: [stock(cohort, grade)],
});
const samples = [transition('a', '2026-11-01'), transition('b', '2026-11-03'), transition('c', '2026-11-05')];
test('uses distinct cohorts, ignores same-grade transfers and duplicate splits', async () => {
  const { growthSamples } = await modulePromise;
  const r = growthSamples([...samples, transition('a', '2026-11-07'), transition('d', '2026-11-09', 'Satış altı', 'transfer')], '2026-12-28');
  assert.deepEqual([...r.values()][0].size, 3);
  assert.equal([...r.values()][0].get('a'), 31);
});
test('next calendar month forecast, known counts and ready stock remain separate', async () => {
  const { growthForecast } = await modulePromise;
  const candidate = stock('new', 'Satış altı', { fryAgeFrom: '2026-12-15', fryAgeThrough: '2026-12-15', estimated: true });
  const r = growthForecast([candidate, stock('ready', 'Satış'), stock('breeder', 'Satış', { purpose: 'breeding' })], samples, '2026-12-28');
  assert.equal(r.monthStart, '2027-01-01');
  assert.equal(r.monthEnd, '2027-01-31');
  assert.equal(r.nextMonth.length, 1);
  assert.equal(r.nextMonth[0].estimate.day, '2027-01-17');
  assert.equal(r.ready.length, 1);
  assert.equal(r.nextMonth[0].stock.estimated, true);
});
test('unknown or mixed dates and the same cohort do not create reliable estimates', async () => {
  const { growthForecast } = await modulePromise;
  const rows = [stock('a'), stock('other', 'Satış altı', { ageUncertain: true }), stock('unknown', 'Satış altı', { unknown: true, quantity: 0 })];
  const r = growthForecast(rows, samples, '2026-12-28');
  assert.equal(r.nextMonth.length, 0);
  assert.equal(r.uncertain, 3);
});
test('overdue estimates stay outside next month; grading is advisory', async () => {
  const { growthForecast } = await modulePromise;
  const r = growthForecast([stock('new')], samples, '2026-12-28');
  assert.equal(r.nextMonth.length, 0);
  assert.equal(r.overdue, 1);
  assert.equal(r.grading[0].overdue, true);
  assert.equal(r.grading[0].target, 'Satış');
});

