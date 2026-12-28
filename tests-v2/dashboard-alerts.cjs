const { test } = require('node:test');
const assert = require('node:assert/strict');
const modulePromise = Promise.resolve(require('./helpers/store.cjs')().load('src/v2/utils/dashboardAlerts.ts'));
const stock = (id, extra = {}) => ({ id, tankId: 'a', fishTypeId: 'silver', grade: 'Satış', estimated: true, quantity: 12, ...extra });

test('count alert counts physical sections, not duplicate groups', async () => {
  const { countAlerts } = await modulePromise;
  const result = countAlerts([stock('1'), stock('2'), stock('3', { sectionId: 'B' }), stock('4', { tankId: 'b', unknown: true, estimated: false, quantity: 0 })]);
  assert.equal(result.locations, 3);
  assert.equal(result.rows.length, 4);
});

test('exact counts, breeding stock, empty estimates and young fish do not trigger count alerts', async () => {
  const { countAlerts } = await modulePromise;
  const result = countAlerts([stock('1', { estimated: false }), stock('2', { purpose: 'breeding' }), stock('3', { quantity: 0 }), stock('4', { grade: 'Yavru' })]);
  assert.equal(result.locations, 0);
  assert.equal(result.rows.length, 0);
});

test('production categories do not double-count trial checks and ordinary pair reviews', async () => {
  const { splitProductionAlerts } = await modulePromise;
  const result = splitProductionAlerts([{ kind: 'check' }, { kind: 'review', trialDay: 40 }, { kind: 'review' }]);
  assert.equal(result.fry.length, 1);
  assert.equal(result.trial.length, 1);
  assert.equal(result.pair.length, 1);
  const empty = splitProductionAlerts([]);
  assert.equal(empty.fry.length + empty.trial.length + empty.pair.length, 0);
});



