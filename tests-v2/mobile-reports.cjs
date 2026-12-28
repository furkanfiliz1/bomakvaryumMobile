const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/store.cjs')();
const { calculateProfitLossReport, calculateStockReport } = load('src/v2/utils/reportCalculations.ts');
const day = (s) => ({ toDate: () => new Date(s) });
test('profit report subtracts purchase cost of sold and gifted fish, not unrelated purchases', () => {
  const rows = calculateProfitLossReport([
    { date: day('2026-12-28'), total: 100, items: [{ quantity: 10, gift: 2, unitCost: 3 }] }
  ], [{ totalCostWithShipping: 999 }], [{date: day('2026-12-28'), amount: 20}], 2026);
  assert.equal(rows[11].totalCost, 36);
  assert.equal(rows[11].netProfit, 44);
});
test('stock report excludes breeding from sale value', () => {
  const [row] = calculateStockReport([{ tankId: 'a', fishTypeId: 'f', quantity: 2, purpose: 'breeding', estimatedPrice: 500 }]);
  assert.equal(row.estimatedValue, 0);
  assert.equal(row.potentialProfit, 0);
});
