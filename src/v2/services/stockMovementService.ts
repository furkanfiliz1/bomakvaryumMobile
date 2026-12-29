import { validDay } from '../utils/breeding';
import { mergeFryLineage } from '../utils/fryLineage';
import { stockPurpose, validPurpose } from '../utils/stockPurpose';
import {
  collection,
  doc,
  getDocs,
  runTransaction,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { activeTank, currentRef } from './layoutService';
import {
  resolveSection,
  stockKey,
  intakeKey,
  grades,
} from '../utils/partitions';
import type { StockPurpose, TankStock } from '../types/tank';
import type { Destination } from '../types/layout';
import type { PairInput } from './breedingService';
import type { BreedingPair } from '../types/breeding';

export type Entry = Pick<
  TankStock,
  | 'frySourceIds'
  | 'fryAgeFrom'
  | 'fryAgeThrough'
  | 'ageUncertain'
  | 'purpose'
  | 'colony'
  | 'fishTypeId'
  | 'fishTypeName'
  | 'categoryName'
  | 'grade'
  | 'size'
  | 'unknown'
  | 'estimated'
  | 'quantity'
  | 'estimatedPrice'
  | 'unitCost'
  | 'origin'
> &
  Destination;
function natural(q: number) {
  if (!Number.isSafeInteger(q) || q < 0)
    throw Error('Negatif olmayan tam adet gerekli.');
  return q;
}
function amount(n: number) {
  if (!Number.isFinite(n) || n < 0) throw Error('Geçersiz fiyat.');
  return n;
}
const originOf = (s: TankStock) =>
  s.origin || (s.unitCost ? 'purchase' : 'own');
function key(s: Entry) {
  return stockKey(
    s.tankId,
    s.sectionId,
    s.fishTypeId,
    s.grade || '',
    s.size || 'medium',
    s.origin || 'own',
    s.unknown ? 'unknown' : s.estimated ? 'estimate' : 'exact',
    stockPurpose(s),
    !!s.colony,
  );
}
function unchanged(s: TankStock, before: TankStock) {
  if (
    !s ||
    s.tankId !== before.tankId ||
    s.fishTypeId !== before.fishTypeId ||
    s.quantity !== before.quantity ||
    (s.version || 0) !== (before.version || 0)
  )
    throw Error('Stok değişti. Güncel miktarı yeniden kontrol edin.');
}
function credit(s: TankStock | undefined, item: Entry) {
  if (
    s &&
    (s.tankId !== item.tankId ||
      s.fishTypeId !== item.fishTypeId ||
      (s.sectionId || 'main') !== item.sectionId ||
      !!s.estimated !== !!item.estimated ||
      !!s.unknown !== !!item.unknown ||
      originOf(s) !== item.origin ||
      stockPurpose(s) !== stockPurpose(item) ||
      !!s.colony !== !!item.colony ||
      (s.grade || '') !== (item.grade || ''))
  )
    throw Error('Stok niteliği değişti. Yeni grup seçin.');
  const old = natural(s?.quantity || 0),
    quantity = natural(old + item.quantity);
  const totalCost =
    old * amount(s?.unitCost || 0) + item.quantity * amount(item.unitCost || 0);
  return {
    quantity,
    totalCost,
    unitCost: quantity ? totalCost / quantity : 0,
    version: (s?.version || 0) + 1,
    lastUpdated: Timestamp.now(),
  };
}
export interface EntryGroup {
  input: Entry;
  rememberGradePrice?: boolean;
}
function normalizeEntry(input: Entry): Entry {
  if (
    !input.fishTypeId ||
    (!input.unknown && !natural(input.quantity)) ||
    (input.unknown && input.quantity !== 0)
  )
    throw Error('Tür ve geçerli adet gerekli.');
  return {
    ...input,
    purpose: validPurpose(input.purpose || 'sale'),
    colony: input.purpose === 'breeding' && !!input.colony,
    origin: input.origin || 'own',
    size: input.size || 'medium',
    estimated: !!input.estimated,
    unknown: !!input.unknown,
  };
}
export async function receive(
  input: Entry,
  op: string,
  rememberGradePrice = false,
) {
  return (await receiveMany([{ input, rememberGradePrice }], op)).stockIds[0];
}
export async function receiveMany(
  groups: EntryGroup[],
  op: string,
  pair?: PairInput,
  legacy = false,
) {
  if (
    legacy &&
    (pair ||
      groups.some(
        (g) => g.rememberGradePrice || g.input.purpose === 'breeding',
      ))
  )
    throw Error('Eski stok girişi yalnız geçmiş satış mutabakatı içindir.');
  if ((!groups.length && !pair) || groups.length + Number(!!pair) > 20)
    throw Error('1–20 balık grubu girin.');
  const items = groups.map((g) => ({ ...g, item: normalizeEntry(g.input) }));
  const dest = items[0]?.item || pair;
  if (
    !dest?.tankId ||
    !dest.sectionId ||
    items.some(
      ({ item }) =>
        item.tankId !== dest.tankId || item.sectionId !== dest.sectionId,
    ) ||
    (pair && (pair.tankId !== dest.tankId || pair.sectionId !== dest.sectionId))
  )
    throw Error('Tüm gruplar aynı akvaryum bölümüne eklenmeli.');
  const { tankId, sectionId } = dest;
  const code = pair?.pairCode.trim() || '';
  if (
    pair &&
    (!code || !pair.maleFishId || !pair.femaleFishId || !pair.isActive)
  )
    throw Error('Çift bilgilerini tamamlayın.');
  if (pair?.trialStartedOn && !validDay(pair.trialStartedOn))
    throw Error('Geçerli deneme başlangıç tarihi girin.');
  const previousPairs = pair
    ? (await getDocs(collection(db, 'breedingPairs'))).docs.map(
        (d) => ({ ...d.data(), id: d.id }) as BreedingPair,
      )
    : [];
  return runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', op);
    const receipt = (await tx.get(history)).data();
    if (receipt)
      return {
        stockIds: (receipt.stockIds ||
          (receipt.stockId ? [receipt.stockId] : [])) as string[],
        pairId: receipt.pairId as string | undefined,
      };
    const t = legacy
      ? ((await tx.get(doc(db, 'tanks', tankId))).data() as
          | import('../types/tank').Tank
          | undefined)
      : await activeTank(tx, tankId, sectionId);
    if (
      legacy &&
      (!(await tx.get(currentRef())).data()?.inventoryId ||
        !t ||
        t.inventoryId ||
        t.isActive === false ||
        t.legacyClosed)
    )
      throw Error('Geçerli ve açık eski tank seçin.');
    if (!t) throw Error('Tank bulunamadı.');
    if (resolveSection(t, sectionId)?.id !== sectionId)
      throw Error('Bölme değişti. Hedefi yeniden seçin.');
    const fishIds = [
      ...new Set([
        ...items.map(({ item }) => item.fishTypeId),
        ...(pair ? [pair.maleFishId, pair.femaleFishId] : []),
      ]),
    ];
    const catalog = new Map(
      await Promise.all(
        fishIds.map(async (id) => {
          const fish = (await tx.get(doc(db, 'fishes', id))).data();
          if (!fish) throw Error('Balık türü bulunamadı.');
          return [id, fish] as const;
        }),
      ),
    );
    const staged = new Map<string, TankStock>();
    const stockIds: string[] = [];
    const prices = new Map<string, Record<string, number>>();
    const remembered = new Map<string, number>();
    for (const { item, rememberGradePrice } of items) {
      const lookup = async (id: string) =>
        staged.get(id) ||
        ((await tx.get(doc(db, 'tankStocks', id))).data() as
          | TankStock
          | undefined);
      const id = await intakeKey(key(item), item, lookup);
      const old = await lookup(id);
      if (legacy && old?.inventoryId)
        throw Error('Güncel veya başka envanterdeki stok değiştirilemez.');
      const fields = credit(old, item);
      const fish = catalog.get(item.fishTypeId)!;
      staged.set(id, {
        ...(old || {}),
        ...item,
        ...fields,
        ...mergeFryLineage([...(old?.quantity ? [old] : []), item]),
        ...(t.inventoryId ? { inventoryId: t.inventoryId } : {}),
        tankName: t.name,
        fishTypeName: fish.name,
        categoryName: item.categoryName || '',
        estimatedPrice: amount(item.estimatedPrice ?? old?.estimatedPrice ?? 0),
      });
      stockIds.push(id);
      if (rememberGradePrice && item.grade && stockPurpose(item) === 'sale') {
        const price = amount(item.estimatedPrice ?? 0);
        const priceKey = item.fishTypeId + '|' + item.grade;
        if (remembered.has(priceKey) && remembered.get(priceKey) !== price)
          throw Error(
            'Aynı tür ve boy için iki farklı varsayılan fiyat seçilemez.',
          );
        remembered.set(priceKey, price);
        prices.set(item.fishTypeId, {
          ...(prices.get(item.fishTypeId) || fish.gradePrices || {}),
          [item.grade]: price,
        });
      }
    }
    const pairId = pair ? op : undefined;
    const codeRef =
      pair &&
      doc(
        db,
        'breedingPairCodes',
        encodeURIComponent(code.toLocaleLowerCase('tr-TR')),
      );
    const pairRef = pairId && doc(db, 'breedingPairs', pairId);
    if (pair && codeRef && pairRef) {
      const index = await tx.get(codeRef);
      const existing = await tx.get(pairRef);
      if (
        existing.exists() ||
        index.exists() ||
        previousPairs.some(
          (p) =>
            String(p.pairCode || '').toLocaleLowerCase('tr-TR') ===
            code.toLocaleLowerCase('tr-TR'),
        )
      )
        throw Error('Bu çift kodu kullanılıyor.');
      if (
        previousPairs.some(
          (p) =>
            p.isActive &&
            p.tankId === tankId &&
            resolveSection(t, p.sectionId)?.id === sectionId,
        )
      )
        throw Error('Bu bölümde zaten aktif çift var.');
    }
    // All reads and validations precede every write. Duplicate stock identities are merged in memory.
    for (const [id, row] of staged) tx.set(doc(db, 'tankStocks', id), row);
    for (const [id, gradePrices] of prices)
      tx.update(doc(db, 'fishes', id), { gradePrices });
    if (pair && pairRef && codeRef && pairId) {
      tx.set(codeRef, { pairId });
      tx.set(pairRef, {
        ...pair,
        pairCode: code,
        maleFishName: catalog.get(pair.maleFishId)!.name,
        femaleFishName: catalog.get(pair.femaleFishId)!.name,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    }
    tx.set(history, {
      type: legacy
        ? 'legacy-intake'
        : groups.length === 1 && !pair
          ? 'add'
          : 'add-many',
      tankId,
      stockIds,
      ...(stockIds.length === 1
        ? {
            stockId: stockIds[0],
            quantity: items[0].item.quantity,
            unknown: !!items[0].item.unknown,
          }
        : {}),
      groups: items.map(({ item }, i) => ({
        stockId: stockIds[i],
        quantity: item.quantity,
        unknown: !!item.unknown,
      })),
      ...(pairId ? { pairId } : {}),
      at: Timestamp.now(),
    });
    return { stockIds, pairId };
  });
}

// Correction of a mistaken entry, not a sale or biological loss. Keep the original stock identity and all references.
export async function removeStockQuantity(
  before: TankStock,
  qty: number,
  op: string,
  note = '',
  unplacedOnly = false,
) {
  if (
    !before.id ||
    (before.unknown ? qty !== 0 : !natural(qty) || qty > before.quantity)
  )
    throw Error('Kaldırılacak adet geçersiz.');
  return runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', op);
    if ((await tx.get(history)).exists()) return;
    const r = doc(db, 'tankStocks', before.id!);
    const s = (await tx.get(r)).data() as TankStock;
    unchanged(s, before);
    if (
      !!s.unknown !== !!before.unknown ||
      !!s.estimated !== !!before.estimated
    )
      throw Error('Sayım değişti. Yeniden seçin.');
    const t = await activeTank(tx, s.tankId, s.sectionId || 'main');
    if (t.inventoryId !== s.inventoryId)
      throw Error('Arşiv stoku değiştirilemez.');
    if (unplacedOnly) {
      const live = (await tx.get(currentRef())).data();
      if (
        !live?.inventoryId ||
        !Array.isArray(live.plan?.tanks) ||
        live.plan.tanks.some((tank: { id: string }) => tank.id === s.tankId)
      )
        throw Error('Plandaki tank bu işlemle temizlenemez.');
    }
    const quantity = s.unknown ? 0 : natural(s.quantity - qty);
    tx.update(r, {
      quantity,
      unknown: false,
      totalCost: quantity * amount(s.unitCost || 0),
      version: (s.version || 0) + 1,
      lastUpdated: Timestamp.now(),
    });
    tx.set(history, {
      type: 'correction',
      reason: 'entry-error',
      stockId: before.id,
      tankId: s.tankId,
      before: s.quantity,
      quantity,
      removedQuantity: qty,
      wasUnknown: !!s.unknown,
      note: note.trim().slice(0, 250),
      at: Timestamp.now(),
    });
  });
}
export async function recount(
  before: TankStock,
  qty: number,
  loss: number,
  estimated: boolean,
  price: number,
  op: string,
  legacy = false,
) {
  if (!before.id) throw Error('Stok bulunamadı.');
  const quantity = natural(natural(qty) - natural(loss));
  return runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', op);
    if ((await tx.get(history)).exists()) return;
    const r = doc(db, 'tankStocks', before.id!),
      s = (await tx.get(r)).data() as TankStock;
    unchanged(s, before);
    if (
      !!s.unknown !== !!before.unknown ||
      !!s.estimated !== !!before.estimated
    )
      throw Error('Sayım değişti. Yeniden seçin.');
    if (legacy) {
      const layout = (await tx.get(currentRef())).data();
      const t = (await tx.get(doc(db, 'tanks', s.tankId))).data() as
        | import('../types/tank').Tank
        | undefined;
      if (
        !layout?.inventoryId ||
        !t ||
        t.inventoryId ||
        s.inventoryId ||
        t.isActive === false ||
        t.legacyClosed ||
        t.legacyRemoved ||
        layout.plan?.tanks?.some((tank: { id: string }) => tank.id === s.tankId)
      )
        throw Error('Yalnızca açık, eski manuel tank stoku güncellenebilir.');
      if (resolveSection(t, s.sectionId)?.id !== (s.sectionId || 'main'))
        throw Error('Bölme değişti. Stoku yeniden seçin.');
      if (!s.unknown && loss > s.quantity)
        throw Error('Ölüm adedi önceki stoktan fazla olamaz.');
    } else {
      const t = await activeTank(tx, s.tankId, s.sectionId || 'main');
      if (t.inventoryId !== s.inventoryId)
        throw Error('Arşiv stoku değiştirilemez.');
    }
    const cost = Number(s.unitCost || 0);
    tx.update(r, {
      quantity,
      estimated,
      unknown: false,
      estimatedPrice: amount(price),
      totalCost: cost * quantity,
      deathCount: (s.deathCount || 0) + loss,
      totalDeathLoss: (s.totalDeathLoss || 0) + loss * cost,
      version: (s.version || 0) + 1,
      lastUpdated: Timestamp.now(),
    });
    tx.set(history, {
      type: legacy ? 'legacy-count' : 'count',
      stockId: before.id,
      tankId: s.tankId,
      before: s.quantity,
      quantity,
      loss,
      estimated,
      at: Timestamp.now(),
    });
  });
}
export interface Output extends Destination {
  grade: string;
  quantity: number;
  estimated: boolean;
}
export function validateDistribution(
  sources: TankStock[],
  outputs: Output[],
  loss: number,
  partial = false,
  note = '',
) {
  if (
    !sources.length ||
    !outputs.length ||
    new Set(sources.map((s) => s.id)).size !== sources.length
  )
    throw Error('Kaynak ve hedef seçin.');
  if (
    sources.some(
      (s) =>
        !s.id ||
        !natural(s.quantity) ||
        s.unknown ||
        s.fishTypeId !== sources[0].fishTypeId ||
        stockPurpose(s) !== stockPurpose(sources[0]) ||
        !!s.colony !== !!sources[0].colony ||
        originOf(s) !== originOf(sources[0]),
    )
  )
    throw Error(
      'Aynı tür, kaynak ve kullanım amacından sayılmış gruplar seçin.',
    );
  const sent = outputs.reduce((v, o) => {
    if (!natural(o.quantity)) throw Error('Adet girin.');
    return v + o.quantity;
  }, 0);
  const total = sources.reduce((n, s) => n + s.quantity, 0),
    variance = total - sent - natural(loss);
  if (
    partial &&
    (sources.length !== 1 ||
      outputs.length !== 1 ||
      variance < 0 ||
      loss ||
      outputs[0].estimated !== !!sources[0].estimated ||
      (outputs[0].grade !== (sources[0].grade || '') &&
        !grades.includes(outputs[0].grade)))
  )
    throw Error('Taşıma adedi veya grup geçersiz.');
  if (loss > total) throw Error('Kayıp sayısı kaynak toplamını aşamaz.');
  if (
    !partial &&
    variance !== 0 &&
    (!sources.some((s) => s.estimated) || !note.trim())
  )
    throw Error(
      'Net kaynak tamamen dağıtılmalı. Tahmini sayım farkı için açıklama girin.',
    );
  return { sent, total, variance };
}
export async function distribute(
  sources: TankStock[],
  outputs: Output[],
  loss: number,
  op: string,
  partial = false,
  note = '',
) {
  const { sent, total, variance } = validateDistribution(
    sources,
    outputs,
    loss,
    partial,
    note,
  );
  return runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', op);
    if ((await tx.get(history)).exists()) return;
    const ids = [...new Set([...sources, ...outputs].map((o) => o.tankId))];
    const tanks = new Map(
      await Promise.all(
        ids.map(async (id) => [id, await activeTank(tx, id)] as const),
      ),
    );
    const first = sources[0],
      origin = originOf(first);
    const gradeChanged = outputs.some((o) => o.grade !== (first.grade || ''));
    const sameSection =
      partial &&
      first.tankId === outputs[0].tankId &&
      resolveSection(tanks.get(first.tankId), first.sectionId)?.id ===
        outputs[0].sectionId;
    const priceByGrade =
      !partial || gradeChanged
        ? (await tx.get(doc(db, 'fishes', first.fishTypeId))).data()
            ?.gradePrices || {}
        : {};

    const list: Entry[] = outputs.map((o) => {
      const target = tanks.get(o.tankId)!;
      if (resolveSection(target, o.sectionId)?.id !== o.sectionId)
        throw Error('Bölme değişti. Hedefi tekrar seçin.');
      if (sameSection && !gradeChanged)
        throw Error('Farklı bir hedef veya yeni boy grubu seçin.');
      return {
        ...o,
        purpose: stockPurpose(first),
        colony: !!first.colony,
        ...mergeFryLineage(sources),
        origin,
        fishTypeId: first.fishTypeId,
        fishTypeName: first.fishTypeName || '',
        categoryName: first.categoryName || '',
        size: first.size || 'medium',
        estimatedPrice:
          stockPurpose(first) === 'sale' && (!partial || gradeChanged)
            ? (priceByGrade[o.grade] ?? first.estimatedPrice ?? 0)
            : first.estimatedPrice || 0,
        unknown: false,
      };
    });
    const targets = await Promise.all(
      list.map((o) =>
        intakeKey(key(o), o, async (id) =>
          (await tx.get(doc(db, 'tankStocks', id))).data(),
        ),
      ),
    );
    const keys = [...new Set([...sources.map((s) => s.id!), ...targets])];
    const docs = await Promise.all(
      keys.map((id) => tx.get(doc(db, 'tankStocks', id))),
    );
    const values = new Map(
      docs.map((s) => [s.id, s.data() as TankStock | undefined]),
    );
    let cost = 0;
    for (const row of sources) {
      const s = values.get(row.id!)!;
      unchanged(s, row);
      if (
        tanks.get(s.tankId)!.inventoryId !== s.inventoryId ||
        s.unknown ||
        !resolveSection(tanks.get(s.tankId), s.sectionId)
      )
        throw Error('Kaynak değişti.');
      const qty = partial ? sent : s.quantity;
      cost += qty * (s.unitCost || 0);
      values.set(row.id!, {
        ...s,
        quantity: s.quantity - qty,
        totalCost: (s.quantity - qty) * (s.unitCost || 0),
        lastUpdated: Timestamp.now(),
        version: (s.version || 0) + 1,
      });
    }
    for (const [index, o] of list.entries()) {
      const id = targets[index],
        prev = values.get(id),
        tank = tanks.get(o.tankId)!;
      o.unitCost = cost / (sent + loss);
      values.set(id, {
        ...prev,
        ...o,
        ...credit(prev, o),
        ...mergeFryLineage([...(prev?.quantity ? [prev] : []), o]),
        tankName: tank.name,
        ...(tank.inventoryId ? { inventoryId: tank.inventoryId } : {}),
      });
    }
    if (loss) {
      let counted = 0,
        assigned = 0;
      for (const row of sources) {
        const s = values.get(row.id!)!;
        counted += row.quantity;
        const n = Math.round((loss * counted) / total) - assigned;
        assigned += n;
        s.deathCount = (s.deathCount || 0) + n;
        s.totalDeathLoss = (s.totalDeathLoss || 0) + n * (cost / (sent + loss));
      }
    }
    docs.forEach((s) => tx.set(s.ref, values.get(s.id)!));
    tx.set(history, {
      type: partial && !sameSection ? 'transfer' : 'grade',
      sources: sources.map((s) => ({
        id: s.id,
        quantity: partial ? sent : s.quantity,
        grade: s.grade || '',
      })),
      outputs: list.map((o, i) => ({ ...o, stockId: targets[i] })),
      loss,
      note,
      variance: partial ? 0 : variance,
      at: Timestamp.now(),
    });
  });
}

export async function setStockPurpose(
  before: TankStock,
  value: StockPurpose,
  operationId: string,
) {
  const purpose = validPurpose(value);
  await runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', operationId);
    const previous = await tx.get(history);
    if (previous.exists()) {
      if (
        previous.data().type !== 'purpose' ||
        previous.data().stockId !== before.id ||
        previous.data().purpose !== purpose
      )
        throw Error('İşlem kimliği başka bir işleme ait.');
      return;
    }
    const target = doc(db, 'tankStocks', before.id!);
    const snap = await tx.get(target);
    const stock = snap.data() as TankStock;
    unchanged(stock, before);
    const tank = await activeTank(tx, stock.tankId, stock.sectionId || 'main');
    if (tank.inventoryId !== stock.inventoryId)
      throw Error('Arşiv stokunun amacı değiştirilemez.');
    tx.update(target, {
      purpose,
      ...(purpose === 'sale' ? { colony: false } : {}),
      version: (stock.version || 0) + 1,
      lastUpdated: Timestamp.now(),
    });
    tx.set(history, {
      type: 'purpose',
      stockId: before.id,
      beforePurpose: stockPurpose(stock),
      purpose,
      at: Timestamp.now(),
    });
  });
}

// Turn two actual colony fish into one pair without creating new fish or sale records.
export async function separateColonyPair(
  before: TankStock,
  target: Destination,
  pairCode: string,
  trialDay: string | null,
  op: string,
) {
  const code = pairCode.trim();
  if (
    !before.id ||
    !before.colony ||
    stockPurpose(before) !== 'breeding' ||
    before.unknown ||
    before.quantity < 2 ||
    !Number.isSafeInteger(before.quantity)
  )
    throw Error('En az iki sayılmış koloni balığı gerekli.');
  if (!target.tankId || !target.sectionId || !code || !op)
    throw Error('Hedef bölüm ve çift kodu gerekli.');
  if (trialDay && !validDay(trialDay))
    throw Error('Geçerli deneme günü girin.');
  return runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', op);
    const receipt = (await tx.get(history)).data();
    if (receipt) {
      if (receipt.type !== 'colony-pair' || receipt.stockId !== before.id)
        throw Error('İşlem kimliği kullanılmış.');
      return String(receipt.pairId);
    }
    const sourceTank = await activeTank(tx, before.tankId);
    const destTank = await activeTank(tx, target.tankId, target.sectionId);
    if (
      before.tankId === target.tankId &&
      resolveSection(sourceTank, before.sectionId)?.id === target.sectionId
    )
      throw Error('Çift için farklı akvaryum veya bölüm seçin.');
    const stockRef = doc(db, 'tankStocks', before.id!);
    const stock = (await tx.get(stockRef)).data() as TankStock;
    unchanged(stock, before);
    if (
      !stock.colony ||
      stockPurpose(stock) !== 'breeding' ||
      stock.unknown ||
      stock.quantity < 2 ||
      stock.inventoryId !== sourceTank.inventoryId ||
      !resolveSection(sourceTank, stock.sectionId)
    )
      throw Error('Koloni değişti. Güncel kaydı kontrol edin.');
    const fish = (await tx.get(doc(db, 'fishes', stock.fishTypeId))).data();
    if (!fish) throw Error('Balık türü bulunamadı.');
    const pairRef = doc(db, 'breedingPairs', op);
    const codeRef = doc(
      db,
      'breedingPairCodes',
      encodeURIComponent(code.toLocaleLowerCase('tr-TR')),
    );
    const pairDoc = await tx.get(pairRef),
      codeDoc = await tx.get(codeRef);
    // Refresh on transaction retries. Target tank revision serializes simultaneous colony separations.
    const previousPairs = (
      await getDocs(collection(db, 'breedingPairs'))
    ).docs.map((d) => d.data() as BreedingPair);
    if (
      pairDoc.exists() ||
      codeDoc.exists() ||
      previousPairs.some(
        (p) =>
          String(p.pairCode || '').toLocaleLowerCase('tr-TR') ===
          code.toLocaleLowerCase('tr-TR'),
      )
    )
      throw Error('Bu çift kodu kullanılıyor.');
    if (
      previousPairs.some(
        (p) =>
          p.isActive &&
          p.tankId === target.tankId &&
          resolveSection(destTank, p.sectionId)?.id === target.sectionId,
      )
    )
      throw Error('Bu bölümde zaten aktif çift var.');
    const quantity = stock.quantity - 2,
      unitCost = amount(stock.unitCost || 0);
    tx.update(stockRef, {
      quantity,
      totalCost: quantity * unitCost,
      version: (stock.version || 0) + 1,
      lastUpdated: Timestamp.now(),
    });
    tx.set(codeRef, { pairId: op });
    tx.set(pairRef, {
      ...target,
      pairCode: code,
      maleFishId: stock.fishTypeId,
      maleFishName: fish.name,
      femaleFishId: stock.fishTypeId,
      femaleFishName: fish.name,
      isActive: true,
      notes: 'Koloniden ayrıldı',
      sourceColonyStockId: before.id,
      sourceColonyUnitCost: unitCost,
      ...(trialDay ? { trialStartedOn: trialDay } : {}),
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    tx.update(doc(db, 'tanks', target.tankId), { pairAllocationOperation: op });
    tx.set(history, {
      type: 'colony-pair',
      stockId: before.id,
      sourceTankId: before.tankId,
      sourceSectionId: before.sectionId || 'main',
      quantity: 2,
      unitCost,
      pairId: op,
      ...target,
      at: Timestamp.now(),
    });
    return op;
  });
}

// Return the two original fish to their recorded colony. Never infer an untracked pair's origin.
export async function returnColonyPair(
  pairId: string,
  op: string,
  date: string,
) {
  if (!pairId || !op || !validDay(date))
    throw Error('Çift ve geçerli tarih gerekli.');
  return runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', op);
    const receipt = (await tx.get(history)).data();
    if (receipt) {
      if (receipt.type !== 'pair-colony-return' || receipt.pairId !== pairId)
        throw Error('İşlem kimliği kullanılmış.');
      return;
    }
    const pairRef = doc(db, 'breedingPairs', pairId);
    const pair = (await tx.get(pairRef)).data() as BreedingPair | undefined;
    if (
      !pair?.isActive ||
      pair.endedOn ||
      !pair.sourceColonyStockId ||
      pair.maleFishId !== pair.femaleFishId
    )
      throw Error(
        'Yalnız kaynağı belli, aktif koloni çifti geri aktarılabilir.',
      );
    const stockRef = doc(db, 'tankStocks', pair.sourceColonyStockId);
    const stock = (await tx.get(stockRef)).data() as TankStock | undefined;
    if (
      !stock ||
      !stock.colony ||
      stockPurpose(stock) !== 'breeding' ||
      stock.unknown ||
      stock.fishTypeId !== pair.maleFishId
    )
      throw Error(
        'Kaynak koloni artık uygun değil. Önce stok kaydını kontrol edin.',
      );
    const tank = await activeTank(tx, stock.tankId);
    if (
      tank.inventoryId !== stock.inventoryId ||
      !resolveSection(tank, stock.sectionId)
    )
      throw Error('Kaynak koloni güncel planda değil.');
    if (pair.tankId)
      await activeTank(tx, pair.tankId, pair.sectionId || 'main');
    const event = doc(db, 'breedingPairEvents', op);
    if ((await tx.get(event)).exists())
      throw Error('İşlem kimliği kullanılmış.');
    const quantity = natural(stock.quantity + 2),
      unitCost = amount(pair.sourceColonyUnitCost || 0);
    const totalCost =
      stock.quantity * amount(stock.unitCost || 0) + 2 * unitCost;
    tx.update(stockRef, {
      quantity,
      totalCost,
      unitCost: totalCost / quantity,
      version: (stock.version || 0) + 1,
      lastUpdated: Timestamp.now(),
    });
    tx.update(pairRef, {
      isActive: false,
      endedOn: date,
      endReason: 'retired',
      updatedAt: Timestamp.now(),
    });
    tx.set(event, {
      pairId,
      date,
      type: 'retired',
      note: 'İki eş kaynak koloniye geri aktarıldı.',
      nextPairId: null,
      createdAt: Timestamp.now(),
    });
    tx.set(history, {
      type: 'pair-colony-return',
      pairId,
      stockId: pair.sourceColonyStockId,
      tankId: stock.tankId,
      sectionId: stock.sectionId || 'main',
      quantity: 2,
      unitCost,
      at: Timestamp.now(),
    });
  });
}
