const { test } = require('node:test');
const assert = require('node:assert/strict');
const isolatedStore = require('./helpers/store.cjs');

function stateForTest() {
  const { load, state } = isolatedStore();
  state['breedingPairs/p'].tankId = 't';
  state['breedingPairs/p'].sectionId = 'main';
  const { startTestSpawn } = load('expo-pilot/src/features/testSpawn.ts');
  const { calendarDay } = load('src/v2/utils/reportPeriod.ts');
  return {
    state,
    startTestSpawn,
    db: { app: { options: { projectId: 'bomakvaryum-test' } } },
    input: {
      date: calendarDay(new Date()), pairId: 'p', fishTypeId: 'f',
      target: 'u|main', eggSite: 'aquarium', quantity: '', estimated: false,
    },
  };
}

test('Expo test spawn uses the pair tank and records one event, batch and movement on retry', async () => {
  const { state, startTestSpawn, db, input } = stateForTest();
  await startTestSpawn(db, 'own-tank', input);
  await startTestSpawn(db, 'own-tank', input);
  const batch = state['fryBatches/own-tank'];
  assert.equal(batch.tankId, 't');
  assert.equal(batch.sourceTankId, 't');
  assert.equal(batch.eggCountKind, 'unknown');
  assert.equal(batch.eggQuantity, null);
  assert.equal(state['spawnEvents/own-tank'].fryBatchId, 'own-tank');
  assert.equal(state['fryMovements/own-tank'].batchId, 'own-tank');
  assert.equal(Object.keys(state).filter((key) => key.startsWith('fryBatches/')).length, 1);
});

test('Expo test spawn validates the tile target, quantity and test-only project', async () => {
  const { state, startTestSpawn, db, input } = stateForTest();
  const tile = { ...input, eggSite: 'tile', quantity: '120', estimated: true };
  await assert.rejects(startTestSpawn({ app: { options: { projectId: 'other' } } }, 'other-project', tile), /test ortam/u);
  await assert.rejects(startTestSpawn(db, 'bad-section', { ...tile, target: 'u|missing' }), /hedef bölüm/u);
  await assert.rejects(startTestSpawn(db, 'bad-count', { ...tile, quantity: '12.5' }), /tam sayı/u);
  assert.equal(Object.keys(state).filter((key) => key.startsWith('fryBatches/')).length, 0);
  await startTestSpawn(db, 'tile', tile);
  assert.equal(state['fryBatches/tile'].tankId, 'u');
  assert.equal(state['fryBatches/tile'].eggCountKind, 'estimated');
  assert.equal(state['fryBatches/tile'].eggQuantity, 120);
});
