import {
  collection,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  query,
  runTransaction,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { categoryKey } from '../utils/expenseCategories';
import { currentRef } from './layoutService';

const collections = {
  tank: 'tanks',
  stock: 'tankStocks',
  pair: 'breedingPairs',
  batch: 'fryBatches',
  spawn: 'spawnEvents',
  customer: 'customers',
  supplier: 'suppliers',
  fish: 'fishes',
  fishCategory: 'fishCategories',
  expenseCategory: 'expenseCategories',
};
export type DeleteKind = keyof typeof collections;

type Row = DocumentData & { id: string };
const read = async (name: string): Promise<Row[]> =>
  (await getDocs(collection(db, name))).docs.map((d) => ({
    ...d.data(),
    id: d.id,
  }));
const itemsOf = (rows: Row[]): DocumentData[] =>
  rows.flatMap((r) => r.items || []);
const hasFish = (s: DocumentData) => s.quantity > 0 || s.unknown;

// Records that are still referenced stay; the returned reason is shown to the user.
export async function deleteBlocks(
  kind: DeleteKind,
): Promise<Map<string, string>> {
  const blocks = new Map<string, string>();
  const block = (id: unknown, reason: string) => {
    if (typeof id === 'string' && id && !blocks.has(id)) blocks.set(id, reason);
  };
  if (kind === 'tank') {
    const [
      layouts,
      stocks,
      pairs,
      batches,
      sales,
      purchases,
      movements,
      fryMovements,
    ] = await Promise.all(
      [
        'aquariumLayouts',
        'tankStocks',
        'breedingPairs',
        'fryBatches',
        'sales',
        'purchases',
        'tankMovements',
        'fryMovements',
      ].map(read),
    );
    for (const t of layouts.find((l) => l.id === 'current')?.plan?.tanks || [])
      block(t.id, 'Yerleşim planında');
    for (const s of stocks)
      block(s.tankId, hasFish(s) ? 'İçinde balık var' : 'Stok geçmişi var');
    for (const p of pairs)
      block(p.tankId, p.isActive ? 'Aktif çift var' : 'Çift geçmişi var');
    for (const b of batches) {
      block(
        b.tankId,
        b.stage !== 'closed' ? 'Açık yavru partisi var' : 'Yavru geçmişi var',
      );
      block(b.sourceTankId, 'Yavru kaynak tankı');
    }
    for (const i of itemsOf([...sales, ...purchases]))
      block(i.tankId, 'Satış/alışta geçiyor');
    for (const m of [...movements, ...fryMovements]) {
      block(m.tankId, 'Hareket geçmişi var');
      for (const output of Array.isArray(m.outputs) ? m.outputs : [])
        block(output?.tankId, 'Hareket geçmişi var');
    }
  } else if (kind === 'stock') {
    const [stocks, sales, purchases] = await Promise.all(
      ['tankStocks', 'sales', 'purchases'].map(read),
    );
    for (const s of stocks) {
      if (hasFish(s)) block(s.id, 'Stokta balık var');
      if (s.deathCount > 0) block(s.id, 'Ölüm kaydı var');
    }
    for (const r of [...sales, ...purchases])
      for (const id of [
        ...itemsOf([r]).map((i) => i.stockId),
        ...Object.keys(r.inventoryEffects || {}),
      ])
        block(id, 'Satış/alışta geçiyor');
  } else if (kind === 'pair') {
    const [pairs, batches, spawns, events] = await Promise.all(
      ['breedingPairs', 'fryBatches', 'spawnEvents', 'breedingPairEvents'].map(
        read,
      ),
    );
    for (const b of batches) {
      block(b.pairId, 'Yavru partisi var');
      block(b.sourcePairId, 'Yavru partisi var');
    }
    for (const e of spawns) block(e.pairId, 'Yumurta kaydı var');
    for (const e of events) {
      block(e.pairId, 'Eşleşme geçmişi var');
      block(e.nextPairId, 'Eşleşme geçmişi var');
    }
    for (const p of pairs)
      if (p.previousPairId) {
        block(p.id, 'Eşleşme geçmişi var');
        block(p.previousPairId, 'Eşleşme geçmişi var');
      }
  } else if (kind === 'batch') {
    const [batches, movements] = await Promise.all(
      ['fryBatches', 'fryMovements'].map(read),
    );
    for (const m of movements)
      if (m.type !== 'start') block(m.batchId, 'İşlem görmüş parti');
    for (const b of batches) {
      if (
        (b.stage !== 'eggs' &&
          !(b.intakeKind === 'existing' && b.stage === 'growing')) ||
        b.latestCheck ||
        b.firstCheck
      )
        block(b.id, 'İşlem görmüş parti');
      const sources = [b.parentBatchId, ...(b.sourceBatchIds || [])].filter(
        Boolean,
      );
      if (sources.length)
        [b.id, ...sources].forEach((id) => block(id, 'Başka partiye bağlı'));
    }
  } else if (kind === 'spawn') {
    const [spawns, batches, movements, stocks] = await Promise.all(
      ['spawnEvents', 'fryBatches', 'fryMovements', 'tankStocks'].map(read),
    );
    for (const e of spawns) {
      if (
        e.schemaVersion === 1 ||
        e.fryBatchId ||
        e.batchId ||
        e.stockId ||
        !e.pairId
      )
        block(e.id, 'Parti/stok bağlantısını kontrol edin');
    }
    for (const b of batches) {
      block(b.spawnEventId, 'Yavru partisi var');
      block(b.id, 'Yavru partisine bağlı');
    }
    for (const m of movements) {
      block(m.spawnEventId, 'Yavru hareketi var');
      block(m.batchId, 'Yavru hareketi var');
    }
    for (const s of stocks)
      for (const id of s.frySourceIds || []) block(id, 'Stok geçmişinde var');
  } else if (kind === 'customer') {
    const [sales, payments, expenses] = await Promise.all(
      ['sales', 'collections', 'expenses'].map(read),
    );
    for (const s of sales) block(s.customerId, 'Satışı var');
    for (const p of payments) block(p.customerId, 'Tahsilatı var');
    for (const e of expenses) block(e.relatedPartyId, 'Giderde geçiyor');
  } else if (kind === 'supplier') {
    const [purchases, expenses] = await Promise.all(
      ['purchases', 'expenses'].map(read),
    );
    for (const p of purchases) block(p.supplierId, 'Alışı var');
    for (const e of expenses) block(e.relatedPartyId, 'Giderde geçiyor');
  } else if (kind === 'fish') {
    const [stocks, sales, purchases, pairs, batches, suppliers] =
      await Promise.all(
        [
          'tankStocks',
          'sales',
          'purchases',
          'breedingPairs',
          'fryBatches',
          'suppliers',
        ].map(read),
      );
    for (const s of stocks) block(s.fishTypeId, 'Stok kaydı var');
    for (const i of itemsOf([...sales, ...purchases]))
      block(i.fishId || i.fishTypeId, 'Satış/alışta geçiyor');
    for (const p of pairs) {
      block(p.maleFishId, 'Üretimde kullanılıyor');
      block(p.femaleFishId, 'Üretimde kullanılıyor');
    }
    for (const b of batches) block(b.fishTypeId, 'Üretimde kullanılıyor');
    for (const s of suppliers)
      for (const id of s.fishIds || []) block(id, 'Tedarikçide seçili');
  } else if (kind === 'fishCategory') {
    const [fishes, sales] = await Promise.all(['fishes', 'sales'].map(read));
    for (const f of fishes) block(f.categoryId, 'Balık türü var');
    for (const i of itemsOf(sales)) block(i.categoryId, 'Satışta geçiyor');
  } else {
    const [categories, expenses] = await Promise.all(
      ['expenseCategories', 'expenses'].map(read),
    );
    const used = new Set(
      expenses.map((e) => categoryKey(e.category)).filter(Boolean),
    );
    for (const c of categories)
      if (used.has(categoryKey(c.name)) || used.has(categoryKey(c.id)))
        block(c.id, 'Giderde kullanılıyor');
  }
  return blocks;
}

async function removeOne(kind: DeleteKind, id: string) {
  const target = doc(db, collections[kind], id);
  // Transactions cannot query, so remaining egg dates are read first.
  let lastEgg = '';
  if (kind === 'batch' || kind === 'spawn') {
    const row = (await getDoc(target)).data();
    const pairId = row?.pairId;
    const eventId = kind === 'spawn' ? id : row?.spawnEventId || id;
    if (pairId)
      lastEgg =
        (
          await getDocs(
            query(collection(db, 'spawnEvents'), where('pairId', '==', pairId)),
          )
        ).docs
          .filter((d) => d.id !== eventId)
          .map((d) => d.data().eggCollectedOn)
          .filter(
            (date): date is string =>
              typeof date === 'string' && /^\d{4}-\d\d-\d\d$/.test(date),
          )
          .sort()
          .pop() || '';
  }
  await runTransaction(db, async (tx) => {
    const row = (await tx.get(target)).data();
    if (!row) return;
    if (kind === 'tank') {
      const plan = (await tx.get(currentRef())).data()?.plan;
      if (plan?.tanks?.some((t: { id: string }) => t.id === id))
        throw Error('Yerleşim planında');
    } else if (kind === 'stock') {
      if (hasFish(row)) throw Error('Stokta balık var');
    } else if (kind === 'pair') {
      if (row.lastEggCollectedOn) throw Error('Yumurta kaydı var');
      const code = encodeURIComponent(
        String(row.pairCode || '').toLocaleLowerCase('tr-TR'),
      );
      const index = doc(db, 'breedingPairCodes', code);
      if ((await tx.get(index)).data()?.pairId === id) tx.delete(index);
    } else if (kind === 'batch') {
      if (
        (row.stage !== 'eggs' &&
          !(row.intakeKind === 'existing' && row.stage === 'growing')) ||
        row.latestCheck ||
        row.firstCheck
      )
        throw Error('İşlem görmüş parti');
      if (row.pairId) {
        const pair = doc(db, 'breedingPairs', row.pairId);
        if ((await tx.get(pair)).exists())
          tx.update(pair, { lastEggCollectedOn: lastEgg });
      }
      if (row.spawnEventId || row.pairId)
        tx.delete(doc(db, 'spawnEvents', row.spawnEventId || id));
      tx.delete(doc(db, 'fryMovements', id));
    } else if (kind === 'spawn') {
      if (
        row.schemaVersion === 1 ||
        row.fryBatchId ||
        row.batchId ||
        row.stockId ||
        !row.pairId
      )
        throw Error('Parti/stok bağlantısını kontrol edin');
      const linked = await tx.get(doc(db, 'fryBatches', id));
      if (linked.exists()) throw Error('Yavru partisi var');
      const pair = doc(db, 'breedingPairs', row.pairId);
      if ((await tx.get(pair)).exists())
        tx.update(pair, { lastEggCollectedOn: lastEgg });
    }
    tx.delete(target);
  });
}

export async function deleteRecords(kind: DeleteKind, ids: string[]) {
  const blocks = await deleteBlocks(kind);
  const failed = new Map<string, string>();
  for (const id of ids) {
    try {
      const reason = blocks.get(id);
      if (reason) throw Error(reason);
      await removeOne(kind, id);
    } catch (error) {
      failed.set(id, error instanceof Error ? error.message : 'Silinemedi');
    }
  }
  return failed;
}
