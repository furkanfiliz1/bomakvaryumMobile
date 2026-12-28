import { collection, doc, getDocs, onSnapshot, runTransaction, Timestamp } from 'firebase/firestore';
import { db } from '../config/firebase';
import type { ProductionTaskState } from '../types/breeding';
import type { ProductionTask } from '../utils/breeding';
import { validDay } from '../utils/breeding';
import { calendarDay } from '../utils/reportPeriod';
export const productionTaskService = {
  async getStates() {
    const snap = await getDocs(collection(db, 'productionTaskStates'));
    return snap.docs.map((d) => ({ ...d.data(), id: d.id }) as ProductionTaskState);
  },
  watchStates(next: (states: ProductionTaskState[]) => void, error: (e: Error) => void) {
    return onSnapshot(
      collection(db, 'productionTaskStates'),
      (snap) => next(snap.docs.map((d) => ({ ...d.data(), id: d.id }) as ProductionTaskState)),
      error,
    );
  },
  async update(
    task: ProductionTask,
    status: ProductionTaskState['status'],
    until: string | null,
    note: string,
    operationId: string,
  ) {
    if (task.trialDay === 40 && status !== 'open')
      throw Error('40. gün için eşleşme kararı gerekir; uyarı kapatılamaz.');
    if (!task.id || !['open', 'snoozed', 'done'].includes(status)) throw Error('Geçerli bir iş ve durum seçin.');
    if (status === 'done' && task.kind !== 'review') throw Error('Yavru kontrolü için önce kontrol sonucunu girin.');
    if (!note.trim()) throw Error('İşlem için kısa bir açıklama girin.');
    if (status === 'snoozed' && (!until || !validDay(until, until) || until <= calendarDay(new Date())))
      throw Error('Erteleme için gelecek bir gün seçin.');
    await runTransaction(db, async (tx) => {
      const history = doc(db, 'productionTaskHistory', operationId);
      const prior = await tx.get(history);
      if (prior.exists()) {
        if (prior.data().taskId !== task.id || prior.data().status !== status)
          throw Error('İşlem kimliği başka bir işe ait.');
        return;
      }
      const target = doc(db, 'productionTaskStates', encodeURIComponent(task.id));
      const previous = await tx.get(target);
      tx.set(target, {
        taskId: task.id,
        kind: task.kind,
        status,
        until: status === 'snoozed' ? until : null,
        note: note.trim(),
        updatedAt: Timestamp.now(),
      });
      tx.set(history, {
        taskId: task.id,
        kind: task.kind,
        status,
        until: status === 'snoozed' ? until : null,
        note: note.trim(),
        previousStatus: previous.data()?.status || 'open',
        createdAt: Timestamp.now(),
      });
    });
  },
};

