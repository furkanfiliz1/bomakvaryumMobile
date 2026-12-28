const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/store.cjs')();
const { dashboardFinance, dashboardStock, dashboardEggs } = load(
  'src/v2/utils/mobileDashboard.ts',
);
test('period sales and collections differ; receivables and cash remain current', () => {
  const data = {
    sales: [
      {
        id: 's',
        date: '2026-12-31',
        total: 90,
        items: [{ fishId: 'f', fishName: 'Silver', quantity: 10, total: 100 }],
      },
      { id: 't', date: '2027-01-01', total: 100 },
    ],
    expenses: [{ date: '2026-12-01', amount: 15 }],
    purchases: [{ date: '2026-12-02', totalCostWithShipping: 30 }],
    payments: [
      { saleId: 's', date: '2027-01-02', collectedAmount: 50 },
      { saleId: 't', date: '2027-01-02', collectedAmount: 20 },
      { saleId: 's', date: '2027-02-01', collectedAmount: 40 },
    ],
    cash: [
      { type: 'income', amount: 80 },
      { type: 'expense', amount: 15 },
    ],
  };
  const s = dashboardFinance(data, '2026-12', '2027-01-03');
  assert.equal(s.revenue, 90);
  assert.equal(s.collected, 0);
  assert.equal(s.paidForPeriodSales, 50);
  assert.equal(s.receivable, 120);
  assert.equal(s.balance, 65);
  assert.equal(s.periodDifference, 45);
  assert.equal(s.byFish[0].revenue, 90);
  const next = dashboardFinance(data, '2027-01', '2027-01-03');
  assert.equal(next.collected, 70);
  assert.equal(next.balance, 65);
  assert.equal(next.receivable, 120);
});
test('net estimated unknown remain distinct; breeding not part of sale valuation', () => {
  const s = dashboardStock([
    { fishTypeId: 'f', quantity: 10, unitCost: 2, estimatedPrice: 5 },
    { fishTypeId: 'f', quantity: 20, estimated: true, estimatedPrice: 7 },
    {
      fishTypeId: 'f',
      quantity: 100,
      unknown: true,
      estimated: true,
      estimatedPrice: 9,
    },
    { fishTypeId: 'f', quantity: 2, purpose: 'breeding', estimatedPrice: 100 },
  ]);
  assert.equal(s.exact, 12);
  assert.equal(s.estimated, 20);
  assert.equal(s.unknown, 1);
  assert.equal(s.purchaseCost, 20);
  assert.equal(s.exactSaleValue, 50);
  assert.equal(s.estimatedSaleValue, 140);
});
test('egg totals deduplicate events, exclude splits, old intake and future dates', () => {
  const b = {
    trackingVersion: 1,
    eggCollectedOn: '2026-12-28',
    eggQuantity: 100,
    eggCountKind: 'exact',
  };
  const s = dashboardEggs(
    [
      { ...b, spawnEventId: 'a' },
      { ...b, spawnEventId: 'a' },
      { ...b, spawnEventId: 'b', parentBatchId: 'p' },
      { ...b, spawnEventId: 'c', intakeKind: 'existing' },
      { ...b, spawnEventId: 'd', eggCollectedOn: '2026-12-30' },
      { ...b, spawnEventId: 'e', eggCountKind: 'estimated', eggQuantity: 50 },
      {
        ...b,
        spawnEventId: 'f',
        eggCountKind: 'unknown',
        eggQuantity: undefined,
      },
    ],
    '2026-12',
    '2026-12-28',
  );
  assert.equal(s.events, 3);
  assert.equal(s.exact, 100);
  assert.equal(s.estimated, 50);
  assert.equal(s.unknown, 1);
});
