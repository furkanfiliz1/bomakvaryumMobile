import { collection, doc, getDocs, query, where, runTransaction, Timestamp, DocumentData } from 'firebase/firestore';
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
  const items = data?.items || [];
  const effects: Record<string, number> = {};
  const costs: Record<string, number> = {};
  const seeds: Record<string, DocumentData> = {};
  for (const item of items) {
    if (!item.tankId) continue;
    const fishId = kind === 'sales' ? item.fishId : item.fishTypeId;
    const size = item.size || 'medium';
    const quantities = kind === 'sales' ? [item.quantity, item.gift || 0] : [item.qty];
    if (quantities.some(value => !Number.isSafeInteger(Number(value)) || Number(value) < 0)) throw new Error('Geçersiz stok miktarı');
    const amount = kind === 'sales' ? Number(item.quantity) + Number(item.gift || 0) : Number(item.qty);
    if (!fishId || !Number.isSafeInteger(amount) || amount < 0) throw new Error('Geçersiz stok miktarı');
    const matches = await getDocs(
      query(
        collection(db, 'tankStocks'),
        where('tankId', '==', item.tankId),
        where('fishTypeId', '==', fishId),
        where('size', '==', size),
      ),
    );
    if (matches.size > 1) throw new Error('Aynı tank, tür ve boy için birden fazla stok kaydı var');
    if (matches.empty && kind === 'sales') throw new Error('Tank stok kaydı bulunamadı');
    const stockId = matches.empty
      ? [item.tankId, fishId, size].map((value) => encodeURIComponent(value)).join('~')
      : matches.docs[0].id;
    seeds[stockId] = {
      tankId: item.tankId,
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
    if (old && !old.inventoryVersion && old.items?.some((item: DocumentData) => item.tankId)) {
      throw new Error('Eski kaydın stok hareketi önce mutabakat gerektiriyor');
    }
    const oldEffects: Record<string, number> = old?.inventoryEffects || {};
    const stockIds = [...new Set([...Object.keys(effects), ...Object.keys(oldEffects)])];
    const stocks = await Promise.all(stockIds.map((stockId) => tx.get(doc(db, 'tankStocks', stockId))));
    const updates = stocks.map((snapshot, index) => {
      const stockId = stockIds[index];
      if (!snapshot.exists() && (!seeds[stockId] || kind !== 'purchases' || oldEffects[stockId]))
        throw new Error('Bağlı stok kaydı bulunamadı');
      const stock = snapshot.data() || seeds[stockId];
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
        inventoryVersion: 1,
        inventoryEffects: effects,
        inventoryCosts: costs,
        createdAt: old?.createdAt || Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    else tx.delete(recordRef);
  });
}
