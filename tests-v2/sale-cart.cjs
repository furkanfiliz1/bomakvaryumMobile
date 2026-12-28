const { test } = require('node:test');
const assert = require('node:assert/strict');
const { load } = require('./helpers/store.cjs')();
const cart = load('src/v2/utils/saleCart.ts');
function fixture() {
  const tanks = [
    {
      id: 'ff69',
      name: 'FF69',
      isActive: true,
      inventoryId: 'live',
      partitions: [{ id: 'p', slots: ['p'], share: 10000, label: 'FF69 A' }],
    },
    { id: 'ff72', name: 'FF72', isActive: true, inventoryId: 'live' },
  ];
  const stocks = [
    {
      id: 's1',
      tankId: 'ff69',
      sectionId: 'p',
      fishTypeId: 'f',
      fishTypeName: 'Silver',
      categoryName: 'Melek',
      grade: 'Satış',
      quantity: 85,
      unitCost: 10,
      estimated: true,
      inventoryId: 'live',
    },
    {
      id: 's2',
      tankId: 'ff72',
      fishTypeId: 'f',
      fishTypeName: 'Silver',
      categoryName: 'Melek',
      grade: 'Satış',
      quantity: 50,
      unitCost: 5,
      inventoryId: 'live',
    },
  ];
  const customers = [{ id: 'customer', name: 'Müşteri' }];
  const lines = [
    cart.makeCartLine(stocks[0], tanks[0], { quantity: 20, gift: 2, unitPrice: 25 }, '1'),
    cart.makeCartLine(stocks[1], tanks[1], { quantity: 30, gift: 3, unitPrice: 30 }, '2'),
  ];
  return {
    tanks,
    stocks,
    customers,
    draft: { ...cart.emptyCart(), lines, customerId: 'customer', date: '2026-12-27', discount: '50' },
  };
}
test('cart retains stock identities per tank, grades, profit and gift amounts with single sale totals', () => {
  const { tanks, stocks, customers, draft } = fixture();
  const sale = cart.buildCartSale(draft, stocks, tanks, customers);
  assert.equal(sale.subtotal, 1400);
  assert.equal(sale.total, 1350);
  assert.equal(sale.items[0].stockId, 's1');
  assert.equal(sale.items[0].tankId, 'ff69');
  assert.equal(sale.items[0].tankName, 'FF69 A');
  assert.equal(sale.items[0].sectionId, 'p');
  assert.equal(sale.items[0].grade, 'Satış');
  assert.equal(sale.items[0].profit, 280);
  assert.equal(sale.items[1].tankId, 'ff72');
  assert.equal(sale.items[1].stockId, 's2');
  assert.equal(sale.items[1].quantity + sale.items[1].gift, 33);
  assert.equal(stocks[0].quantity, 85);
  const restored = cart.restoreCart(JSON.stringify(draft));
  assert.equal(restored.lines.length, 2);
  assert.equal(cart.cartReserved(restored.lines, 's1'), 22);
  assert.equal(cart.cartReserved(restored.lines, 's1', '1'), 0);
  assert.equal(cart.restoreCart('broken').lines.length, 0);
});
test('cart aggregated reservations reject overselling, changed grades, costs, scope, unknown counts and invalid discount', () => {
  const { tanks, stocks, customers, draft } = fixture();
  draft.lines.push(cart.makeCartLine(stocks[0], tanks[0], { quantity: 65, gift: 0, unitPrice: 15 }, '3'));
  assert.throws(() => cart.buildCartSale(draft, stocks, tanks, customers), /aşıyor/);
  draft.lines.pop();
  for (const patch of [
    { unitCost: 11 },
    { grade: 'Yavru' },
    { sectionId: 'main' },
    { inventoryId: 'archived' },
    { unknown: true },
    { estimated: false },
    { quantity: 21 },
  ]) {
    const changed = [{ ...stocks[0], ...patch }, stocks[1]];
    assert.throws(() => cart.buildCartSale(draft, changed, tanks, customers), /FF69/);
  }
  assert.throws(() => cart.buildCartSale({ ...draft, discount: '1500' }, stocks, tanks, customers), /İndirim/);
  assert.throws(() => cart.buildCartSale({ ...draft, customerId: 'invalid' }, stocks, tanks, customers), /Müşteri/);
});

test('direct old-stock form adds a sale line to empty or legacy cart without waiting for a second inventory view', () => {
  const tank = { id: 'old', name: 'Yunus', archived: true, legacyOpen: true, isActive: false };
  const stock = { id: 'old-stock', tankId: 'old', fishTypeId: 'f', fishTypeName: 'Yunus', quantity: 20, unitCost: 0 };
  const inputs = { quantity: 10, gift: 2, unitPrice: 25 };
  const draft = cart.appendLegacyCartLine(cart.emptyCart(), stock, tank, inputs, 'old-line');
  assert.equal(draft.lines[0].legacyStock, true);
  assert.equal(cart.cartReserved(draft.lines, stock.id), 12);
  assert.throws(() => cart.appendLegacyCartLine(draft, stock, tank, inputs, 'more'), /aşıyor/);
  assert.throws(() => cart.appendLegacyCartLine(fixture().draft, stock, tank, inputs, 'mixed'), /güncel stok/);
  assert.throws(
    () => cart.appendLegacyCartLine(cart.emptyCart(), stock, { ...tank, legacyOpen: false }, inputs, 'closed'),
    /uygun değil/,
  );
  assert.equal(stock.quantity, 20);
});

