import { db } from '../config/firebase';
import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  where,
  runTransaction,
  Timestamp,
  DocumentData,
} from 'firebase/firestore';
import type { Tank, TankFormData, TankStock } from '../types/tank';
import { activeTank, currentRef, newId } from './layoutService';
import { sectionName, resolveSection } from '../utils/partitions';
import type { Published } from '../types/layout';

type Row = { id: string; data: () => DocumentData };
function tanksFrom(rows: Row[], published?: Published) {
  const inventory = published?.inventoryId;
  const planned = new Set(published?.plan?.tanks?.map((t) => t.id));
  return rows
    .map((row) => {
      const d = row.data(),
        archived = d.inventoryId !== inventory || (!!d.legacyRemoved && !planned.has(row.id));
      return {
        ...d,
        id: row.id,
        code: d.code || '',
        name: d.name || '',
        isActive: !archived && d.isActive !== false,
        archived,
        legacyOpen: archived && !d.inventoryId && d.isActive !== false && !d.legacyClosed,
      } as Tank;
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true }));
}
function stocksFrom(rows: Row[], tanks: Tank[], fishes: Row[] = [], categories: Row[] = [], archive = false) {
  const fishCatalog = new Map(fishes.map((r) => [r.id, r.data()]));
  const categoryCatalog = new Map(categories.map((r) => [r.id, r.data()]));
  const active = new Map(tanks.filter((t) => (archive ? t.archived : t.isActive)).map((t) => [t.id, t]));
  return rows
    .flatMap((row) => {
      const s = row.data(),
        tank = active.get(s.tankId);
      if (!tank || (tank.inventoryId || undefined) !== (s.inventoryId || undefined)) return [];
      return [
        {
          ...s,
          id: row.id,
          fishTypeName: s.fishTypeName || fishCatalog.get(s.fishTypeId)?.name || '',
          categoryName:
            s.categoryName ||
            categoryCatalog.get(fishCatalog.get(s.fishTypeId)?.categoryId)?.name ||
            fishCatalog.get(s.fishTypeId)?.categoryName ||
            '',
          estimated: !!s.estimated,
          unknown: !!s.unknown,
          tankName: resolveSection(tank, s.sectionId)?.label || tank.name,
          sectionName: resolveSection(tank, s.sectionId)?.label ? '' : sectionName(tank, s.sectionId),
          quantity: Number(s.quantity || 0),
          unitCost: Number(s.unitCost || 0),
          totalCost: Number(s.totalCost || 0),
          estimatedPrice: Number(s.estimatedPrice || 0),
          deathCount: Number(s.deathCount || 0),
          totalDeathLoss: Number(s.totalDeathLoss || 0),
          size: s.size || 'medium',
        } as TankStock,
      ];
    })
    .sort((a, b) => a.tankName!.localeCompare(b.tankName!, 'tr', { numeric: true }));
}
export type InventoryView = { published?: Published; tanks: Tank[]; stocks: TankStock[]; archivedStocks?: TankStock[] };
export function watchInventory(ready: (value: InventoryView) => void, failed: (e: Error) => void) {
  let layout: Published | undefined,
    loaded = false,
    t: Row[] | undefined,
    s: Row[] | undefined,
    fishes: Row[] | undefined,
    categories: Row[] | undefined;
  function update() {
    if (!t || !s || !fishes || !categories || !loaded) return;
    const tanks = tanksFrom(t, layout);
    ready({
      tanks,
      stocks: stocksFrom(s, tanks, fishes, categories),
      archivedStocks: stocksFrom(s, tanks, fishes, categories, true),
      published: layout,
    });
  }
  const stop = [
    onSnapshot(
      collection(db, 'fishes'),
      (snap) => {
        fishes = snap.docs;
        update();
      },
      failed,
    ),
    onSnapshot(
      collection(db, 'fishCategories'),
      (snap) => {
        categories = snap.docs;
        update();
      },
      failed,
    ),
    onSnapshot(
      currentRef(),
      (snap) => {
        layout = snap.data() as Published | undefined;
        loaded = true;
        update();
      },
      failed,
    ),
    onSnapshot(
      collection(db, 'tanks'),
      (snap) => {
        t = snap.docs;
        update();
      },
      failed,
    ),
    onSnapshot(
      collection(db, 'tankStocks'),
      (snap) => {
        s = snap.docs;
        update();
      },
      failed,
    ),
  ];
  return () => stop.forEach((f) => f());
}
export const tankService = {
  async setFryTankPreference(id: string, slot: string, enabled: boolean) {
    await runTransaction(db, async (tx) => {
      const tank = await activeTank(tx, id, slot);
      const part = resolveSection(tank, slot)!;
      tx.update(doc(db, 'tanks', id), {
        fryTankPreferences: { ...tank.fryTankPreferences, [part.id]: enabled },
        updatedAt: Timestamp.now(),
      });
    });
  },
  async getInventoryView(): Promise<InventoryView> {
    const [settings, list, rows, fishes, categories] = await Promise.all(
      ['aquariumLayouts', 'tanks', 'tankStocks', 'fishes', 'fishCategories'].map((name) =>
        getDocs(collection(db, name)),
      ),
    );
    const published = settings.docs.find((d) => d.id === 'current')?.data() as Published | undefined;
    const tanks = tanksFrom(list.docs, published);
    return {
      published,
      tanks,
      stocks: stocksFrom(
        rows.docs,
        tanks.map((t) => ({ ...t, isActive: !t.archived })),
        fishes.docs,
        categories.docs,
      ),
      archivedStocks: stocksFrom(rows.docs, tanks, fishes.docs, categories.docs, true),
    };
  },
  async getAllTanks() {
    const [list, settings] = await Promise.all([
      getDocs(collection(db, 'tanks')),
      getDocs(collection(db, 'aquariumLayouts')),
    ]);
    return tanksFrom(list.docs, settings.docs.find((d) => d.id === 'current')?.data() as Published | undefined);
  },
  async getActiveTanks() {
    return (await this.getAllTanks()).filter((t) => t.isActive);
  },
  async getTankStocks(tankId?: string) {
    const [tanks, rows, fishes, categories] = await Promise.all([
      this.getAllTanks(),
      getDocs(collection(db, 'tankStocks')),
      getDocs(collection(db, 'fishes')),
      getDocs(collection(db, 'fishCategories')),
    ]);
    return stocksFrom(rows.docs, tanks, fishes.docs, categories.docs).filter((s) => !tankId || s.tankId === tankId);
  },
  async getArchivedTankStocks() {
    const [tanks, rows, fishes, categories] = await Promise.all([
      this.getAllTanks(),
      getDocs(collection(db, 'tankStocks')),
      getDocs(collection(db, 'fishes')),
      getDocs(collection(db, 'fishCategories')),
    ]);
    return stocksFrom(rows.docs, tanks, fishes.docs, categories.docs, true);
  },
  async setLegacyTankRemoved(id: string, removed: boolean, unplaced = false) {
    // An empty old manual tank may be hidden without deleting its documents or historical references.
    const refs = await Promise.all(
      ['tankStocks', 'breedingPairs', 'fryBatches'].map((name) =>
        getDocs(query(collection(db, name), where('tankId', '==', id))),
      ),
    );
    await runTransaction(db, async (tx) => {
      const target = doc(db, 'tanks', id);
      const t = (await tx.get(target)).data();
      const live = (await tx.get(currentRef())).data();
      if (
        !live?.inventoryId ||
        !t ||
        (unplaced && !Array.isArray(live.plan?.tanks)) ||
        (unplaced ? t.inventoryId !== live.inventoryId || !removed : !!t.inventoryId) ||
        live.plan?.tanks?.some((p: { id: string }) => p.id === id)
      )
        throw Error('Sadece uygun ve yerleşim dışındaki tanklar kaldırılabilir.');
      const checks = await Promise.all(
        refs.map((snap, i) =>
          Promise.all(
            snap.docs.map(async (row) => {
              const v = (await tx.get(doc(db, ['tankStocks', 'breedingPairs', 'fryBatches'][i], row.id))).data();
              return (
                !!v &&
                (i === 0 ? Number(v.quantity || 0) !== 0 || !!v.unknown : i === 1 ? !!v.isActive : v.stage !== 'closed')
              );
            }),
          ),
        ),
      );
      if (removed && checks.some((rows) => rows.some(Boolean)))
        throw Error('Önce stok, aktif çift ve açık yavru partilerini temizleyin.');
      tx.update(target, {
        legacyRemoved: removed,
        legacyClosed: true,
        ...(unplaced ? { isActive: false } : {}),
        updatedAt: Timestamp.now(),
      });
    });
  },
  async removeUnplacedTank(id: string, expected: TankStock[], operationId: string) {
    const names = ['tankStocks', 'breedingPairs', 'fryBatches'];
    const refs = await Promise.all(
      names.map((name) => getDocs(query(collection(db, name), where('tankId', '==', id)))),
    );
    await runTransaction(db, async (tx) => {
      const history = doc(db, 'tankMovements', operationId);
      if ((await tx.get(history)).exists()) return;
      const tankRef = doc(db, 'tanks', id);
      const tank = (await tx.get(tankRef)).data();
      const live = (await tx.get(currentRef())).data();
      if (
        !live?.inventoryId ||
        !Array.isArray(live.plan?.tanks) ||
        !tank ||
        tank.inventoryId !== live.inventoryId ||
        tank.legacyRemoved ||
        live.plan.tanks.some((p: { id: string }) => p.id === id)
      )
        throw Error('Sadece güncel yerleşim dışındaki tanklar silinebilir.');
      const [stocks, pairs, batches] = await Promise.all(
        refs.map((snap, i) =>
          Promise.all(
            snap.docs.map(async (row) => {
              const ref = doc(db, names[i], row.id);
              return { id: row.id, ref, data: (await tx.get(ref)).data() };
            }),
          ),
        ),
      );
      if (pairs.some((r) => r.data?.isActive) || batches.some((r) => r.data && r.data.stage !== 'closed'))
        throw Error('Aktif çift veya açık yavru partisi var.');
      const positive = stocks.filter((r) => r.data && (Number(r.data.quantity || 0) !== 0 || r.data.unknown));
      const byId = new Map(expected.filter((s) => s.quantity !== 0 || s.unknown).map((s) => [s.id, s]));
      if (
        positive.length !== byId.size ||
        positive.some(({ id: stockId, data: s }) => {
          const before = byId.get(stockId);
          return (
            !s ||
            !before ||
            s.tankId !== id ||
            s.inventoryId !== live.inventoryId ||
            Number(s.quantity || 0) !== before.quantity ||
            !!s.unknown !== !!before.unknown ||
            !!s.estimated !== !!before.estimated ||
            (s.version || 0) !== (before.version || 0)
          );
        })
      )
        throw Error('Stok değişti. Listeyi yenileyip tekrar silin.');
      const at = Timestamp.now();
      for (const row of positive) {
        tx.update(row.ref, {
          quantity: 0,
          unknown: false,
          totalCost: 0,
          version: (row.data?.version || 0) + 1,
          lastUpdated: at,
        });
      }
      tx.update(tankRef, { legacyRemoved: true, legacyClosed: true, isActive: false, updatedAt: at });
      tx.set(history, {
        type: 'correction',
        reason: 'unplaced-tank-removal',
        tankId: id,
        at,
        removedStocks: positive.map(({ id: stockId, data: s }) => ({
          stockId,
          quantity: Number(s?.quantity || 0),
          unknown: !!s?.unknown,
          estimated: !!s?.estimated,
        })),
      });
    });
  },
  async setLegacyTankClosed(id: string, closed: boolean, operationId: string) {
    return runTransaction(db, async (tx) => {
      const history = doc(db, 'tankMovements', operationId);
      if ((await tx.get(history)).exists()) return;
      const ref = doc(db, 'tanks', id);
      const t = (await tx.get(ref)).data();
      const live = (await tx.get(currentRef())).data();
      if (!live?.inventoryId || !t || t.inventoryId || t.isActive === false)
        throw Error('Yalnız eski manuel tanklar mutabakata kapatılabilir.');
      tx.update(ref, {
        legacyClosed: closed,
        ...(!closed ? { legacyRemoved: false } : {}),
        updatedAt: Timestamp.now(),
      });
      tx.set(history, { type: closed ? 'legacy-close' : 'legacy-reopen', tankId: id, at: Timestamp.now() });
    });
  },
  getAllTankStocks() {
    return this.getTankStocks();
  },
  async addTank(data: TankFormData) {
    const id = newId();
    await runTransaction(db, async (tx) => {
      if ((await tx.get(currentRef())).exists()) throw Error('Yeni akvaryumu Yerleşim ekranından ekleyin.');
      const now = Timestamp.now();
      tx.set(doc(db, 'tanks', id), { ...data, isActive: true, createdAt: now, updatedAt: now });
    });
    return id;
  },
  async updateTank(id: string, data: Partial<TankFormData>) {
    await runTransaction(db, async (tx) => {
      const r = doc(db, 'tanks', id),
        s = (await tx.get(r)).data();
      if (!s || (await tx.get(currentRef())).exists() || s.inventoryId)
        throw Error('Bu tank yalnızca yerleşimden yönetilebilir.');
      tx.update(r, { ...data, updatedAt: Timestamp.now() });
    });
  },
  async deactivateTank(id: string) {
    const rows = await Promise.all(
      ['tankStocks', 'breedingPairs', 'fryBatches'].map((n) => getDocs(collection(db, n))),
    );
    if (
      rows.some((r, i) =>
        r.docs.some((d) => {
          const v = d.data();
          return (
            v.tankId === id && (i === 0 ? v.quantity > 0 || v.unknown : i === 1 ? v.isActive : v.stage !== 'closed')
          );
        }),
      )
    )
      throw Error('Önce balıkları, çiftleri ve açık partileri taşıyın.');
    await runTransaction(db, async (tx) => {
      const r = doc(db, 'tanks', id),
        s = (await tx.get(r)).data();
      if (!s || (await tx.get(currentRef())).exists() || s.inventoryId)
        throw Error('Bu tank yalnızca yerleşimden yönetilebilir.');
      tx.update(r, { isActive: false, updatedAt: Timestamp.now() });
    });
  },
};

