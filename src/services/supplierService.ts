import { deleteRecords } from '../v2/services/deleteService';
import {
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  Timestamp,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Supplier } from '../types';

const COLLECTION_NAME = 'suppliers';

export const supplierService = {
  // Tüm Tedarikçileri Getirme
  async getAll(): Promise<Supplier[]> {
    const q = query(collection(db, COLLECTION_NAME), orderBy('name', 'asc'));
    const querySnapshot = await getDocs(q);

    const suppliers: Supplier[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      suppliers.push({
        id: docSnap.id,
        name: data.name || '',
        fishIds: data.fishIds || [],
        phone: data.phone || '',
        address: data.address || '',
        notes: data.notes || '',
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      });
    });

    return suppliers;
  },

  // Tedarikçi Ekleme
  async add(
    supplier: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...supplier,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    return docRef.id;
  },

  // Tedarikçi Güncelleme
  async update(
    id: string,
    data: Partial<Omit<Supplier, 'id' | 'createdAt'>>,
  ): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  // Tedarikçi Silme
  async delete(id: string): Promise<void> {
    const failed = await deleteRecords('supplier', [id]);
    if (failed.has(id)) throw Error(failed.get(id));
  },
};
