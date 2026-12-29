import {
  doc,
  runTransaction,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import type { Published } from '../../../src/v2/types/layout';
import type { Tank } from '../../../src/v2/types/tank';
import type { BreedingPair } from '../../../src/v2/types/breeding';
import { validDay } from '../../../src/v2/utils/breeding';
import {
  destination,
  locationName,
  resolveSection,
} from '../../../src/v2/utils/partitions';
import type { SpawnInput } from './spawnOptions';

/** Mirrors the existing breeding start transaction, with an explicit test-only connection. */
export async function startTestSpawn(
  db: Firestore,
  operation: string,
  input: SpawnInput,
) {
  if (db.app.options.projectId !== 'bomakvaryum-test')
    throw Error('Yalnızca test ortamına kayıt yapılabilir.');
  if (!input.pairId || !input.fishTypeId)
    throw Error('Çift ve yavru türünü seç.');
  if (input.eggSite !== 'aquarium' && input.eggSite !== 'tile')
    throw Error('Yumurta yerini seç.');
  if (!validDay(input.date)) throw Error('Geçerli bir yumurta tarihi gir.');
  const raw = input.quantity.trim();
  const eggQuantity = raw ? Number(raw) : null;
  if (
    eggQuantity !== null &&
    (!/^\d+$/.test(raw) ||
      !Number.isSafeInteger(eggQuantity) ||
      eggQuantity < 1)
  )
    throw Error('Yumurta adedi pozitif tam sayı olmalı.');
  const batchRef = doc(db, 'fryBatches', operation);
  const eventRef = doc(db, 'spawnEvents', operation);
  const movementRef = doc(db, 'fryMovements', operation);
  const pairRef = doc(db, 'breedingPairs', input.pairId);
  await runTransaction(db, async (tx) => {
    if ((await tx.get(batchRef)).exists()) return;
    const [event, pairDoc, fish, planDoc] = await Promise.all([
      tx.get(eventRef),
      tx.get(pairRef),
      tx.get(doc(db, 'fishes', input.fishTypeId)),
      tx.get(doc(db, 'aquariumLayouts', 'current')),
    ]);
    if (event.exists()) throw Error('Bu kayıt kimliği zaten kullanılıyor.');
    const pair = pairDoc.data() as
      | (BreedingPair & { lastEggCollectedOn?: string })
      | undefined;
    if (!pair?.isActive || !pair.tankId)
      throw Error('Tankı bulunan aktif bir çift seç.');
    const fishName = fish.data()?.name;
    if (typeof fishName !== 'string' || !fishName.trim())
      throw Error('Yavru türü bulunamadı.');
    const plan = planDoc.data() as Published | undefined;
    const sourceTankId = pair.tankId;
    const sourceSectionId = pair.sectionId || 'main';
    const target =
      input.eggSite === 'aquarium'
        ? { tankId: sourceTankId, sectionId: sourceSectionId }
        : destination(input.target);
    if (!target.tankId) throw Error('Hedef akvaryumu seç.');
    const source = (await tx.get(doc(db, 'tanks', sourceTankId))).data() as
      | Tank
      | undefined;
    const targetTank =
      target.tankId === sourceTankId
        ? source
        : ((await tx.get(doc(db, 'tanks', target.tankId))).data() as
            | Tank
            | undefined);
    const available = (id: string, tank?: Tank) =>
      !!plan?.inventoryId &&
      tank?.inventoryId === plan.inventoryId &&
      tank.isActive !== false &&
      !tank.archived &&
      !!plan.plan?.tanks.some((item) => item.id === id);
    if (
      !available(sourceTankId, source) ||
      !resolveSection(source, sourceSectionId)
    )
      throw Error('Çiftin bağlı olduğu tank veya bölüm değişti.');
    const section = resolveSection(targetTank, target.sectionId);
    if (!available(target.tankId, targetTank) || !section)
      throw Error('Güncel plandan bir hedef bölüm seç.');
    const stamp = serverTimestamp();
    const details = {
      sourceTankId,
      sourceSectionId,
      sourceTankLabel: locationName(source, sourceSectionId),
      eggSite: input.eggSite,
      schemaVersion: 1,
      pairId: input.pairId,
      eggCollectedOn: input.date,
      createdAt: stamp,
    };
    tx.set(eventRef, { ...details, fryBatchId: operation });
    tx.update(pairRef, {
      lastEggCollectedOn: [pair.lastEggCollectedOn || '', input.date]
        .sort()
        .slice(-1)[0],
      updatedAt: stamp,
    });
    tx.set(batchRef, {
      ...details,
      trackingVersion: 1,
      sourcePairId: input.pairId,
      sourceEggCollectedOn: input.date,
      pairCode: pair.pairCode,
      fishTypeId: input.fishTypeId,
      fishTypeName: fishName,
      freeSwimmingOn: null,
      spawnEventId: operation,
      tankId: target.tankId,
      sectionId: section.id,
      quantity: null,
      countKind: 'unknown',
      eggQuantity,
      eggCountKind:
        eggQuantity === null
          ? 'unknown'
          : input.estimated
            ? 'estimated'
            : 'exact',
      stage: 'eggs',
      parentBatchId: null,
      notes: '',
      updatedAt: stamp,
    });
    tx.set(movementRef, {
      batchId: operation,
      type: 'start',
      date: input.date,
      note: '',
      createdAt: stamp,
    });
  });
}
