const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const vm = require('node:vm');
const fs = require('node:fs');
function harness() {
  const state = { 'tanks/t':{isActive:true},'tankStocks/stock': { tankId: 't', fishTypeId: 'f', size: 'medium', quantity: 100, unitCost: 20, totalCost: 2000 } };
  const snap = path => ({ id: path.split('/')[1], ref: path, exists: () => !!state[path], data: () => state[path] });
  const api = {
    collection: (_, name) => name, doc: (_, name, id) => `${name}/${id}`, where: (field, _, value) => [field, value], query: (name, ...filters) => ({ name, filters }),
    getDocs: async ({ name, filters }) => { const docs = Object.keys(state).filter(path => path.startsWith(name + '/') && filters.every(([f, v]) => state[path][f] === v)).map(snap); return { docs, size: docs.length, empty: !docs.length }; },
    Timestamp: { now: () => 1 },
    runTransaction: async (_, body) => {
      const writes = []; let writing = false;
      await body({ get: async path => { assert.equal(writing, false); return snap(path); }, update: (path, data) => { writing = true; writes.push(() => { state[path] = { ...state[path], ...data }; }); }, set: (path, data) => { writing = true; writes.push(() => { state[path] = data; }); }, delete: path => { writing = true; writes.push(() => { delete state[path]; }); } });
      writes.forEach(write => write());
    },
  };
  const code = ts.transpileModule(fs.readFileSync('src/v2/services/inventoryDocumentService.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
  const partitions = require('./helpers/store.cjs')().load('src/v2/utils/partitions.ts');
  const exports = {}; vm.runInNewContext(code, { exports, require: name => name.includes('firebase/firestore') ? api : name.endsWith('/partitions') ? partitions : { db: {} } });
  return { state, save: exports.saveInventoryDocument };
}
const item = (quantity, gift = 0) => ({ tankId: 't', fishId: 'f', quantity, gift });
test('sale, edit and cancellation reverse stock once', async () => {
 const { state, save } = harness();
 await save('sales', 'one', { items: [item(10, 2)] }, true); assert.equal(state['tankStocks/stock'].quantity, 88);
 await save('sales', 'one', { items: [item(10, 2)] }, true); assert.equal(state['tankStocks/stock'].quantity, 88);
 await save('sales', 'one', { items: [item(6)] }); assert.equal(state['tankStocks/stock'].quantity, 94);
 await save('sales', 'one', null); assert.equal(state['tankStocks/stock'].quantity, 100);
});
test('insufficient stock writes neither sale nor inventory', async () => {
 const { state, save } = harness(); await assert.rejects(save('sales', 'one', { items: [item(101)] }, true)); assert.equal(state['tankStocks/stock'].quantity, 100); assert.equal(state['sales/one'], undefined);
});
test('duplicate item lines aggregate, zero preserves history', async () => {
 const { state, save } = harness(); await save('sales', 'one', { items: [item(50), item(50)] }, true); assert.equal(state['tankStocks/stock'].quantity, 0); assert.ok(state['tankStocks/stock']);
});
test('legacy tank record requires reconciliation', async () => {
 const { state, save } = harness(); state['sales/old'] = { items: [item(10)] }; await assert.rejects(save('sales', 'old', null)); assert.equal(state['tankStocks/stock'].quantity, 100);
});
test('purchase weighted cost and reversal', async () => {
 const { state, save } = harness(); const purchase = { items: [{ tankId: 't', fishTypeId: 'f', qty: 100, unitPrice: 30 }] };
 await save('purchases', 'one', purchase, true); assert.equal(state['tankStocks/stock'].quantity, 200); assert.equal(state['tankStocks/stock'].unitCost, 25);
 await save('purchases', 'one', null); assert.equal(state['tankStocks/stock'].quantity, 100); assert.equal(state['tankStocks/stock'].unitCost, 20);
});
test('negative quantities rejected', async () => { const { save } = harness(); await assert.rejects(save('sales', 'one', { items: [item(-1)] }, true)); });

test('multi-tank cart commits all inventory effects together, retains estimates and idempotent retry, and rolls back on shortage', async () => {
  const { state, save } = harness();
  state['tankStocks/stock'].estimated = true;
  state['tanks/u'] = { isActive: true };
  state['tankStocks/other'] = { tankId:'u',fishTypeId:'f',size:'medium',quantity:50,unitCost:5,totalCost:250 };
  const items = [
    {...item(20,2),stockId:'stock',sectionId:'main',unitCost:20,tankName:'FF69'},
    {tankId:'u',fishId:'f',quantity:30,gift:3,stockId:'other',sectionId:'main',unitCost:5,tankName:'FF72'},
  ];
  await assert.rejects(save('sales','multi',{items:[items[0],{...items[1],quantity:60}]},true),/Stok yetersiz/);
  assert.equal(state['tankStocks/stock'].quantity,100);
  assert.equal(state['tankStocks/other'].quantity,50);
  assert.equal(state['sales/multi'],undefined);
  await save('sales','multi',{items},true);
  assert.equal(state['tankStocks/stock'].quantity,78);
  assert.equal(state['tankStocks/other'].quantity,17);
  assert.equal(state['tankStocks/stock'].estimated,true);
  assert.equal(state['sales/multi'].items[0].tankName,'FF69');
  assert.equal(state['sales/multi'].items[1].tankName,'FF72');
  await save('sales','multi',{items},true);
  assert.equal(state['tankStocks/stock'].quantity,78);
  assert.equal(state['tankStocks/other'].quantity,17);
});

