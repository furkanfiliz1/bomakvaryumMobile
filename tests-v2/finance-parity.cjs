const { test } = require('node:test');
const assert = require('node:assert/strict');
const store = require('./helpers/store.cjs');

test('purchase, sale with gifts, payments, cash and reversals preserve the same totals as web', async () => {
  const { state, load } = store({ firestoreShape: true });
  const service = (name) => load('src/v2/services/' + name + '.ts')[name];
  const purchases = service('purchaseService'),
    sales = service('salesService');
  const payments = service('purchasePaymentService'),
    collections = service('collectionService');
  const expenses = service('expenseService'),
    cash = service('cashService');
  const now = new Date();
  const shop = 'CEUQM60I32jmou5sA4rU';
  state['tankStocks/s'] = {
    ...state['tankStocks/s'],
    size: 'medium',
    origin: 'purchase',
    quantity: 0,
    unitCost: 0,
    totalCost: 0,
  };
  const purchase = await purchases.addPurchase(
    {
      supplierId: 'supplier',
      date: now,
      items: [
        {
          fishTypeId: 'f',
          fishName: 'Silver',
          tankId: 't',
          size: 'medium',
          qty: 100,
          unitPrice: 20,
          lineTotal: 2000,
        },
      ],
      grossTotal: 2000,
      travelCost: 0,
      totalCostWithShipping: 2000,
    },
    'purchase',
  );
  assert.equal(state['tankStocks/s'].quantity, 100);
  const pay = {
    purchaseId: purchase,
    supplierId: 'supplier',
    supplierName: 'QA',
    purchaseTotal: 2000,
    paidAmount: 800,
    date: now,
  };
  await payments.addPayment(pay, 'pay');
  await payments.addPayment(pay, 'pay');
  await assert.rejects(
    payments.addPayment({ ...pay, paidAmount: 1201 }, 'overpay'),
    /kalan bakiyeyi/,
  );
  await assert.rejects(purchases.deletePurchase(purchase), /Ödemesi bulunan/);
  const data = {
    customerId: 'customer',
    customerName: 'QA',
    date: now,
    items: [
      {
        fishId: 'f',
        fishName: 'Silver',
        size: 'medium',
        tankId: 't',
        stockId: 's',
        quantity: 10,
        gift: 2,
        mortality: 0,
        soldQuantity: 10,
        unitPrice: 35,
        unitCost: 20,
        total: 350,
      },
    ],
    subtotal: 350,
    discount: 0,
    total: 350,
  };
  const sale = await sales.addSale(data, 'sale');
  assert.equal(state['tankStocks/s'].quantity, 88);
  assert.equal(state['sales/sale'].total, 350);
  const collect = {
    saleId: sale,
    customerId: 'customer',
    customerName: 'QA',
    saleTotal: 350,
    collectedAmount: 100,
    date: now,
  };
  await collections.addCollection(collect, 'collect');
  await collections.addCollection(collect, 'collect');
  const concurrent = await Promise.allSettled([
    collections.addCollection({ ...collect, collectedAmount: 200 }, 'race1'),
    collections.addCollection({ ...collect, collectedAmount: 200 }, 'race2'),
  ]);
  assert.equal(concurrent.filter((x) => x.status === 'fulfilled').length, 1);
  await assert.rejects(sales.deleteSale(sale), /Ödemesi bulunan/);
  await assert.rejects(sales.updateSale(sale, data), /Ödemesi bulunan/);
  await assert.rejects(
    cash.deleteTransaction('collections-collect'),
    /kaynak işlemden/,
  );
  await collections.deleteCollection('collect');
  await collections.deleteCollection('collect');
  const rent = {
    category: 'Kira',
    amount: 13000,
    date: now,
    userId: shop,
    userName: 'Dükkan',
    paymentType: 'nakit',
  };
  await expenses.addExpense(rent, undefined, 'rent');
  await expenses.addExpense(rent, undefined, 'rent');
  await expenses.addExpense(
    { ...rent, category: 'Su', amount: 510, paymentType: 'kart' },
    undefined,
    'water',
  );
  await assert.rejects(
    cash.deleteTransaction('expense-rent'),
    /kaynak işlemden/,
  );
  const balances = await cash.getBalanceByUser(await cash.getAllTransactions());
  assert.equal(balances[0].balance, 200 - 800 - 13000);
  assert.equal(
    (await expenses.getAllExpenses()).reduce((n, x) => n + x.amount, 0),
    13510,
  );
  assert.equal(
    (await collections.getAllCollections()).reduce(
      (n, x) => n + x.collectedAmount,
      0,
    ),
    200,
  );
  assert.equal(
    (await payments.getAllPayments()).reduce((n, x) => n + x.paidAmount, 0),
    800,
  );
});
