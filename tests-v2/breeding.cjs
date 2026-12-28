const { test } = require('node:test');
const assert = require('node:assert/strict');
const isolatedStore = require('./helpers/store.cjs');
function harness() {
  const { load, state } = isolatedStore();
  const service = load('src/v2/services/breedingService.ts').breedingService;
  const today = load('src/v2/utils/reportPeriod.ts').calendarDay(new Date());
  const input = {
    pairId: 'p',
    fishTypeId: 'f',
    eggCollectedOn: today,
    tankId: 't',
    quantity: 300,
    countKind: 'estimated',
    notes: '',
  };
  const move = (id, op, kind, more = {}) => service.move(id, op, { type: kind, date: today, note: '', ...more });
  async function growing(id = 'batch') {
    await service.startBatch(id, input);
    await move(id, id + 'swim', 'swim');
    await move(id, id + 'count', 'count', { quantity: 100, countKind: 'exact' });
  }
  return {
    state,
    service,
    today,
    input,
    move,
    growing,
    tanks: load('src/v2/services/tankService.ts').tankService,
    utils: load('src/v2/utils/breeding.ts'),
  };
}
test('egg count stays separate from fry, new event creation is atomic and retryable', async () => {
  const { service, state, input } = harness();
  await service.startBatch('batch', input);
  await service.startBatch('batch', input);
  assert.equal(state['fryBatches/batch'].quantity, null);
  assert.equal(state['fryBatches/batch'].eggQuantity, 300);
  assert.equal(state['spawnEvents/batch'].fryBatchId, 'batch');
  assert.equal(state['spawnEvents/old'].unknownLegacyField, 'leave alone');
});
test('eggs left in the aquarium follow the pair location and can be checked there', async () => {
  const { service, state, input, move } = harness();
  state['breedingPairs/p'].tankId = 't';
  state['breedingPairs/p'].sectionId = 'main';
  await service.startBatch('aquarium', { ...input, tankId: 'u', eggSite: 'aquarium' });
  await service.startBatch('fayans', { ...input, tankId: 'u' });
  assert.equal(state['fryBatches/aquarium'].tankId, 't');
  assert.equal(state['fryBatches/aquarium'].sectionId, 'main');
  assert.equal(state['fryBatches/aquarium'].eggSite, 'aquarium');
  assert.equal(state['spawnEvents/aquarium'].eggSite, 'aquarium');
  assert.equal(state['fryBatches/fayans'].tankId, 'u');
  await move('aquarium', 'check-aquarium', 'check', { outcome: 'failed' });
  assert.equal(state['fryBatches/fayans'].stage, 'eggs');
  assert.equal(state['fryBatches/aquarium'].stage, 'closed');
  state['breedingPairs/p'].tankId = null;
  await assert.rejects(service.startBatch('no-source', { ...input, eggSite: 'aquarium' }), /akvaryum atayın/);
  assert.equal(state['fryBatches/no-source'], undefined);
});
test('unknown numbers are not zero; count before free swim records only the observed count', async () => {
  const { service, move, input, state } = harness();
  await service.startBatch('batch', { ...input, countKind: 'unknown', quantity: null });
  await assert.rejects(move('batch', 'loss', 'loss', { quantity: 1 }), /sayım/);
  assert.equal(state['fryBatches/batch'].quantity, null);
  await move('batch', 'count', 'count', { quantity: 10, countKind: 'exact' });
  assert.equal(state['fryBatches/batch'].quantity, 10);
  assert.equal(state['fryBatches/batch'].freeSwimmingOn, null);
  assert.equal(state['fryBatches/batch'].stage, 'growing');
  assert.equal(state['fryBatches/batch'].firstCheck, undefined);
});
test('split, merge and stock release preserve total quantity and retries do not duplicate', async () => {
  const { state, growing, move } = harness();
  await growing();
  await move('batch', 'split', 'split', { quantity: 40, tankId: 'u' });
  assert.equal(state['fryBatches/batch'].quantity, 60);
  assert.equal(state['fryBatches/split'].quantity, 40);
  await move('split', 'transfer', 'transfer', { tankId: 't' });
  await move('split', 'out-split', 'growout', { tankId: 't', quantity: 40, countKind: 'exact' });
  await move('batch', 'out-main', 'growout', { tankId: 't', quantity: 60, countKind: 'exact' });
  await move('split', 'merge', 'merge', { targetBatchId: 'batch' });
  assert.equal(state['fryBatches/batch'].quantity, 100);
  assert.equal(state['fryBatches/split'].stage, 'closed');
  await move('batch', 'ready', 'ready');
  await move('batch', 'release', 'stock', { quantity: 70, stockId: 's' });
  await move('batch', 'release', 'stock', { quantity: 70, stockId: 's' });
  assert.equal(state['fryBatches/batch'].quantity, 30);
  assert.equal(state['tankStocks/s'].quantity, 110);
});
test('overselling, incompatible stock and negative counts leave both records intact', async () => {
  const { state, growing, move } = harness();
  await growing();
  await move('batch', 'ready', 'ready');
  await assert.rejects(move('batch', 'release', 'stock', { quantity: 101, stockId: 's' }), /yeterli/);
  state['tankStocks/s'].unitCost = 20;
  await assert.rejects(move('batch', 'release', 'stock', { quantity: 10, stockId: 's' }), /üretim/);
  await assert.rejects(move('batch', 'count', 'count', { quantity: -2, countKind: 'exact' }), /tam adet/);
  assert.equal(state['fryBatches/batch'].quantity, 100);
  assert.equal(state['tankStocks/s'].quantity, 40);
});
test('merge keeps lineage and uncertainty, never invents a precise age for mixed batches', async () => {
  const { state, growing, move } = harness();
  await growing('a');
  await growing('b');
  state['fryBatches/b'].pairId = 'another';
  state['fryBatches/b'].pairCode = '19';
  state['fryBatches/b'].countKind = 'estimated';
  state['fryBatches/b'].eggCollectedOn = '2026-01-01';
  await move('a', 'out-a', 'growout', { tankId: 't', quantity: 100, countKind: 'exact' });
  await move('b', 'out-b', 'growout', { tankId: 't', quantity: 100, countKind: 'estimated' });
  await move('b', 'merge', 'merge', { targetBatchId: 'a' });
  const a = state['fryBatches/a'];
  assert.equal(a.quantity, 200);
  assert.equal(a.countKind, 'estimated');
  assert.equal(a.pairId, null);
  assert.equal(a.mixedAges, true);
  assert.deepEqual(Array.from(a.sourceBatchIds).sort(), ['a', 'b']);
});
test('count validation and Turkish day based ages', () => {
  const { utils } = harness();
  assert.equal(utils.daysSince('2026-12-20', '2026-12-24'), 4);
  assert.equal(utils.validDay('2026-02-30'), false);
  assert.throws(() => utils.wholeQuantity(''));
  assert.throws(() => utils.wholeQuantity(1.5));
});

test('stock read retains cumulative deaths and loss when editing a selected tank', async () => {
  const { state, tanks } = harness();
  state['tankStocks/s'].deathCount = 7;
  state['tankStocks/s'].totalDeathLoss = 140;
  const [byTank] = await tanks.getTankStocks('t');
  const [all] = await tanks.getAllTankStocks();
  assert.equal(byTank.deathCount, 7);
  assert.equal(byTank.totalDeathLoss, 140);
  assert.equal(byTank.deathCount, all.deathCount);
});
test('pair fields retain prior data and rejects duplicate codes', async () => {
  const { state, service } = harness();
  state['breedingPairs/p'].notes = 'Eski not';
  state['breedingPairs/p'].custom = 'koru';
  await service.savePair('p', {
    pairCode: '18',
    maleFishId: 'f',
    femaleFishId: 'f',
    tankId: 't',
    isActive: true,
    notes: 'Yeni not',
  });
  assert.equal(state['breedingPairs/p'].custom, 'koru');
  assert.equal(state['breedingPairs/p'].isActive, true);
  await assert.rejects(
    service.savePair(
      'other',
      { pairCode: '18', maleFishId: 'f', femaleFishId: 'f', tankId: 't', isActive: true, notes: '' },
      true,
    ),
    /kullanılıyor/,
  );
});

test('same-variety replacement closes the old pairing and keeps offspring on the original pairing', async () => {
  const { service, state, input, today } = harness();
  await service.startBatch('old-eggs', input);
  const replacement = {
    pairCode: '18-yeni',
    maleFishId: 'f',
    femaleFishId: 'f',
    tankId: 't',
    isActive: true,
    notes: 'Yeni erkek',
  };
  const change = { date: today, reason: 'male_replaced', note: 'Erkek değişti', replacement };
  await service.endPair('p', 'change', change);
  await service.endPair('p', 'change', change);
  assert.equal(state['breedingPairs/p'].isActive, false);
  assert.equal(state['breedingPairs/p'].nextPairId, 'change-pair');
  assert.equal(state['breedingPairs/change-pair'].previousPairId, 'p');
  assert.equal(state['breedingPairs/change-pair'].isActive, true);
  assert.equal(state['breedingPairs/change-pair'].trialStartedOn, today);
  assert.equal(state['fryBatches/old-eggs'].pairId, 'p');
  assert.equal(Object.keys(state).filter((k) => k.startsWith('breedingPairEvents/')).length, 1);
  await assert.rejects(service.startBatch('new-eggs', input), /Aktif/);
  await service.startBatch('new-eggs', { ...input, pairId: 'change-pair' });
  assert.equal(state['fryBatches/new-eggs'].pairId, 'change-pair');
});
test('ordinary edits cannot overwrite a pairing or reactivate a closed pairing', async () => {
  const { service, state, today } = harness();
  state['fishes/other'] = { name: 'Blue' };
  const pair = { pairCode: '18', maleFishId: 'other', femaleFishId: 'f', tankId: 't', isActive: true, notes: '' };
  await assert.rejects(service.savePair('p', pair), /Eş değişimini/);
  await service.endPair('p', 'sold', { date: today, reason: 'sold', note: 'Satışa ayrıldı' });
  await assert.rejects(service.savePair('p', { ...pair, maleFishId: 'f' }), /yeniden açılamaz/);
  assert.equal(state['breedingPairs/p'].maleFishId, 'f');
});
test('a pending observation is not a failure and first checks are immutable and retryable', async () => {
  const { service, state, input, move } = harness();
  await service.startBatch('a', input);
  await move('a', 'pending', 'check', { outcome: 'pending' });
  assert.equal(state['fryBatches/a'].firstCheck, undefined);
  await move('a', 'check', 'check', { outcome: 'swimming', quantity: 500, countKind: 'estimated' });
  await move('a', 'check', 'check', { outcome: 'swimming', quantity: 500, countKind: 'estimated' });
  assert.equal(state['fryBatches/a'].quantity, 500);
  assert.equal(state['fryBatches/a'].firstCheck.quantity, 500);
  await move('a', 'count-later', 'count', { quantity: 400, countKind: 'estimated' });
  assert.equal(state['fryBatches/a'].firstCheck.quantity, 500);
  await assert.rejects(move('a', 'rewrite', 'check', { outcome: 'failed' }), /tamamlandı/);
});
test('first growout measures corrected estimates without manufacturing losses or stock', async () => {
  const { service, input, move, state, utils } = harness();
  await service.startBatch('a', input);
  await move('a', 'check', 'check', { outcome: 'swimming', quantity: 500, countKind: 'estimated' });
  await move('a', 'out', 'growout', { tankId: 'u', quantity: 400, countKind: 'estimated' });
  await move('a', 'out', 'growout', { tankId: 'u', quantity: 400, countKind: 'estimated' });
  assert.equal(state['fryBatches/a'].quantity, 400);
  assert.equal(state['tankStocks/s'].quantity, 40);
  await move('a', 'later', 'transfer', { tankId: 't' });
  await assert.rejects(
    move('a', 'again', 'growout', { tankId: 'u', quantity: 400, countKind: 'estimated' }),
    /daha önce/,
  );
  const metrics = utils.pairPerformance('p', await service.getBatches());
  assert.equal(metrics.estimated, 400);
  assert.equal(metrics.exact, 0);
  assert.equal(metrics.growoutCount, 1);
  assert.equal(Object.values(state).filter((x) => x.type === 'loss').length, 0);
});
test('splitting before and after growout and mixing never counts output twice or loses the first check', async () => {
  const { growing, move, state, service, utils } = harness();
  await growing('a');
  await move('a', 'check-a', 'check', { outcome: 'swimming', quantity: 100, countKind: 'exact' });
  await move('a', 'split-early', 'split', { tankId: 'u', quantity: 40 });
  await assert.rejects(move('a', 'blocked-merge', 'merge', { targetBatchId: 'split-early' }), /aynı tanka/);
  await move('split-early', 'return', 'transfer', { tankId: 't' });
  await assert.rejects(move('a', 'blocked-unmeasured', 'merge', { targetBatchId: 'split-early' }), /ölçüm/);
  await move('a', 'out-a', 'growout', { tankId: 't', quantity: 60, countKind: 'exact' });
  await move('split-early', 'out-b', 'growout', { tankId: 't', quantity: 40, countKind: 'exact' });
  await move('a', 'merge', 'merge', { targetBatchId: 'split-early' });
  await move('split-early', 'split-late', 'split', { tankId: 'u', quantity: 10 });
  const metrics = utils.pairPerformance('p', await service.getBatches());
  assert.equal(metrics.exact, 100);
  assert.equal(metrics.growoutCount, 2);
  assert.equal(metrics.checked, 1);
  assert.equal(state['fryBatches/split-late'].productionReleased, true);
  await assert.rejects(
    move('split-late', 'double-out', 'growout', { tankId: 't', quantity: 10, countKind: 'exact' }),
    /daha önce/,
  );
});
test('work tasks exclude legacy history and missing outcomes do not count as consecutive failures', () => {
  const { utils } = harness();
  const pairs = [{ id: 'p', pairCode: '18', isActive: true }];
  const root = { trackingVersion: 1, pairId: 'p', pairCode: '18', stage: 'eggs', parentBatchId: null };
  const rows = [1, 2, 3].map((n) => ({
    ...root,
    id: String(n),
    spawnEventId: String(n),
    eggCollectedOn: `2026-12-${10 + n}`,
    firstCheck: { outcome: 'failed' },
  }));
  assert.equal(utils.productionTasks(rows, pairs, '2026-12-20').filter((t) => t.kind === 'review').length, 1);
  rows[2].firstCheck = undefined;
  const pending = utils.productionTasks(rows, pairs, '2026-12-20');
  assert.equal(pending.filter((t) => t.kind === 'review').length, 0);
  assert.equal(pending.filter((t) => t.kind === 'check').length, 1);
  assert.equal(pending[0].overdue, false);
  rows[2].trackingVersion = undefined;
  assert.equal(utils.productionTasks(rows, pairs, '2026-12-20').length, 0);
});
test('mixed age ranges and source measurements survive mixing with another pair', async () => {
  const { growing, move, state, service, utils } = harness();
  await growing('a');
  await growing('b');
  await move('a', 'check-a', 'check', { outcome: 'swimming', quantity: 100, countKind: 'exact' });
  state['fryBatches/b'].pairId = 'q';
  state['fryBatches/b'].sourcePairId = 'q';
  state['fryBatches/b'].eggCollectedOn = '2026-01-01';
  await move('a', 'out-a', 'growout', { tankId: 't', quantity: 100, countKind: 'exact' });
  await move('b', 'recount-b', 'count', { quantity: 50, countKind: 'estimated' });
  await move('b', 'out-b', 'growout', { tankId: 't', quantity: 50, countKind: 'estimated' });
  await move('b', 'merge', 'merge', { targetBatchId: 'a' });
  assert.equal(state['fryBatches/a'].pairId, null);
  assert.equal(state['fryBatches/a'].eggCollectedOn, '2026-01-01');
  assert.ok(state['fryBatches/a'].eggCollectedThrough > '2026-01-01');
  const batches = await service.getBatches();
  assert.equal(utils.pairPerformance('p', batches).exact, 100);
  assert.equal(utils.pairPerformance('p', batches).checked, 1);
  assert.equal(utils.pairPerformance('q', batches).estimated, 50);
});

test('histories load only the selected batch or pair and lifecycle changes need a dated reason', async () => {
  const { growing, service, state, today } = harness();
  await growing('a');
  await growing('b');
  const movements = await service.getMovements('a');
  assert.equal(movements.length, 3);
  assert.ok(movements.every((m) => m.batchId === 'a'));
  await assert.rejects(
    service.savePair('p', { pairCode: '18', maleFishId: 'f', femaleFishId: 'f', isActive: false, notes: '' }),
    /Durum değişikliğini/,
  );
  await service.endPair('p', 'retired', { date: today, reason: 'retired', note: 'Verimsiz' });
  state['breedingPairEvents/unrelated'] = { pairId: 'other', type: 'sold', date: today };
  const history = await service.getPairHistory('p');
  assert.equal(history.length, 1);
  assert.equal(history[0].note, 'Verimsiz');
});

test('first growout cannot silently change an exact count', async () => {
  const { growing, move, state } = harness();
  await growing('a');
  await assert.rejects(
    move('a', 'bad-out', 'growout', { tankId: 'u', quantity: 101, countKind: 'estimated' }),
    /Net adet/,
  );
  assert.equal(state['fryBatches/a'].quantity, 100);
  assert.equal(state['fryBatches/a'].growoutCheckpoint, undefined);
});

test('a late first observation cannot reset a source count after partial split', async () => {
  const { service, input, move, state } = harness();
  await service.startBatch('a', input);
  await move('a', 'swim', 'swim');
  await move('a', 'count', 'count', { quantity: 100, countKind: 'exact' });
  await move('a', 'split', 'split', { quantity: 40, tankId: 'u' });
  await move('a', 'late-check', 'check', { outcome: 'swimming', quantity: 100, countKind: 'estimated' });
  assert.equal(state['fryBatches/a'].quantity, 60);
  assert.equal(state['fryBatches/a'].countKind, 'exact');
  assert.equal(state['fryBatches/split'].quantity, 40);
  assert.equal(state['fryBatches/a'].firstCheck.quantity, 100);
});

test('unassigned pair filter only includes pairs without a stored tank assignment', () => {
  const { load } = isolatedStore();
  const { matchesPairTank } = load('src/v2/utils/breeding.ts');
  const pairs = [
    { id: 'old1' },
    { id: 'old2', tankId: '' },
    { id: 'old3', tankId: null },
    { id: 'new', tankId: 'tank-1' },
    { id: 'archived-location', tankId: 'missing-tank' },
  ];
  assert.deepEqual(
    pairs.filter((p) => matchesPairTank(p, 'unassigned')).map((p) => p.id),
    ['old1', 'old2', 'old3'],
  );
  assert.deepEqual(
    pairs.filter((p) => matchesPairTank(p, 'assigned')).map((p) => p.id),
    ['new', 'archived-location'],
  );
  assert.equal(pairs.filter((p) => matchesPairTank(p, '')).length, 5);
});

test('incubator intake accepts three species with no pair, dates or known quantities and can count independently', async () => {
  const { service, state, move, utils } = harness();
  state['fishes/blue'] = { name: 'Mavi Prenses' };
  state['fishes/dolphin'] = { name: 'Yunus' };
  state['fishes/white'] = { name: 'Beyaz Prenses' };
  const input = {
    kind: 'incubation',
    tankId: null,
    notes: 'Kuluçka 1',
    groups: ['blue', 'dolphin', 'white'].map((fishTypeId) => ({
      id: fishTypeId,
      fishTypeId,
      countKind: 'unknown',
      quantity: null,
    })),
  };
  await service.startUnassignedBatches(input);
  await service.startUnassignedBatches(input);
  for (const g of input.groups) {
    const b = state['fryBatches/' + g.id];
    assert.equal(b.pairId, null);
    assert.equal(b.quantity, null);
    assert.equal(b.eggQuantity, null);
    assert.equal(b.eggCollectedOn, '');
    assert.equal(b.freeSwimmingOn, null);
    assert.equal(b.stage, 'eggs');
    assert.equal(b.trackingVersion, undefined);
    assert.equal(state['spawnEvents/' + g.id], undefined);
  }
  assert.equal((await service.getUndatedBatches()).length, 3);
  await move('blue', 'blue-count', 'count', { quantity: 23, countKind: 'estimated' });
  assert.equal(state['fryBatches/blue'].quantity, 23);
  assert.equal(state['fryBatches/dolphin'].quantity, null);
  assert.equal(
    utils.pairPerformance(
      'p',
      Object.values(state).filter((b) => b.schemaVersion === 1),
    ).total,
    0,
  );
  await move('blue', 'stock-blue', 'stock', { quantity: 10, tankId: 't', grade: 'Piç' });
  const stock = state['tankStocks/' + state['fryMovements/stock-blue'].stockId];
  assert.equal(stock.quantity, 10);
  assert.equal(stock.ageUncertain, true);
  assert.equal(stock.fryAgeFrom, undefined);
  assert.equal(state['fryBatches/blue'].quantity, 13);
});
test('pair history includes new batches and old standalone events without using reused pair codes', async () => {
  const { service, state, input, utils } = harness();
  await service.startBatch('new', input);
  const batches = [
    { ...state['fryBatches/new'], id: 'new' },
    { id: 'other', pairId: 'other', pairCode: '18', eggCollectedOn: '2026-01-01' },
  ];
  const events = [
    { ...state['spawnEvents/new'], id: 'new' },
    { id: 'legacy', pairId: 'p' },
    { id: 'not-linked', pairId: 'other' },
  ];
  const history = utils.pairFryHistory('p', batches, events);
  assert.equal(history.batches.map((b) => b.id).join(','), 'new');
  assert.equal(history.events.map((e) => e.id).join(','), 'legacy');
});
test('out-of-order count is recorded without inventing a swimming date', async () => {
  const { service, state, input, move } = harness();
  await service.startBatch('b', input);
  await move('b', 'old-count', 'count', { date: '2025-12-31', quantity: 15, countKind: 'estimated' });
  assert.equal(state['fryBatches/b'].quantity, 15);
  assert.equal(state['fryBatches/b'].freeSwimmingOn, null);
  assert.equal(state['fryMovements/old-count'].timingWarning, true);
});


test('seven independent egg records can share one destination and keep original parent tank after changes', async () => {
  const { service, state, input, move } = harness();
  state['breedingPairs/p'].tankId = 't';
  state['breedingPairs/p'].sectionId = 'main';
  state['tanks/t'].name = 'D2';
  state['tanks/u'].name = 'YT18';
  for (let i = 0; i < 7; i++) {
    await service.startBatch('egg-' + i, { ...input, tankId: 'u', countKind: 'unknown', quantity: null });
    assert.equal(state['fryBatches/egg-' + i].sourceTankLabel, 'D2');
    assert.equal(state['fryBatches/egg-' + i].tankId, 'u');
    assert.equal(state['fryBatches/egg-' + i].eggQuantity, null);
  }
  state['breedingPairs/p'].tankId = 'u';
  state['tanks/t'].name = 'D99';
  await move('egg-0', 'move-0', 'transfer', { tankId: 't' });
  assert.equal(state['fryBatches/egg-0'].sourceTankLabel, 'D2');
  assert.equal(state['spawnEvents/egg-0'].sourceTankId, 't');
  assert.equal(state['fryMovements/move-0'].sectionId, 'main');
});
test('fry tank preferences and empty destinations are prioritized without excluding occupied tanks', async () => {
  const { load } = isolatedStore();
  const { fryTankOptions, isFryTank } = load('src/v2/utils/partitions.ts');
  const tanks = [
    { id: 'adult', name: 'D2', isActive: true },
    { id: 'yt', name: 'YT18', isActive: true },
    { id: 'large', name: 'FF20', isActive: true, fryTankPreferences: { main: true } },
    { id: 'free', name: 'FF21', isActive: true },
  ];
  const batches = Array.from({ length: 7 }, () => ({ tankId: 'large', stage: 'eggs' }));
  const options = fryTankOptions(tanks, [], [{ tankId: 'adult', isActive: true }], batches);
  assert.deepEqual(Array.from(options, (o) => o.id), ['yt|main','free|main','large|main','adult|main']);
  assert.match(options[2].name, /7 parti/);
  assert.equal(isFryTank({ ...tanks[1], fryTankPreferences: { main: false } }), false);
  const { service, state, tanks: tankService } = harness();
  await tankService.setFryTankPreference('t', 'main', true);
  assert.equal(state['tanks/t'].fryTankPreferences.main, true);
  assert.equal(state['breedingPairs/p'].pairCode, '18');
  assert.ok(service);
});


test('failed hatch releases only this batch, preserves history and leaves a shared tank occupied',async()=>{
 const {service,state,input,move}=harness();
 await service.startBatch('one',input);await service.startBatch('two',input);
 await move('one','waiting','check',{outcome:'pending'});
 assert.equal(state['fryBatches/one'].stage,'eggs');
 await move('one','failed1','check',{outcome:'failed'});
 await move('one','failed1','check',{outcome:'failed'});
 assert.equal(state['fryBatches/one'].stage,'closed');
 assert.equal(state['fryBatches/one'].firstCheck.outcome,'failed');
 assert.equal(state['fryBatches/one'].eggQuantity,300);
 assert.equal(state['fryBatches/two'].stage,'eggs');
 await move('two','swimming2','check',{outcome:'swimming',quantity:65,countKind:'exact'});
 assert.equal(state['fryBatches/two'].quantity,65);
});
test('failed hatch cannot silently discard a positive count',async()=>{
 const {service,state,input,move}=harness();await service.startBatch('a',input);
 await move('a','observed','count',{quantity:4,countKind:'exact'});
 await assert.rejects(move('a','failed','check',{outcome:'failed'}),/sayılmış/);
 assert.equal(state['fryBatches/a'].quantity,4);
});
