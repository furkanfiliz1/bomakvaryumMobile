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
import { Sale } from '../types/sale';
import { Collection } from '../types/collection';

const COLLECTION_NAME = 'sales';
const COLLECTIONS_COLLECTION = 'collections';

export const salesService = {
  // ─── SATIŞLAR ─────────────────────────────────────────────────

  async getAll(): Promise<Sale[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('createdAt', 'desc'),
    );
    const querySnapshot = await getDocs(q);

    const sales: Sale[] = [];
    querySnapshot.forEach(docSnap => {
      const data = docSnap.data();
      sales.push({
        id: docSnap.id,
        customerId: data.customerId || '',
        customerName: data.customerName || '',
        date: data.date,
        items: data.items || [],
        subtotal: Number(data.subtotal) || 0,
        discount: Number(data.discount) || 0,
        total: Number(data.total) || 0,
        notes: data.notes || '',
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        paidAmount: Number(data.paidAmount) || 0,
        remainingAmount: Number(data.remainingAmount) || 0,
        status: data.status || 'pending',
      });
    });

    return sales;
  },

  async add(sale: Omit<Sale, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...sale,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    return docRef.id;
  },

  async update(id: string, data: Partial<Sale>): Promise<void> {
    await updateDoc(doc(db, COLLECTION_NAME, id), {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  async delete(id: string): Promise<void> {
    await deleteDoc(doc(db, COLLECTION_NAME, id));
  },

  // ─── TAHSİLATLAR ─────────────────────────────────────────────

  async getAllCollections(): Promise<Collection[]> {
    const q = query(
      collection(db, COLLECTIONS_COLLECTION),
      orderBy('createdAt', 'desc'),
    );
    const snapshot = await getDocs(q);

    return snapshot.docs.map(docSnap => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        ...data,
        date: data.date?.toDate?.().toISOString() || '',
        createdAt: data.createdAt?.toDate?.().toISOString() || '',
      } as Collection;
    });
  },
};
