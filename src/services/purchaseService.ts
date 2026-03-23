import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  Timestamp,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Purchase, PurchasePayment } from '../types/purchase';

const PURCHASES_COLLECTION = 'purchases';
const PAYMENTS_COLLECTION = 'purchase_payments';

export const purchaseService = {
  // ─── ALIŞLAR ─────────────────────────────────────────────────

  async getAll(): Promise<Purchase[]> {
    const q = query(
      collection(db, PURCHASES_COLLECTION),
      orderBy('createdAt', 'desc'),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({
      id: d.id,
      ...d.data(),
    })) as Purchase[];
  },

  async add(
    purchase: Omit<Purchase, 'id' | 'createdAt'>,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, PURCHASES_COLLECTION), {
      ...purchase,
      createdAt: Timestamp.now(),
    });
    return docRef.id;
  },

  async update(id: string, data: Partial<Purchase>): Promise<void> {
    await updateDoc(doc(db, PURCHASES_COLLECTION, id), data);
  },

  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, PURCHASES_COLLECTION, id));
  },

  // ─── ÖDEMELEr ────────────────────────────────────────────────

  async getAllPayments(): Promise<PurchasePayment[]> {
    const q = query(
      collection(db, PAYMENTS_COLLECTION),
      orderBy('date', 'desc'),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({
      id: d.id,
      ...d.data(),
    })) as PurchasePayment[];
  },

  async addPayment(
    payment: Omit<PurchasePayment, 'id' | 'createdAt'>,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, PAYMENTS_COLLECTION), {
      ...payment,
      createdAt: Timestamp.now(),
    });
    return docRef.id;
  },
};
