const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts=require('typescript');
const source=require('node:fs').readFileSync('src/v2/utils/tankList.ts','utf8');
const model=import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2020}}).outputText).toString('base64'));
const published = {
  inventoryId: 'live',
  plan: {
    tanks: [{ id: 'physical', rackId: 'rack' }],
    racks: [{ id: 'rack', roomId: 'room' }],
    rooms: [{ id: 'room', name: 'Çift odası' }],
  },
};
const tanks = [
  {
    id: 'physical',
    code: 'E52',
    name: 'E52',
    inventoryId: 'live',
    isActive: true,
    partitions: [
      { id: 'a', label: 'D3', slots: ['a', 'older-a'], share: 5000 },
      { id: 'b', label: 'D4', slots: ['b'], share: 5000 },
    ],
  },
  { id: 'orphan', code: 'D3', name: 'D3', inventoryId: 'live', isActive: true },
  { id: 'old', code: 'E53', name: 'E53', archived: true, isActive: false },
];
test('canonical plan compartment labels replace physical E codes; orphan and archive never count in the current list', async () => {
  const { tankListRows } = await model;
  const rows = tankListRows(tanks, [], [], [], published);
  const current = rows.filter((r) => r.scope === 'current');
  assert.deepEqual(
    current.map((r) => r.code),
    ['D3', 'D4'],
  );
  assert.deepEqual(
    current.map((r) => [r.tankId, r.slot]),
    [
      ['physical', 'a'],
      ['physical', 'b'],
    ],
  );
  assert.ok(current.every((r) => r.physicalCode === 'E52' && r.roomName === 'Çift odası'));
  assert.equal(rows.find((r) => r.id === 'orphan').scope, 'unplaced');
  assert.equal(rows.find((r) => r.id === 'old').scope, 'archive');
});
test('stock, unknown counts, active pair and open fry occupy only their own compartment including historical slots', async () => {
  const { tankListRows } = await model;
  const stock = [{ tankId: 'physical', sectionId: 'older-a', quantity: 0, unknown: true }];
  const pairs = [{ tankId: 'physical', sectionId: 'b', isActive: true }];
  const current = tankListRows(tanks, stock, pairs, [], published).filter((r) => r.scope === 'current');
  assert.deepEqual(
    current.map((r) => r.usage),
    ['Stoklu', 'Çift var'],
  );
  const fry = tankListRows(tanks, [], [], [{ tankId: 'physical', sectionId: 'b', stage: 'growing' }], published).filter(
    (r) => r.scope === 'current',
  );
  assert.deepEqual(
    fry.map((r) => r.usage),
    ['Boş', 'Yavru var'],
  );
});
test('legacy manual inventory stays usable without a published plan', async () => {
  const { tankListRows } = await model;
  const [row] = tankListRows([{ id: 'manual', code: 'B1', name: 'Beta', isActive: true }], [], [], []);
  assert.equal(row.id, 'manual');
  assert.equal(row.scope, 'current');
});


test('unresolved historical section does not produce misleading empty compartments', async () => {
  const { tankListRows } = await model;
  const current = tankListRows(tanks, [], [{ tankId: 'physical', isActive: true }], [], published).filter(
    (r) => r.scope === 'current',
  );
  assert.deepEqual(
    current.map((r) => r.usage),
    ['Konum belirsiz', 'Konum belirsiz'],
  );
});

test('current tank search uses visible numbers only and full codes do not match longer codes', async () => {
  const { tankListRows, matchesTankSearch, rowsForTankScope } = await model;
  const rows = rowsForTankScope(tankListRows(tanks, [], [], [], published), 'current');
  assert.deepEqual(
    rows.filter((r) => matchesTankSearch(r, 'D3')).map((r) => r.code),
    ['D3'],
  );
  assert.equal(rows.filter((r) => matchesTankSearch(r, 'E52')).length, 0);
  assert.equal(matchesTankSearch({ ...rows[0], code: 'D30', name: 'D30' }, 'D3'), false);
  assert.equal(rows.filter((r) => matchesTankSearch(r, 'D')).length, 2);
});
test('physical and compartment counts are independent of old records and report missing placements', async () => {
  const { tankListRows, tankListSummary } = await model;
  const plan = {
    ...published,
    plan: { ...published.plan, tanks: [...published.plan.tanks, { id: 'missing', rackId: 'rack' }] },
  };
  const rows = tankListRows(tanks, [], [], [], plan);
  assert.deepEqual(tankListSummary(rows, plan), {
    physical: 2,
    sections: 2,
    missing: 1,
    empty: 2,
    occupied: 0,
    uncertain: 0,
  });
});
test('removed empty legacy tank is hidden; restored stock is never hidden and sale references are not mutated', async () => {
  const { tankListRows, rowsForTankScope, saleTankDisplay, canRemoveLegacyTank } = await model;
  const old = {
    id: 'beta',
    name: 'Beta',
    code: 'B1',
    archived: true,
    isActive: false,
    legacyClosed: true,
    legacyRemoved: true,
  };
  const item = { tankId: 'beta', tankName: 'Beta', quantity: 10, total: 100 };
  const rows = tankListRows([old], [], [], [], published);
  assert.equal(rowsForTankScope(rows, 'closedArchive').length, 0);
  assert.equal(rowsForTankScope(rows, 'closedArchive', true).length, 1);
  assert.equal(saleTankDisplay(item, [old]), '');
  assert.equal(item.tankId, 'beta');
  assert.equal(item.tankName, 'Beta');
  assert.equal(item.total, 100);
  assert.equal(saleTankDisplay(item, [{ ...old, legacyRemoved: false }]), 'Beta');
  assert.equal(canRemoveLegacyTank({ ...rows[0], legacyRemoved: false }), true);
  const restored = tankListRows([old], [{ tankId: 'beta', quantity: 1 }], [], [], published);
  assert.equal(rowsForTankScope(restored, 'closedArchive').length, 1);
  assert.equal(canRemoveLegacyTank({ ...restored[0], legacyRemoved: false }), false);
});

test('one seven-section physical tank is partially occupied, not six empty physical tanks', async () => {
  const { tankListRows, physicalTankRows, roomTankAnalysis, physicalOccupancy, matchesTankSearch } = await model;
  const plan = {
    ...published,
    plan: {
      ...published.plan,
      floors: [{ id: 'ground', name: 'Alt kat' }],
      rooms: [{ id: 'room', name: 'Çift odası', floorId: 'ground' }],
    },
  };
  const parts = Array.from({ length: 7 }, (_, i) => ({
    id: 'p' + i,
    slots: ['p' + i],
    label: 'D' + (i + 1),
    share: 1,
  }));
  const rows = tankListRows(
    [{ ...tanks[0], partitions: parts }],
    [{ tankId: 'physical', sectionId: 'p0', quantity: 2 }],
    [],
    [],
    plan,
  );
  const list = physicalTankRows(rows);
  assert.equal(list.length, 1);
  assert.equal(list[0].physicalSections.length, 7);
  assert.equal(physicalOccupancy(list[0].physicalSections), 'partial');
  assert.equal(matchesTankSearch(list[0], 'D7'), true);
  const [room] = roomTankAnalysis(rows, plan);
  assert.equal(room.floor, 'Alt kat');
  assert.equal(room.physical, 1);
  assert.equal(room.empty, 0);
  assert.equal(room.partial, 1);
  assert.equal(room.split, 1);
  assert.equal(room.emptySections, 6);
  assert.equal(room.occupiedSections, 1);
});
test('room breakdown distinguishes full, empty, passive, uncertain and missing plan tanks', async () => {
  const { tankListRows, roomTankAnalysis } = await model;
  const ids = ['full', 'empty', 'passive', 'uncertain', 'missing'];
  const plan = { ...published, plan: { ...published.plan, tanks: ids.map((id) => ({ id, rackId: 'rack' })) } };
  const data = ids
    .slice(0, -1)
    .map((id) => ({
      id,
      code: id,
      name: id,
      inventoryId: 'live',
      isActive: id !== 'passive',
      partitions: [{ id: 'a', slots: ['a'], share: 10000 }],
    }));
  const rows = tankListRows(
    data,
    [
      { tankId: 'full', sectionId: 'a', quantity: 1 },
      { tankId: 'uncertain', sectionId: 'old', quantity: 1 },
    ],
    [],
    [],
    plan,
  );
  const [room] = roomTankAnalysis(rows, plan);
  assert.equal(room.physical, 5);
  assert.equal(room.full, 1);
  assert.equal(room.empty, 1);
  assert.equal(room.inactive, 1);
  assert.equal(room.uncertain, 1);
  assert.equal(room.missing, 1);
  assert.equal(room.sections, 4);
  assert.equal(room.emptySections, 1);
  assert.equal(room.occupiedSections, 1);
  assert.equal(room.inactiveSections, 1);
  assert.equal(room.uncertainSections, 1);
});

