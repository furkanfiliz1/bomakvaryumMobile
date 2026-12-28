import { stockKey, resolveSection, intakeKey } from '../utils/partitions';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  runTransaction,
  Timestamp,
  DocumentData,
} from 'firebase/firestore';
import { db } from '../config/firebase';

type Kind = 'sales' | 'purchases';

// Persist the exact inventory effect so an edit can reverse it once, including gifts.
export async function saveInventoryDocument(
  kind: Kind,
  id: string,
  data: DocumentData | null,
  create = false,
): Promise<void> {
  if (data && !Array.isArray(data.items)) throw new Error('Güncelleme tüm ürün kalemlerini içermelidir');
  const recordRef = doc(db, kind, id);
  const items: DocumentData[] = (data?.items || []).map((item: DocumentData) => ({ ...item }));
  const legacyItems = items.filter((i) => i.legacyStock === true);
  if (
    legacyItems.length &&
    (kind !== 'sales' || legacyItems.length !== items.length || legacyItems.some((i) => !i.tankId || !i.stockId))
  )
    throw Error('Eski stok satışı ayrı kaydedilmeli ve stok kimliği seçilmeli.');
  const effects: Record<string, number> = {};
  const costs: Record<string, number> = {};
  const seeds: Record<string, DocumentData> = {};
  for (const item of items) {
    if (!item.tankId) continue;
    const fishId = kind === 'sales' ? item.fishId : item.fishTypeId;
    const size = item.size || 'medium';
    const quantities = kind === 'sales' ? [item.quantity, item.gift || 0] : [item.qty];
    if (quantities.some((value) => !Number.isSafeInteger(Number(value)) || Number(value) < 0))
      throw new Error('Geçersiz stok miktarı');
    const amount = kind === 'sales' ? Number(item.quantity) + Number(item.gift || 0) : Number(item.qty);
    if (!fishId || !Number.isSafeInteger(amount) || amount < 0) throw new Error('Geçersiz stok miktarı');
    let stockId: string = item.stockId || '';
    const sectionId = item.sectionId || 'main';
    if (!stockId && kind === 'purchases' && item.sectionId) {
      stockId = await intakeKey(
        stockKey(item.tankId, sectionId, fishId, item.grade || '', size, 'purchase', 'exact'),
        {},
        async (id) => (await getDoc(doc(db, 'tankStocks', id))).data(),
      );
    }
    if (!stockId) {
      const matches = await getDocs(
        query(
          collection(db, 'tankStocks'),
          where('tankId', '==', item.tankId),
          where('fishTypeId', '==', fishId),
          where('size', '==', size),
        ),
      );
      if (matches.size > 1) throw Error('Birden fazla grup var. Stok kaydını seçin.');
      if (matches.empty && kind === 'sales') throw Error('Tank stok kaydı bulunamadı');
      stockId = matches.empty
        ? [item.tankId, fishId, size].map((v) => encodeURIComponent(v)).join('~')
        : matches.docs[0].id;
    }
    item.stockId = stockId;
    if (!stockId || stockId.includes('/') || Object.prototype.hasOwnProperty.call(Object.prototype, stockId))
      throw Error('Geçersiz stok kimliği.');
    const prior = seeds[stockId];
    if (
      prior &&
      (prior.tankId !== item.tankId ||
        prior.fishTypeId !== fishId ||
        prior.sectionId !== sectionId ||
        prior.size !== size)
    )
      throw Error('Aynı stokta farklı ürünler olamaz.');
    seeds[stockId] = {
      tankId: item.tankId,
      sectionId,
      grade: item.grade || '',
      origin: 'purchase',
      fishTypeId: fishId,
      size,
      quantity: 0,
      unitCost: 0,
      totalCost: 0,
      tankName: item.tankName || '',
      fishTypeName: item.fishName || '',
      categoryName: item.categoryName || '',
      deathCount: 0,
      totalDeathLoss: 0,
    };

    if (kind === 'purchases') {
      const price = Number(item.unitCost ?? item.unitPrice);
      if (!Number.isFinite(price) || price < 0) throw new Error('Geçersiz maliyet');
      costs[stockId] = (costs[stockId] || 0) + amount * price;
    }
    effects[stockId] = (effects[stockId] || 0) + (kind === 'sales' ? -amount : amount);
  }
  await runTransaction(db, async (tx) => {
    const previous = await tx.get(recordRef);
    if (create && previous.exists()) return; // retry with the same operation id
    if (!create && !previous.exists()) throw new Error('Kayıt bulunamadı');
    const old = previous.data();
    if (old && !create) {
      // Also check legacy payments, which have no paymentRevision.
      const paymentKind = kind === 'sales' ? 'collections' : 'purchase_payments';
      const link = kind === 'sales' ? 'saleId' : 'purchaseId';
      const payments = await getDocs(query(collection(db, paymentKind), where(link, '==', id)));
      if (payments.docs.length) throw Error('Ödemesi bulunan belge düzenlenemez veya silinemez.');
    }

    if (old && !old.inventoryVersion && old.items?.some((item: DocumentData) => item.tankId)) {
      throw new Error('Eski kaydın stok hareketi önce mutabakat gerektiriyor');
    }
    if (old && data && !!old.items?.some((i: DocumentData) => i.legacyStock === true) !== !!legacyItems.length)
      throw Error('Satışın eski/güncel stok kapsamı değiştirilemez.');
    const oldEffects: Record<string, number> = old?.inventoryEffects || {};
    const stockIds = [...new Set([...Object.keys(effects), ...Object.keys(oldEffects)])];
    const stocks = await Promise.all(stockIds.map((stockId) => tx.get(doc(db, 'tankStocks', stockId))));
    const layout = (await tx.get(doc(db, 'aquariumLayouts', 'current'))).data();
    const scope = layout?.inventoryId;
    const ids = [...new Set(stocks.map((s, i) => s.data()?.tankId || seeds[stockIds[i]]?.tankId).filter(Boolean))];
    const tankDocs = await Promise.all(ids.map((t) => tx.get(doc(db, 'tanks', t))));
    const tanks = new Map(tankDocs.map((t) => [t.id, t.data()]));
    const updates = stocks.map((snapshot, index) => {
      const stockId = stockIds[index];
      if (!snapshot.exists() && (!seeds[stockId] || kind !== 'purchases' || oldEffects[stockId]))
        throw new Error('Bağlı stok kaydı bulunamadı');
      const stock = snapshot.data() || seeds[stockId];
      const tank = tanks.get(stock.tankId);
      const requested = items.filter((i) => i.stockId === stockId);
      const previouslyLegacy = !!old?.items?.some((i: DocumentData) => i.stockId === stockId && i.legacyStock === true);
      const legacy =
        kind === 'sales' && (requested.length ? requested.every((i) => i.legacyStock === true) : previouslyLegacy);
      if (legacy) {
        if (
          !scope ||
          !tank ||
          tank.isActive === false ||
          tank.inventoryId ||
          stock.inventoryId ||
          !snapshot.exists() ||
          (tank.legacyClosed && (!previouslyLegacy || (effects[stockId] || 0) < (oldEffects[stockId] || 0)))
        )
          throw Error('Eski stok tankı kapalı veya geçersiz.');
        if (oldEffects[stockId] !== undefined && !previouslyLegacy)
          throw Error('Mevcut satışın stok kapsamı değiştirilemez.');
      } else if (
        !tank ||
        tank.isActive === false ||
        tank.inventoryId !== scope ||
        (scope && !layout?.plan?.tanks?.some((p: { id: string }) => p.id === stock.tankId)) ||
        (snapshot.exists() && stock.inventoryId !== scope) ||
        previouslyLegacy
      )
        throw Error('Arşiv veya pasif tank ile stok işlemi yapılamaz.');
      if (stock.unknown) throw Error('Önce sayım yapın.');
      if (!resolveSection(tank, stock.sectionId || 'main')) throw Error('Bölme değişti.');
      if (scope && !snapshot.exists()) stock.inventoryId = scope;
      for (const item of items.filter((i) => i.stockId === stockId)) {
        if (
          stock.tankId !== item.tankId ||
          stock.fishTypeId !== (item.fishId || item.fishTypeId) ||
          (stock.size || 'medium') !== (item.size || 'medium') ||
          (item.sectionId && item.sectionId !== (stock.sectionId || 'main')) ||
          (item.grade !== undefined && item.grade !== (stock.grade || ''))
        )
          throw Error('Kalem ve stok bilgisi uyuşmuyor.');
        if (kind === 'purchases' && scope && (stock.origin !== 'purchase' || stock.estimated))
          throw Error('Alış için geçerli bir hedef seçin.');
        if (
          kind === 'sales' &&
          item.unitCost !== undefined &&
          oldEffects[stockId] === undefined &&
          Number(item.unitCost) !== Number(stock.unitCost || 0)
        )
          throw Error('Maliyet değişti. Stoku yeniden seçin.');
      }
      const quantity = Number(stock.quantity) + (effects[stockId] || 0) - (oldEffects[stockId] || 0);
      if (!Number.isSafeInteger(quantity) || quantity < 0) throw new Error('Stok yetersiz');
      const totalCost =
        kind === 'purchases'
          ? Number(stock.quantity) * Number(stock.unitCost || 0) +
            (costs[stockId] || 0) -
            (old?.inventoryCosts?.[stockId] || 0)
          : quantity * Number(stock.unitCost || 0);
      if (totalCost < 0 || (quantity === 0 && Math.abs(totalCost) > 0.01))
        throw new Error('Alış maliyeti mutabakat gerektiriyor');
      return {
        ref: snapshot.ref,
        exists: snapshot.exists(),
        seed: stock,
        quantity,
        totalCost,
        unitCost: quantity ? totalCost / quantity : Number(stock.unitCost || 0),
      };
    });
    // Firestore requires all reads before writes.
    for (const update of updates) {
      const fields = {
        quantity: update.quantity,
        version: Number(update.seed.version || 0) + 1,
        totalCost: update.totalCost,
        unitCost: update.unitCost,
        lastUpdated: Timestamp.now(),
      };
      if (update.exists) tx.update(update.ref, fields);
      else tx.set(update.ref, { ...update.seed, ...fields });
    }
    if (data)
      tx.set(recordRef, {
        ...old,
        ...data,
        items,
        inventoryVersion: 1,
        inventoryEffects: effects,
        inventoryCosts: costs,
        createdAt: old?.createdAt || Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    else tx.delete(recordRef);
  });
}

