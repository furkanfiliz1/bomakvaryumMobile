const assert = require('node:assert/strict');
const ts = require('typescript'),
  vm = require('node:vm'),
  fs = require('node:fs'),
  path = require('node:path');
function isolatedStore({ firestoreShape = false } = {}) {
  const state = {
    'aquariumLayouts/current': {
      inventoryId: 'test-plan',
      plan: { tanks: [{ id: 't' }, { id: 'u' }] },
    },
    'breedingPairs/p': {
      pairCode: '18',
      maleFishId: 'f',
      femaleFishId: 'f',
      isActive: true,
    },
    'fishes/f': { name: 'Silver' },
    'tanks/t': { name: 'A', isActive: true, inventoryId: 'test-plan' },
    'tanks/u': { name: 'B', isActive: true, inventoryId: 'test-plan' },
    'tankStocks/s': {
      inventoryId: 'test-plan',
      tankId: 't',
      fishTypeId: 'f',
      quantity: 40,
      unitCost: 0,
      estimated: false,
    },
    'spawnEvents/old': { unknownLegacyField: 'leave alone' },
  };
  let next = 0;
  const snapshot = (p) => ({
    ref: p,
    id: String(p).split('/')[1],
    exists: () => !!state[p],
    data: () => state[p],
  });
  const api = {
    query: (name, ...clauses) => ({ name, clauses }),
    where: (field, op, value) => ({ field, op, value }),
    orderBy: (field, direction = 'asc') => ({
      kind: 'order',
      field,
      direction,
    }),
    limit: (count) => ({ kind: 'limit', count }),
    startAfter: (snapshot) => ({ kind: 'cursor', snapshot }),
    collection: (_, n) => n,
    doc: (a, b, c) =>
      c ? a + '/' + b + '/' + c : b ? a + '/' + b : a + '/' + ++next,
    serverTimestamp: () => new Date(),
    Timestamp: { now: () => new Date(), fromDate: (d) => d },
    getDoc: async (p) => snapshot(p),
    getDocs: async (request) => {
      const name = typeof request === 'string' ? request : request.name;
      const clauses = typeof request === 'string' ? [] : request.clauses;
      let docs = Object.keys(state)
        .filter((p) => p.startsWith(name + '/'))
        .filter((p) =>
          clauses.every(
            (c) =>
              !c ||
              c.kind ||
              (c.op === '=='
                ? state[p][c.field] === c.value
                : c.op === 'in'
                  ? c.value.includes(state[p][c.field])
                  : c.op === '>='
                    ? state[p][c.field] >= c.value
                    : c.op === '<='
                      ? state[p][c.field] <= c.value
                      : false),
          ),
        )
        .map(snapshot);
      const orders = clauses.filter((c) => c?.kind === 'order');
      const compare = (a, b) => {
        for (const c of orders) {
          const x = a.data()[c.field],
            y = b.data()[c.field];
          if (x !== y)
            return (x < y ? -1 : 1) * (c.direction === 'desc' ? -1 : 1);
        }
        return (
          a.id.localeCompare(b.id) *
          (orders[orders.length - 1]?.direction === 'desc' ? -1 : 1)
        );
      };
      docs = docs
        .filter((r) => orders.every((c) => r.data()[c.field] !== undefined))
        .sort(compare);
      const cursor = clauses.find((c) => c?.kind === 'cursor');
      if (cursor) docs = docs.filter((r) => compare(r, cursor.snapshot) > 0);
      const max = clauses.find((c) => c?.kind === 'limit');
      if (max) docs = docs.slice(0, max.count);
      return {
        docs,
        size: docs.length,
        empty: !docs.length,
        forEach: (fn) => docs.forEach(fn),
      };
    },
    runTransaction: async (_, fn) => {
      let writes = [],
        writing = false;
      const result = await fn({
        get: async (p) => {
          assert.equal(writing, false, 'All reads must precede writes');
          return snapshot(p);
        },
        set: (p, v) => {
          writing = true;
          writes.push(() => (state[p] = v));
        },
        update: (p, v) => {
          writing = true;
          writes.push(() => (state[p] = { ...state[p], ...v }));
        },
        delete: (p) => {
          writing = true;
          writes.push(() => delete state[p]);
        },
      });
      writes.forEach((w) => w());
      return result;
    },
  };
  // Config db uses an empty string so paths in the mock stay collection/id.
  const cache = {};
  function load(file) {
    file = path.resolve(file);
    if (cache[file]) return cache[file];
    const exports = {};
    cache[file] = exports;
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
      },
    }).outputText;
    const req = (n) =>
      n === 'firebase/firestore'
        ? api
        : n.includes('config/firebase')
          ? { db: '' }
          : load(path.resolve(path.dirname(file), n) + '.ts');
    vm.runInNewContext(code, {
      exports,
      require: req,
      console,
      Date,
      Intl,
      TextEncoder,
      structuredClone,
    });
    return exports;
  }
  // Normalize Firestore doc overloads.
  api.doc = (a, b, c) => {
    if (c) return b + '/' + c;
    if (b) return a + '/' + b;
    const id = String(++next);
    return { id, toString: () => a + '/' + id };
  };
  if (firestoreShape) {
    const ref = (p) => ({ id: p.split('/').pop(), toString: () => p });
    const originalDoc = api.doc;
    api.doc = (...args) => ref(String(originalDoc(...args)));
    const stamp = (date) => ({
      seconds: Math.floor(date.getTime() / 1000),
      toDate: () => date,
    });
    api.Timestamp = { now: () => stamp(new Date()), fromDate: stamp };
    // Local deterministic serial transactions model the successful retry outcome, not the emulator.
    const transaction = api.runTransaction;
    let queue = Promise.resolve();
    api.runTransaction = (...args) => {
      const result = queue.then(() => transaction(...args));
      queue = result.catch(() => {});
      return result;
    };
  }
  return { load, state };
}
module.exports = isolatedStore;
