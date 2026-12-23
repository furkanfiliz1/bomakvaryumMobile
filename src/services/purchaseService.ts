import { saveInventoryDocument } from './inventoryDocumentService';
import {
  collection,
  addDoc,
  getDocs,
  doc,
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
    const ref = doc(collection(db, PURCHASES_COLLECTION));
    await saveInventoryDocument('purchases', ref.id, purchase, true);
    return ref.id;
  },
  async update(id: string, data: Partial<Purchase>): Promise<void> {
    await saveInventoryDocument('purchases', id, data);
  },
  async delete(id: string): Promise<void> {
    await saveInventoryDocument('purchases', id, null);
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
