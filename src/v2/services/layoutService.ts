import { collection, doc, getDoc, getDocs, runTransaction, Timestamp, Transaction } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { Draft, Plan, Published } from '../types/layout';
import type { Tank } from '../types/tank';
import { initialPartitions, divide, DividerAction, partitions, resolveSection } from '../utils/partitions';
import { sectionRenamePreview, SectionRename } from '../utils/sectionNaming';
import { groupPreview, rackGroup, rackDefaultPrefix, GroupSelection } from '../utils/tankGrouping';
import { validatePlan, checkRackCapacity } from '../utils/layout';

export const newId = () => doc(collection(db, 'tanks')).id;
export const currentRef = () => doc(db, 'aquariumLayouts', 'current');
const draftRef = (author: string) => doc(db, 'aquariumDrafts', 'user-' + encodeURIComponent(author));
export async function getLayout() {
  return (await getDoc(currentRef())).data() as Published | undefined;
}
export async function getDraft(author: string) {
  return (await getDoc(draftRef(author))).data() as Draft | undefined;
}
export function requireActive(t: Tank | undefined, inventoryId?: string, slot?: string) {
  if (!t || t.isActive === false || t.inventoryId !== inventoryId)
    throw Error('Güncel envanterden aktif bir akvaryum seçin.');
  if (slot !== undefined && !resolveSection(t, slot)) throw Error('Bölme bulunamadı. Tekrar seçin.');
}
export async function activeTank(tx: Transaction, id: string, slot?: string) {
  const t = (await tx.get(doc(db, 'tanks', id))).data() as Tank | undefined;
  const published = (await tx.get(currentRef())).data() as Published | undefined;
  if (!published?.plan?.tanks?.some(p => p.id === id)) throw Error('Akvaryum güncel yerleşimde bulunamadı.');
  requireActive(t, published.inventoryId, slot);
  return t!;
}
export function saveDraft(author: string, draft: Draft) {
  validatePlan(draft.plan);
  return runTransaction(db, async (tx) => {
    const ref = draftRef(author),
      old = (await tx.get(ref)).data(),
      active = (await tx.get(currentRef())).data();
    if ((old?.version || 0) !== draft.version || (active?.revision || 0) !== draft.base)
      throw Error('Plan başka bir ekranda değişti. Taslağı dışa aktarın ve güncel planı açın.');
    const version = draft.version + 1;
    tx.set(ref, { ...draft, version, updatedAt: Timestamp.now() });
    return version;
  });
}
export const testInventoryEnabled =
  (typeof db === 'object' && 'localPreview' in db && db.localPreview === true) ||
  db.app?.options.projectId === 'bomakvaryum-test';

export async function publishPlan(
  plan: Plan,
  base: number,
  author: string,
  operationId: string,
  draftVersion: number,
  freshInventory = false,
) {
  if (freshInventory && !testInventoryEnabled) throw Error('Yalnız test envanteri yenilenebilir.');
  validatePlan(plan);
  plan.racks.forEach((r) => checkRackCapacity(plan, r));
  if (!plan.floors.length || !plan.tanks.length) throw Error('Uygulamak için en az bir akvaryum gerekli.');
  const ref = currentRef(),
    receipt = doc(db, 'aquariumLayoutVersions', operationId);
  return runTransaction(db, async (tx) => {
    const live = (await tx.get(ref)).data() as Published | undefined;
    if ((await tx.get(receipt)).exists()) {
      if (live?.operationId === operationId) return live;
      throw Error('Plan zaten uygulanmış. Güncel sürümü açın.');
    }
    if ((live?.revision || 0) !== base)
      throw Error('Plan değişti. Yerel çiziminizi dışa aktarın ve güncel planı açın.');
    const draft = (await tx.get(draftRef(author))).data();
    if ((draft?.version || 0) !== draftVersion)
      throw Error('Diğer ekranda yeni taslak var. Önce taslağı kontrol edin.');
    const inventoryId = freshInventory ? operationId : live?.inventoryId || operationId;
    const previousPlan = freshInventory ? undefined : live?.plan;
    const known = new Map(previousPlan?.tanks.map((t) => [t.id, t.code]));
    for (const [k, n] of Object.entries(previousPlan?.counters || {}))
      if ((plan.counters[k] || 0) < n) throw Error('Tank numarası geriye alınamaz.');
    for (const t of plan.tanks)
      if (known.has(t.id) && known.get(t.id) !== t.code) throw Error('Onaylı tankın kodu değiştirilemez.');
    const added = plan.tanks.filter((t) => !known.has(t.id));
    if (added.length > 400) throw Error('Tek seferde en fazla 400 yeni akvaryum ekleyin.');
    const docs = await Promise.all(added.map((t) => tx.get(doc(db, 'tanks', t.id))));
    const naming = freshInventory
      ? {}
      : Object.fromEntries(Object.entries(live?.sectionNaming || {}).map(([id, rule]) => [id, { ...rule }]));
    const grouping = freshInventory || !live?.tankGrouping ? undefined : JSON.parse(JSON.stringify(live.tankGrouping)) as NonNullable<Published['tankGrouping']>;
    const now = Timestamp.now();
    docs.forEach((s, i) => {
      if (s.exists()) {
        if (
          freshInventory ||
          !live ||
          s.data().inventoryId !== inventoryId ||
          !s.data().isActive ||
          s.data().code !== added[i].code
        )
          throw Error('Tank kimliği çakışıyor.');
        return;
      }
      const roomId = plan.racks.find((r) => r.id === added[i].rackId)?.roomId || '';
      const rack = plan.racks.find((r) => r.id === added[i].rackId);
      let group = grouping && rackGroup(grouping.groups, rack);
      if (grouping && rack && !group) {
        const prefix = rackDefaultPrefix(rack);
        if (!/^[A-ZÇĞİÖŞÜ]{1,5}$/.test(prefix)) throw Error('Yeni set için geçerli grup öneki girin.');
        group = { prefix, name: prefix, rackIds: [rack.id], next: Math.max(1, (plan.counters[prefix] || 0) + 1) };
        grouping.groups.push(group);
      }
      if (group && rack && !group.rackIds.includes(rack.id)) group.rackIds.push(rack.id);
      const rule = group || (!grouping ? naming[roomId] : undefined);
      if (
        !grouping &&
        !rule &&
        Object.values(naming).some((n) => added[i].code.replace(/\d+$/, '').toLocaleUpperCase('tr-TR') === n.prefix)
      )
        throw Error('Bu akvaryum öneki başka bir odanın bölme numaralarına ayrılmış.');
      const parts = initialPartitions(added[i].initialCompartments).map((p) =>
        rule ? { ...p, label: rule.prefix + rule.next++ } : p,
      );
      tx.set(s.ref, {
        inventoryId,
        name: added[i].code,
        code: added[i].code,
        isActive: true,
        partitions: parts,
        partitionVersion: 0,
        createdAt: now,
        updatedAt: now,
      });
    });
    const next = {
      inventoryId,
      revision: base + 1,
      operationId,
      author,
      plan,
      ...(Object.keys(naming).length && !grouping ? { sectionNaming: naming } : {}),
      ...(grouping ? { tankGrouping: grouping } : {}),
      updatedAt: now,
    };
    tx.set(receipt, next);
    tx.set(ref, next);
    if (draft) tx.delete(draftRef(author));
    return next;
  });
}
export function changeDivider(t: Tank, action: DividerAction, operationId: string, author: string) {
  return runTransaction(db, async (tx) => {
    const history = doc(db, 'tankMovements', operationId);
    if ((await tx.get(history)).exists()) return;
    const tank = await activeTank(tx, t.id!);
    if (!tank.inventoryId || tank.partitionVersion !== t.partitionVersion)
      throw Error('Bölmeler değişti. Güncel bölmeleri kontrol edin.');
    const live = (await tx.get(currentRef())).data() as Published;
    const placement = live.plan.tanks.find((p) => p.id === t.id);
    const roomId = live.plan.racks.find((r) => r.id === placement?.rackId)?.roomId || '';
    const grouping = live.tankGrouping && JSON.parse(JSON.stringify(live.tankGrouping)) as NonNullable<Published['tankGrouping']>;
    const group =
      grouping &&
      rackGroup(
        grouping.groups,
        live.plan.racks.find((r) => r.id === placement?.rackId),
      );
    const storedRule = group || (!grouping ? live.sectionNaming?.[roomId] : undefined);
    const rule = storedRule && { ...storedRule };
    const before = partitions(tank),
      after = divide(before, action).map((p) => (rule && !p.label ? { ...p, label: rule.prefix + rule.next++ } : p));
    const now = Timestamp.now();
    tx.update(doc(db, 'tanks', t.id!), {
      partitions: after,
      partitionVersion: (tank.partitionVersion || 0) + 1,
      updatedAt: now,
    });
    if (group && grouping && rule) {
      group.next = rule.next;
      tx.update(currentRef(), { tankGrouping: grouping });
    } else if (rule) tx.update(currentRef(), { sectionNaming: { ...live.sectionNaming, [roomId]: rule } });
    tx.set(history, { type: action.type, author, tankId: t.id, inventoryId: tank.inventoryId, before, after, at: now });
  });
}

// Explicit, previewed room renaming changes only the display metadata on existing tank documents.
export async function nameRoomSections(
  roomId: string,
  prefix: string,
  revision: number,
  expected: SectionRename[],
  author: string,
) {
  const inventory = await getDocs(collection(db, 'tanks'));
  const audit = doc(db, 'tankMovements', newId());
  return runTransaction(db, async (tx) => {
    const live = (await tx.get(currentRef())).data() as Published | undefined;
    if (!live || live.revision !== revision) throw Error('Yerleşim değişti. Önizlemeyi yeniden açın.');
    const ids = [...new Set([...inventory.docs.map((d) => d.id), ...live.plan.tanks.map((p) => p.id)])];
    const snapshots = await Promise.all(ids.map((id) => tx.get(doc(db, 'tanks', id))));
    const tanks = snapshots.filter((s) => s.exists()).map((s) => ({ ...s.data(), id: s.id }) as Tank);
    if (live.tankGrouping) throw Error('Grup numaralandırmasını kullanın.');
    const preview = sectionRenamePreview(live, tanks, roomId, prefix);
    if (JSON.stringify(preview.rows) !== JSON.stringify(expected))
      throw Error('Bölme bilgileri değişti. Önizlemeyi yeniden açın.');
    if (preview.rows.length > 400) throw Error('Bir seferde en fazla 400 bölüm isimlendirilebilir.');
    for (const t of tanks) {
      const rows = preview.rows.filter((r) => r.tankId === t.id);
      if (!rows.length || rows.every((r) => resolveSection(t, r.sectionId)?.label === r.name)) continue;
      tx.update(doc(db, 'tanks', t.id!), {
        partitions: partitions(t).map((p) => ({ ...p, label: rows.find((r) => r.sectionId === p.id)!.name })),
        partitionVersion: (t.partitionVersion || 0) + 1,
        updatedAt: Timestamp.now(),
      });
    }
    tx.update(currentRef(), {
      sectionNaming: { ...live.sectionNaming, [roomId]: { prefix: preview.prefix, next: preview.next } },
    });
    tx.set(audit, {
      type: 'section-naming',
      roomId,
      author,
      inventoryId: live.inventoryId,
      rows: preview.rows,
      at: Timestamp.now(),
    });
    return preview.rows.length;
  });
}

// All label changes and the complete before/after mapping commit together. No stock or production writes.
export async function applyTankGrouping(
  revision: number,
  groupVersion: number,
  selection: GroupSelection | undefined,
  expected: ReturnType<typeof groupPreview>,
  author: string,
) {
  const inventory = await getDocs(collection(db, 'tanks'));
  const audit = doc(db, 'tankMovements', newId());
  return runTransaction(db, async (tx) => {
    const live = (await tx.get(currentRef())).data() as Published | undefined;
    if (!live || live.revision !== revision || (live.tankGrouping?.version || 0) !== groupVersion)
      throw Error('Yerleşim veya gruplar değişti. Önizlemeyi yeniden açın.');
    const ids = [...new Set([...inventory.docs.map((d) => d.id), ...live.plan.tanks.map((p) => p.id)])];
    const snapshots = await Promise.all(ids.map((id) => tx.get(doc(db, 'tanks', id))));
    const tanks = snapshots.filter((s) => s.exists()).map((s) => ({ ...s.data(), id: s.id }) as Tank);
    const preview = groupPreview(live, tanks, selection);
    if (JSON.stringify(preview) !== JSON.stringify(expected))
      throw Error('Numaralar değişti. Önizlemeyi yeniden açın.');
    const changes = tanks.flatMap((t) => {
      const rows = preview.rows.filter((r) => r.tankId === t.id);
      return rows.length && rows.some((r) => resolveSection(t, r.sectionId)?.label !== r.name) ? [{ t, rows }] : [];
    });
    if (changes.length > 400) throw Error('Bir seferde en fazla 400 akvaryum düzenlenebilir.');
    for (const { t, rows } of changes)
      tx.update(doc(db, 'tanks', t.id!), {
        partitions: partitions(t).map((p) => ({ ...p, label: rows.find((r) => r.sectionId === p.id)!.name })),
        partitionVersion: (t.partitionVersion || 0) + 1,
        updatedAt: Timestamp.now(),
      });
    tx.update(currentRef(), { tankGrouping: preview.grouping });
    tx.set(audit, {
      type: 'section-naming',
      inventoryId: live.inventoryId,
      author,
      at: Timestamp.now(),
      rows: preview.rows,
      beforeGrouping: live.tankGrouping || null,
      beforeRoomNaming: live.sectionNaming || null,
      afterGrouping: preview.grouping,
      beforePartitions: changes.map(({ t }) => ({
        id: t.id,
        partitions: partitions(t),
        version: t.partitionVersion || 0,
      })),
    });
    return changes.length;
  });
}

