import { batchLineage, mergeFryLineage } from '../utils/fryLineage';
import { grades, stockKey, intakeKey } from '../utils/partitions';
import type { Tank, TankStock } from '../types/tank';
import { includedInSaleValue } from '../utils/stockPurpose';
import { activeTank } from './layoutService';
import { locationName, resolveSection } from '../utils/partitions';
import {
  collection,
  doc,
  getDocs,
  runTransaction,
  Timestamp,
  onSnapshot,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  BreedingPair,
  CountKind,
  FryBatch,
  FryMovement,
  SpawnEvent,
  PairEndReason,
  PairLifecycleEvent,
  FryCheck,
  GrowoutCheckpoint,
} from '../types/breeding';
import { calendarDay, periodBounds } from '../utils/reportPeriod';
import { validDay, wholeQuantity, isTrial } from '../utils/breeding';

const ref = (name: string, id: string) => doc(db, name, id);
const fresh = (name: string) => doc(collection(db, name)).id;
async function list<T>(name: string): Promise<T[]> {
  const snapshot = await getDocs(collection(db, name));
  return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as T);
}
function requireDay(day: string) {
  if (!validDay(day)) throw new Error('Geçerli bir tarih girin. Gelecek tarih kullanılamaz.');
}
async function tankExists(tx: Parameters<Parameters<typeof runTransaction>[1]>[0], id?: string | null, slot?: string) {
  if (id) return activeTank(tx, id, slot || 'main');
}
export type PairInput = Pick<
  BreedingPair,
  'sectionId' | 'pairCode' | 'maleFishId' | 'femaleFishId' | 'tankId' | 'isActive' | 'notes' | 'trialStartedOn'
>;
export interface SpawnInput {
  pairId: string;
  eggSite?: SpawnEvent['eggSite'];
  fishTypeId: string;
  eggCollectedOn: string;
  sectionId?: string;
  tankId: string | null;
  quantity: number | null;
  countKind: CountKind;
  notes: string;
}
export interface UnassignedFryIntake {
  kind: 'incubation' | 'existing';
  eggCollectedOn?: string;
  tankId: string | null;
  sectionId?: string;
  notes: string;
  groups: { id: string; fishTypeId: string; countKind: CountKind; quantity: number | null }[];
}
export type BatchAction =
  | 'count'
  | 'loss'
  | 'transfer'
  | 'swim'
  | 'ready'
  | 'close'
  | 'split'
  | 'stock'
  | 'merge'
  | 'check'
  | 'growout'
  | 'correctCheck'
  | 'correctGrowout';
export interface MovementInput {
  type: BatchAction;
  date: string;
  quantity?: number;
  countKind?: CountKind;
  sectionId?: string;
  tankId?: string;
  stockId?: string;
  grade?: string;
  price?: number;
  targetBatchId?: string;
  outcome?: FryCheck['outcome'];
  note: string;
}
export const breedingService = {
  newId: () => fresh('fryMovements'),
  watchTrackedBatches(next: (rows: FryBatch[]) => void, error: (e: Error) => void) {
    return onSnapshot(
      query(collection(db, 'fryBatches'), where('trackingVersion', '==', 1)),
      (snapshot) => next(snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as FryBatch)),
      error,
    );
  },
  watchOpenBatches(next: (rows: FryBatch[]) => void, error: (e: Error) => void) {
    return onSnapshot(
      query(collection(db, 'fryBatches'), where('stage', 'in', ['eggs', 'growing', 'ready'])),
      (snapshot) => next(snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as FryBatch)),
      error,
    );
  },
  watchActivePairs(next: (rows: BreedingPair[]) => void, error: (e: Error) => void) {
    return onSnapshot(
      query(collection(db, 'breedingPairs'), where('isActive', '==', true)),
      (snapshot) => next(snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as BreedingPair)),
      error,
    );
  },
  getPairs: () => list<BreedingPair>('breedingPairs'),
  getBatches: () => list<FryBatch>('fryBatches'),
  async getUndatedBatches() {
    const snapshot = await getDocs(query(collection(db, 'fryBatches'), where('eggCollectedOn', '==', '')));
    return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as FryBatch);
  },
  async getBatchesPage(period = '', cursor?: QueryDocumentSnapshot, size = 50) {
    if (!Number.isSafeInteger(size) || size < 1 || size > 100) throw Error('Geçersiz sayfa boyutu.');
    const [from, through] = periodBounds(period);
    const snapshot = await getDocs(
      query(
        collection(db, 'fryBatches'),
        ...(from && through
          ? [where('eggCollectedOn', '>=', calendarDay(from)), where('eggCollectedOn', '<=', calendarDay(through))]
          : []),
        orderBy('eggCollectedOn', 'desc'),
        ...(cursor ? [startAfter(cursor)] : []),
        limit(size + 1),
      ),
    );
    const docs = snapshot.docs.slice(0, size);
    return {
      rows: docs.map((d) => ({ ...d.data(), id: d.id }) as FryBatch),
      cursor: docs[docs.length - 1],
      hasMore: snapshot.docs.length > size,
    };
  },
  async getOpenBatches() {
    const snapshot = await getDocs(
      query(collection(db, 'fryBatches'), where('stage', 'in', ['eggs', 'growing', 'ready'])),
    );
    return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as FryBatch);
  },
  getEvents: () => list<SpawnEvent>('spawnEvents'),
  async getPairSpawnEvents(pairId: string) {
    const snapshot = await getDocs(query(collection(db, 'spawnEvents'), where('pairId', '==', pairId)));
    return snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id }) as SpawnEvent);
  },
  async getMovements(batchId: string) {
    const snapshot = await getDocs(query(collection(db, 'fryMovements'), where('batchId', '==', batchId)));
    return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as FryMovement);
  },
  async getPairHistory(pairId: string) {
    const snapshot = await getDocs(query(collection(db, 'breedingPairEvents'), where('pairId', '==', pairId)));
    return snapshot.docs.map((d) => ({ ...d.data(), id: d.id }) as PairLifecycleEvent);
  },
  async savePair(id: string, input: PairInput, creating = false) {
    const code = input.pairCode.trim();
    if (input.trialStartedOn) {
      requireDay(input.trialStartedOn);
      if (!creating || !input.isActive) throw Error('Deneme başlangıcını ayrı işlemle kaydedin.');
    }
    if (!input.maleFishId || !input.femaleFishId) throw new Error('Erkek ve dişi türünü seçin.');
    if (!code) throw new Error('Çift kodu girin.');
    // Pair code uniqueness is coordinated through a deterministic index for new writes.
    const codeRef = ref('breedingPairCodes', encodeURIComponent(code.toLocaleLowerCase('tr-TR')));
    const existingPairs = await this.getPairs();
    if (existingPairs.some((p) => p.id !== id && p.pairCode === code)) throw new Error('Bu çift kodu kullanılıyor.');
    await runTransaction(db, async (tx) => {
      const pair = await tx.get(ref('breedingPairs', id));
      const index = await tx.get(codeRef);
      const male = await tx.get(ref('fishes', input.maleFishId));
      const female = await tx.get(ref('fishes', input.femaleFishId));
      await tankExists(tx, input.tankId, input.sectionId);
      if (!male.exists() || !female.exists()) throw new Error('Erkek ve dişi türünü seçin.');
      if (!creating && !pair.exists()) throw new Error('Çift bulunamadı.');
      if (creating && pair.exists()) throw new Error('Bu çift kimliği zaten kullanılıyor.');
      if (
        pair.exists() &&
        (pair.data().maleFishId !== input.maleFishId || pair.data().femaleFishId !== input.femaleFishId)
      )
        throw new Error('Eş değişimini ayrı işlemle kaydedin; geçmiş eşleşme korunmalıdır.');
      if (pair.exists() && pair.data().isActive !== input.isActive && !pair.data().endedOn)
        throw Error('Durum değişikliğini eşleşmeyi kapat işlemiyle kaydedin.');
      if (pair.data()?.endedOn && input.isActive)
        throw new Error('Kapanmış eşleşme yeniden açılamaz; yeni çift oluşturun.');
      if (index.exists() && index.data().pairId !== id) throw new Error('Bu çift kodu kullanılıyor.');
      const previousCode = pair.data()?.pairCode;
      if (previousCode && previousCode !== code) {
        const previousIndex = await tx.get(
          ref('breedingPairCodes', encodeURIComponent(String(previousCode).toLocaleLowerCase('tr-TR'))),
        );
        if (previousIndex.data()?.pairId === id) tx.delete(previousIndex.ref);
      }
      tx.set(codeRef, { pairId: id });
      tx.set(ref('breedingPairs', id), {
        ...pair.data(),
        ...input,
        pairCode: code,
        maleFishName: male.data().name,
        femaleFishName: female.data().name,
        createdAt: pair.data()?.createdAt || Timestamp.now(),
        updatedAt: Timestamp.now(),
      });
    });
  },
  async setPairTrial(pairId: string, action: 'start' | 'confirm', date: string, note: string) {
    requireDay(date);
    await runTransaction(db, async (tx) => {
      const target = ref('breedingPairs', pairId);
      const snap = await tx.get(target);
      const pair = snap.data() as BreedingPair | undefined;
      if (!pair?.isActive || pair.endedOn) throw Error('Aktif çift seçin.');
      if (action === 'start') {
        if (pair.trialStartedOn) throw Error('Bu eşleşmenin deneme kaydı zaten var.');
        tx.update(target, { trialStartedOn: date, trialNote: note.trim(), updatedAt: Timestamp.now() });
      } else {
        if (!isTrial(pair) || date < pair.trialStartedOn!) throw Error('Geçerli deneme ve onay tarihi seçin.');
        tx.update(target, {
          trialConfirmedOn: date,
          trialNote: [pair.trialNote, note.trim()].filter(Boolean).join(' · '),
          updatedAt: Timestamp.now(),
        });
      }
    });
  },
  async endPair(
    pairId: string,
    operationId: string,
    input: { date: string; reason: PairEndReason; note: string; replacement?: PairInput },
  ) {
    requireDay(input.date);
    const replacing = input.reason === 'male_replaced' || input.reason === 'female_replaced';
    if (!['male_replaced', 'female_replaced', 'death', 'sold', 'retired'].includes(input.reason))
      throw Error('Kapanış nedenini seçin.');
    if (replacing !== !!input.replacement) throw Error('Eş değişiminde yeni çift bilgileri gerekli.');
    const nextId = operationId + '-pair';
    const code = input.replacement?.pairCode.trim() || '';
    if (replacing && !code) throw Error('Yeni eşleşme için farklı bir çift kodu girin.');
    if (
      replacing &&
      (await this.getPairs()).some(
        (p) => p.id !== nextId && p.pairCode.toLocaleLowerCase('tr-TR') === code.toLocaleLowerCase('tr-TR'),
      )
    )
      throw Error('Bu çift kodu kullanılıyor. Yeni eşleşme için farklı kod seçin.');
    await runTransaction(db, async (tx) => {
      const previous = await tx.get(ref('breedingPairEvents', operationId));
      if (previous.exists()) {
        if (previous.data().pairId !== pairId || previous.data().type !== input.reason)
          throw Error('İşlem kimliği başka bir çifte ait.');
        return;
      }
      const pairRef = ref('breedingPairs', pairId);
      const pair = await tx.get(pairRef);
      if (!pair.exists() || !pair.data().isActive || pair.data().endedOn) throw Error('Aktif bir eşleşme seçin.');
      const old = pair.data();
      if (input.date < (old.lastEggCollectedOn || old.startedOn || calendarDay(old.createdAt)))
        throw Error('Kapanış tarihi çift kayıt tarihinden önce olamaz.');
      if (input.replacement) {
        const next = input.replacement;
        if (input.reason === 'male_replaced' && next.femaleFishId !== old.femaleFishId)
          throw Error('Erkek değişiminde dişi türü korunmalıdır.');
        if (input.reason === 'female_replaced' && next.maleFishId !== old.maleFishId)
          throw Error('Dişi değişiminde erkek türü korunmalıdır.');
        const codeRef = ref('breedingPairCodes', encodeURIComponent(code.toLocaleLowerCase('tr-TR')));
        const index = await tx.get(codeRef);
        const nextPair = await tx.get(ref('breedingPairs', nextId));
        const male = await tx.get(ref('fishes', next.maleFishId));
        const female = await tx.get(ref('fishes', next.femaleFishId));
        await tankExists(tx, next.tankId, next.sectionId);
        if (index.exists() || nextPair.exists()) throw Error('Yeni çift kodu veya kimliği kullanılıyor.');
        if (!male.exists() || !female.exists()) throw Error('Erkek ve dişi türünü seçin.');
        tx.set(ref('breedingPairs', nextId), {
          ...next,
          pairCode: code,
          isActive: true,
          maleFishName: male.data().name,
          femaleFishName: female.data().name,
          previousPairId: pairId,
          startedOn: input.date,
          trialStartedOn: input.date,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        });
        tx.set(codeRef, { pairId: nextId });
      }
      tx.update(pairRef, {
        isActive: false,
        endedOn: input.date,
        endReason: input.reason,
        ...(replacing ? { nextPairId: nextId } : {}),
        updatedAt: Timestamp.now(),
      });
      tx.set(ref('breedingPairEvents', operationId), {
        pairId,
        date: input.date,
        type: input.reason,
        note: input.note,
        nextPairId: replacing ? nextId : null,
        createdAt: Timestamp.now(),
      });
    });
  },
  async startUnassignedBatches(input: UnassignedFryIntake) {
    if (!['incubation', 'existing'].includes(input.kind)) throw Error('Giriş şekli seçin.');
    if (input.eggCollectedOn) requireDay(input.eggCollectedOn);
    if (
      !input.groups.length ||
      input.groups.length > 20 ||
      new Set(input.groups.map((g) => g.id)).size !== input.groups.length
    )
      throw Error('1–20 ayrı yavru grubu girin.');
    const groups = input.groups.map((group) => {
      if (!group.id || !group.fishTypeId || !['unknown', 'exact', 'estimated'].includes(group.countKind))
        throw Error('Tür ve sayım şekli seçin.');
      return { ...group, quantity: group.countKind === 'unknown' ? null : wholeQuantity(group.quantity, true) };
    });
    await runTransaction(db, async (tx) => {
      await tankExists(tx, input.tankId, input.sectionId);
      const previous = await Promise.all(groups.map((g) => tx.get(ref('fryBatches', g.id))));
      if (previous.every((p) => p.exists())) return;
      if (previous.some((p) => p.exists())) throw Error('Bu girişin bir kısmı zaten kayıtlı.');
      const fishes = await Promise.all(groups.map((g) => tx.get(ref('fishes', g.fishTypeId))));
      const movements = await Promise.all(groups.map((g) => tx.get(ref('fryMovements', g.id))));
      if (fishes.some((f) => !f.exists()) || movements.some((m) => m.exists()))
        throw Error('Tür veya kayıt kimliği geçersiz.');
      const today = calendarDay(new Date());
      groups.forEach((g, index) => {
        const row: Omit<FryBatch, 'id'> = {
          schemaVersion: 1,
          pairId: null,
          pairCode: input.kind === 'incubation' ? 'Kuluçka' : 'Atanmadı',
          intakeKind: input.kind,
          intakeOn: today,
          fishTypeId: g.fishTypeId,
          fishTypeName: fishes[index].data()!.name,
          spawnEventId: '',
          eggCollectedOn: input.eggCollectedOn || '',
          freeSwimmingOn: null,
          tankId: input.tankId,
          sectionId: input.sectionId || 'main',
          quantity: input.kind === 'incubation' ? null : g.quantity,
          countKind: input.kind === 'incubation' ? 'unknown' : g.countKind,
          eggQuantity: input.kind === 'incubation' ? g.quantity : null,
          eggCountKind: input.kind === 'incubation' ? g.countKind : 'unknown',
          stage: input.kind === 'incubation' ? 'eggs' : 'growing',
          parentBatchId: null,
          notes: input.notes,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        };
        tx.set(ref('fryBatches', g.id), row);
        tx.set(ref('fryMovements', g.id), {
          batchId: g.id,
          type: 'start',
          date: today,
          note: input.notes,
          countKind: g.countKind,
          ...(g.quantity != null ? { quantity: g.quantity } : {}),
          createdAt: Timestamp.now(),
        });
      });
    });
  },
  async startBatch(id: string, input: SpawnInput) {
    requireDay(input.eggCollectedOn);
    if (!input.pairId || !input.fishTypeId) throw new Error('Çift ve yavru türünü seçin.');
    if (!['unknown', 'exact', 'estimated'].includes(input.countKind)) throw new Error('Sayım türünü seçin.');
    const quantity = input.countKind === 'unknown' ? null : wholeQuantity(input.quantity, true);
    await runTransaction(db, async (tx) => {
      const previous = await tx.get(ref('fryBatches', id));
      if (previous.exists()) return;
      const event = await tx.get(ref('spawnEvents', id));
      const pair = await tx.get(ref('breedingPairs', input.pairId));
      const fish = await tx.get(ref('fishes', input.fishTypeId));
      if (event.exists()) throw new Error('Bu kayıt kimliği zaten kullanılıyor.');
      if (!pair.exists() || !pair.data().isActive) throw new Error('Aktif bir çift seçin.');
      if (!fish.exists()) throw new Error('Yavrunun türünü seçin.');
      const sourceTankId = pair.data().tankId || null;
      const sourceSectionId = pair.data().sectionId || 'main';
      const eggSite = input.eggSite ?? 'tile';
      if (eggSite !== 'tile' && eggSite !== 'aquarium') throw Error('Yumurta yerini seçin.');
      if (eggSite === 'aquarium' && !sourceTankId) throw Error('Önce çifte akvaryum atayın.');
      const tankId = eggSite === 'aquarium' ? sourceTankId : input.tankId;
      const sectionId = eggSite === 'aquarium' ? sourceSectionId : input.sectionId || 'main';
      await tankExists(tx, tankId, sectionId);
      const sourceTank = sourceTankId ? (await tx.get(ref('tanks', sourceTankId))).data() as Tank | undefined : undefined;
      const source = {
        sourceTankId, sourceSectionId,
        sourceTankLabel: sourceTank && resolveSection(sourceTank, sourceSectionId) ? locationName(sourceTank, sourceSectionId) : null,
      };
      const data: Omit<FryBatch, 'id'> = {
        ...source,
        eggSite,
        schemaVersion: 1,
        trackingVersion: 1,
        pairId: input.pairId,
        sourcePairId: input.pairId,
        sourceEggCollectedOn: input.eggCollectedOn,
        pairCode: pair.data().pairCode,
        fishTypeId: input.fishTypeId,
        fishTypeName: fish.data().name,
        eggCollectedOn: input.eggCollectedOn,
        freeSwimmingOn: null,
        spawnEventId: id,
        tankId,
        sectionId,
        quantity: null,
        countKind: 'unknown',
        eggQuantity: quantity,
        eggCountKind: input.countKind,
        stage: 'eggs',
        parentBatchId: null,
        notes: input.notes,
        createdAt: Timestamp.now(),
        updatedAt: Timestamp.now(),
      };
      tx.set(ref('spawnEvents', id), {
        ...source,
        eggSite,
        schemaVersion: 1,
        pairId: input.pairId,
        eggCollectedOn: input.eggCollectedOn,
        fryBatchId: id,
        createdAt: Timestamp.now(),
      });
      tx.update(ref('breedingPairs', input.pairId), {
        lastEggCollectedOn: [pair.data().lastEggCollectedOn || '', input.eggCollectedOn].sort().slice(-1)[0],
        updatedAt: Timestamp.now(),
      });
      tx.set(ref('fryBatches', id), data);
      tx.set(ref('fryMovements', id), {
        batchId: id,
        type: 'start',
        date: input.eggCollectedOn,
        note: input.notes,
        createdAt: Timestamp.now(),
      });
    });
  },
  async move(batchId: string, operationId: string, input: MovementInput) {
    requireDay(input.date);
    if (
      ![
        'count',
        'loss',
        'transfer',
        'swim',
        'ready',
        'close',
        'split',
        'stock',
        'merge',
        'check',
        'growout',
        'correctCheck',
        'correctGrowout',
      ].includes(input.type)
    )
      throw new Error('Geçersiz işlem.');
    await runTransaction(db, async (tx) => {
      const prior = await tx.get(ref('fryMovements', operationId));
      if (prior.exists()) {
        if (prior.data().batchId !== batchId || prior.data().type !== input.type)
          throw new Error('Bu işlem kimliği başka bir kayda ait.');
        return;
      }
      const snapshot = await tx.get(ref('fryBatches', batchId));
      if (!snapshot.exists()) throw new Error('Yavru partisi bulunamadı.');
      const batch = snapshot.data() as FryBatch;
      if (batch.schemaVersion !== 1) throw new Error('Bu kayıt sürümü desteklenmiyor.');
      const correcting = input.type === 'correctCheck' || input.type === 'correctGrowout';
      if (batch.stage === 'closed' && !correcting) throw new Error('Kapalı partide işlem yapılamaz.');
      // Missing or out-of-order observation dates must not prevent recording current stock.
      // Physical transactions still apply to the current balance, never retroactively.
      const timingWarning =
        (batch.eggCollectedOn && input.date < batch.eggCollectedOn) ||
        (batch.freeSwimmingOn && input.date < batch.freeSwimmingOn);
      let destinationStockId = input.stockId;
      const update: Partial<FryBatch> = { updatedAt: Timestamp.now() };
      let previousCheckpoint: FryCheck | GrowoutCheckpoint | undefined;
      let correctedCheckpoint: FryCheck | GrowoutCheckpoint | undefined;
      if (correcting) {
        if (!input.note.trim()) throw Error('Ölçüm düzeltmesi için açıklama gerekli.');
        previousCheckpoint =
          input.type === 'correctCheck'
            ? batch.firstCheckCorrection || batch.firstCheck
            : batch.growoutCorrection || batch.growoutCheckpoint;
        if (
          !previousCheckpoint ||
          (input.type === 'correctCheck' && (batch.parentBatchId || batch.firstCheck?.outcome !== 'swimming'))
        )
          throw Error('Düzeltilecek kaynak sayım ölçümü bulunamadı.');
        if (!['exact', 'estimated'].includes(input.countKind || '')) throw Error('Net veya tahmini sayım seçin.');
        correctedCheckpoint = {
          ...previousCheckpoint,
          operationId,
          quantity: wholeQuantity(input.quantity, true),
          countKind: input.countKind!,
          note: input.note.trim(),
        };
        if (input.type === 'correctCheck') update.firstCheckCorrection = correctedCheckpoint as FryCheck;
        else update.growoutCorrection = correctedCheckpoint as GrowoutCheckpoint;
      }
      if (input.type === 'check') {
        if (!['swimming', 'pending', 'failed'].includes(input.outcome || '')) throw Error('Kontrol sonucunu seçin.');
        if (batch.sourceBatchIds?.length || batch.parentBatchId || batch.growoutCheckpoint || batch.productionReleased)
          throw Error('İlk kontrol kaynak partide ve karışım öncesinde kaydedilir.');
        if (batch.latestCheck && input.date < batch.latestCheck.date)
          throw Error('Kontrol tarihi önceki kontrolden eski olamaz.');
        if (batch.latestCheck && batch.latestCheck.outcome !== 'pending')
          throw Error('Bu partinin ilk kontrol sonucu tamamlandı.');
        if (batch.freeSwimmingOn && input.outcome !== 'swimming')
          throw Error('Serbest yüzüş kaydı bulunan partide olumsuz sonuç kaydedilemez.');
        if (input.outcome !== 'swimming' && input.quantity != null)
          throw Error('Adet yalnız serbest yüzüş gözlendiğinde girilir.');
        const quantity = input.quantity == null ? null : wholeQuantity(input.quantity, true);
        const kind = quantity == null ? 'unknown' : input.countKind;
        if (quantity != null && !['exact', 'estimated'].includes(kind || ''))
          throw Error('Net veya tahmini sayım seçin.');
        const check: FryCheck = {
          operationId,
          date: input.date,
          quantity,
          countKind: kind as CountKind,
          outcome: input.outcome!,
          note: input.note,
        };
        update.latestCheck = check;
        if (input.outcome !== 'pending') update.firstCheck = check;
        if (input.outcome === 'failed') {
          if ((batch.quantity || 0) > 0) throw Error('Partide sayılmış yavru var. Önce sayımı kontrol edin.');
          update.stage = 'closed';
          update.quantity = 0;
          update.countKind = 'exact';
        }
        if (input.outcome === 'swimming') {
          if (quantity === 0) throw Error('Çıktı için pozitif adet girin veya adedi boş bırakın.');
          update.freeSwimmingOn = batch.freeSwimmingOn || input.date;
          // Retain the recorded swimming date instead of fabricating a new one.
          update.stage = 'growing';
          if (quantity != null && batch.quantity == null) {
            update.quantity = quantity;
            update.countKind = kind as CountKind;
          }
        }
      }
      if (input.type === 'growout') {
        if (
          !batch.pairId ||
          batch.mixedAges ||
          batch.sourceBatchIds?.length ||
          batch.productionReleased ||
          batch.growoutCheckpoint
        )
          throw Error('İlk büyütme ölçümü karışmamış ve daha önce çıkışı kaydedilmemiş partide yapılır.');
        if (!input.tankId) throw Error('Büyütme tankını seçin.');
        await tankExists(tx, input.tankId, input.sectionId);
        if (!['exact', 'estimated'].includes(input.countKind || '')) throw Error('Net veya tahmini sayım seçin.');
        const quantity = wholeQuantity(input.quantity);
        if (batch.countKind === 'exact' && quantity !== batch.quantity)
          throw Error(
            'Net adet değiştiyse önce sayım düzeltmesi yapın; çıkış ölçümü net toplamı sessizce değiştiremez.',
          );
        const checkpoint: GrowoutCheckpoint = {
          operationId,
          date: input.date,
          quantity,
          countKind: input.countKind!,
          note: input.note,
          pairId: batch.pairId,
          pairCode: batch.pairCode,
          spawnEventId: batch.spawnEventId,
          eggCollectedOn: batch.eggCollectedOn,
          freeSwimmingOn: batch.freeSwimmingOn,
          sourceTankId: batch.tankId,
          tankId: input.tankId,
        };
        update.growoutCheckpoint = checkpoint;
        update.productionReleased = true;
        update.quantity = quantity;
        update.countKind = input.countKind;
        update.tankId = input.tankId;
        update.sectionId = input.sectionId || 'main';
        update.stage = 'growing';
      }
      const n = ['count', 'loss', 'split', 'stock'].includes(input.type)
        ? wholeQuantity(input.quantity, input.type === 'count')
        : undefined;
      if (input.type === 'count') {
        if (!input.countKind || !['exact', 'estimated'].includes(input.countKind))
          throw new Error('Net veya tahmini sayım seçin.');
        update.quantity = n!;
        update.countKind = input.countKind;
        if (batch.stage === 'eggs') update.stage = 'growing';
      } else if (input.type === 'loss' || input.type === 'split' || input.type === 'stock') {
        if (batch.quantity == null || batch.countKind === 'unknown')
          throw new Error('Önce net veya tahmini sayım girin.');
        if (n! > batch.quantity) throw new Error('Partide yeterli balık yok.');
        update.quantity = batch.quantity - n!;
      }
      if (input.type === 'transfer' || input.type === 'split') {
        if (!input.tankId) throw new Error('Farklı bir hedef tank seçin.');
        await tankExists(tx, input.tankId, input.sectionId);
        if (input.tankId === batch.tankId) {
          const tank = await activeTank(tx, input.tankId);
          if (resolveSection(tank, input.sectionId)?.id === resolveSection(tank, batch.sectionId)?.id)
            throw Error('Farklı tank veya bölme seçin.');
        }
        if (input.type === 'transfer') {
          update.tankId = input.tankId;
          update.sectionId = input.sectionId || 'main';
        } else if (batch.stage === 'eggs') throw new Error('Yumurta aşamasında boylama yapılamaz.');
      }
      if (input.type === 'swim') {
        if (batch.freeSwimmingOn) throw new Error('Serbest yüzüş tarihi zaten kaydedilmiş.');
        update.freeSwimmingOn = input.date;
        if (batch.stage === 'eggs') update.stage = 'growing';
      }
      if (input.type === 'ready') {
        if (!batch.freeSwimmingOn && batch.quantity == null) throw new Error('Önce yavru sayımı girin.');
        update.stage = 'ready';
      }
      if (input.type === 'close') {
        if (batch.quantity !== 0 && !input.note.trim())
          throw new Error('Sayısı sıfır olmayan partiyi kapatırken açıklama girin.');
        if (batch.quantity && batch.quantity > 0)
          throw new Error('Önce balıkları transfer edin veya kayıp/sayım işlemiyle kalan adedi sıfırlayın.');
        update.stage = 'closed';
      }
      if (input.type === 'merge') {
        if (!input.targetBatchId || input.targetBatchId === batchId) throw new Error('Farklı bir hedef parti seçin.');
        const targetRef = ref('fryBatches', input.targetBatchId);
        const targetSnap = await tx.get(targetRef);
        const target = targetSnap.data() as FryBatch | undefined;
        if (
          !target ||
          target.schemaVersion !== 1 ||
          target.stage === 'closed' ||
          target.fishTypeId !== batch.fishTypeId
        )
          throw new Error('Aynı türden açık bir yavru partisi seçin.');
        if (
          target.quantity == null ||
          batch.quantity == null ||
          target.countKind === 'unknown' ||
          batch.countKind === 'unknown'
        )
          throw new Error('Birleştirmeden önce iki partiyi de sayın.');
        if (!target.tankId || target.tankId !== batch.tankId) throw new Error('Önce iki partiyi aynı tanka taşıyın.');
        const tank = await activeTank(tx, target.tankId);
        if (resolveSection(tank, batch.sectionId)?.id !== resolveSection(tank, target.sectionId)?.id)
          throw Error('Partiler aynı bölmede olmalı.');
        const swimDates = [target.freeSwimmingOn, batch.freeSwimmingOn].filter((d): d is string => !!d).sort();
        const swimThrough = [
          target.freeSwimmingThrough || target.freeSwimmingOn,
          batch.freeSwimmingThrough || batch.freeSwimmingOn,
        ]
          .filter((d): d is string => !!d)
          .sort();
        const uncertain = !!(
          target.ageUncertain ||
          batch.ageUncertain ||
          !target.freeSwimmingOn ||
          !batch.freeSwimmingOn
        );
        const mixed =
          uncertain ||
          target.eggCollectedOn !== batch.eggCollectedOn ||
          target.freeSwimmingOn !== batch.freeSwimmingOn ||
          target.mixedAges ||
          batch.mixedAges;
        const sourceBatchIds = [
          ...new Set([...(target.sourceBatchIds || [input.targetBatchId]), ...(batch.sourceBatchIds || [batchId])]),
        ];
        if ([batch, target].some((b) => b.trackingVersion === 1 && !b.productionReleased && b.quantity! > 0))
          throw Error('Karıştırmadan önce iki kaynak partinin ilk büyütmeye çıkış ölçümünü kaydedin.');
        tx.update(targetRef, {
          quantity: wholeQuantity(wholeQuantity(target.quantity, true) + wholeQuantity(batch.quantity, true), true),
          countKind: target.countKind === 'exact' && batch.countKind === 'exact' ? 'exact' : 'estimated',
          stage: 'growing',
          mixedAges: !!mixed,
          ageUncertain: uncertain,
          sourceBatchIds,
          productionReleased: true,
          pairId: target.pairId === batch.pairId ? target.pairId : null,
          pairCode: target.pairId === batch.pairId ? target.pairCode : 'Karışık',
          ...(target.sourceTankId && target.sourceTankId === batch.sourceTankId &&
            target.sourceSectionId === batch.sourceSectionId && target.sourceTankLabel === batch.sourceTankLabel
            ? {} : { sourceTankId: null, sourceTankLabel: null }),
          eggCollectedOn: [target.eggCollectedOn, batch.eggCollectedOn].sort()[0],
          freeSwimmingOn: swimDates[0] || null,
          eggCollectedThrough: [
            target.eggCollectedThrough || target.eggCollectedOn,
            batch.eggCollectedThrough || batch.eggCollectedOn,
          ]
            .sort()
            .slice(-1)[0],
          freeSwimmingThrough: swimThrough[swimThrough.length - 1] || null,
          updatedAt: Timestamp.now(),
        });
        update.quantity = 0;
        update.stage = 'closed';
      }
      if (input.type === 'stock') {
        if (!['exact', 'estimated'].includes(batch.countKind))
          throw new Error('Satış stokuna aktarım için önce sayım girin.');
        if (!destinationStockId) {
          if (!input.tankId || !input.grade || !grades.includes(input.grade))
            throw Error('Hedef tank/bölme ve boy seçin.');
          await activeTank(tx, input.tankId, input.sectionId || 'main');
          const item = { estimated: batch.countKind === 'estimated', unknown: false, purpose: 'sale' as const };
          destinationStockId = await intakeKey(
            stockKey(
              input.tankId,
              input.sectionId || 'main',
              batch.fishTypeId,
              input.grade,
              'medium',
              'own',
              item.estimated ? 'estimate' : 'exact',
            ),
            item,
            async (id) => (await tx.get(ref('tankStocks', id))).data(),
          );
        }
        const stockRef = ref('tankStocks', destinationStockId);
        const stock = await tx.get(stockRef);
        const s = stock.data() as TankStock | undefined;
        if (input.stockId && !s) throw Error('Seçilen hedef stok artık yok. Yeniden seçin.');
        if (
          s &&
          (s.fishTypeId !== batch.fishTypeId ||
            !!s.estimated !== (batch.countKind === 'estimated') ||
            s.unknown ||
            s.origin === 'purchase' ||
            !includedInSaleValue(s) ||
            Number(s.unitCost) !== 0)
        )
          throw new Error('Aynı tür ve sayım niteliğinde, satışa ayrılmış kendi üretim stoku seçin.');
        if (!s && (!input.tankId || !input.grade || !grades.includes(input.grade)))
          throw Error('Yeni stok için hedef tank ve boy seçin.');
        const tankId = s?.tankId || input.tankId!;
        const sectionId = s?.sectionId || input.sectionId || 'main';
        const dest = await activeTank(tx, tankId, sectionId);
        if (s && s.inventoryId !== dest.inventoryId) throw Error('Arşiv stoku seçilemez.');
        const price = input.price ?? s?.estimatedPrice ?? 0;
        if (!Number.isFinite(price) || price < 0) throw Error('Geçerli bir tahmini fiyat girin.');
        tx.set(stockRef, {
          ...(s || {
            tankId,
            sectionId,
            tankName: dest.name,
            fishTypeId: batch.fishTypeId,
            fishTypeName: batch.fishTypeName,
            grade: input.grade!,
            size: 'medium',
            origin: 'own',
            purpose: 'sale',
            estimated: batch.countKind === 'estimated',
            unknown: false,
            unitCost: 0,
          }),
          ...(dest.inventoryId ? { inventoryId: dest.inventoryId } : {}),
          ...mergeFryLineage([...(s?.quantity ? [s] : []), batchLineage({ ...batch, id: batchId })]),
          version: (s?.version || 0) + 1,
          quantity: wholeQuantity(wholeQuantity(s?.quantity || 0, true) + n!, true),
          totalCost: 0,
          estimatedPrice: price,
          lastUpdated: Timestamp.now(),
        });
      }
      if ((input.type === 'stock' || input.type === 'split' || input.type === 'loss') && update.quantity === 0)
        update.stage = 'closed';
      if (input.type === 'split') {
        const childId = operationId;
        const child = { ...batch };
        delete child.growoutCheckpoint;
        delete child.growoutCorrection;
        tx.set(ref('fryBatches', childId), {
          ...child,
          id: childId,
          parentBatchId: batchId,
          tankId: input.tankId,
          sectionId: input.sectionId || 'main',
          quantity: n,
          eggQuantity: null,
          eggCountKind: 'unknown',
          notes: input.note,
          createdAt: Timestamp.now(),
          updatedAt: Timestamp.now(),
        });
      }
      if (input.type === 'merge')
        tx.set(ref('fryMovements', operationId + '-received'), {
          batchId: input.targetBatchId,
          type: 'merge',
          sourceBatchId: batchId,
          quantity: batch.quantity,
          date: input.date,
          note: input.note,
          createdAt: Timestamp.now(),
        });
      tx.update(snapshot.ref, update);
      tx.set(ref('fryMovements', operationId), {
        batchId,
        type: input.type,
        date: input.date,
        note: input.note,
        ...(timingWarning ? { timingWarning: true } : {}),
        ...(correcting ? { previousCheckpoint, correctedCheckpoint } : {}),
        ...(n !== undefined ? { quantity: n } : {}),
        ...(input.countKind ? { countKind: input.countKind } : {}),
        ...(input.tankId ? { tankId: input.tankId, sectionId: input.sectionId || 'main' } : {}),
        ...(destinationStockId && input.type === 'stock' ? { stockId: destinationStockId } : {}),
        ...(input.targetBatchId ? { targetBatchId: input.targetBatchId } : {}),
        ...(input.type === 'split' ? { childBatchId: operationId } : {}),
        ...(input.type === 'check' ? { checkpoint: update.latestCheck, outcome: input.outcome } : {}),
        ...(input.type === 'growout'
          ? { checkpoint: update.growoutCheckpoint, quantity: update.quantity, countKind: update.countKind }
          : {}),
        createdAt: Timestamp.now(),
      });
    });
  },
};


