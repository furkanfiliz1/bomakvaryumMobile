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
import { Customer } from '../types';

const COLLECTION_NAME = 'customers';

export const customerService = {
  // Tüm Müşterileri Getirme
  async getAll(): Promise<Customer[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('createdAt', 'desc'),
    );
    const querySnapshot = await getDocs(q);

    const customers: Customer[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      customers.push({
        id: docSnap.id,
        name: data.name || '',
        type: data.type || 'bireysel',
        phone: data.phone || '',
        city: data.city || '',
        notes: data.notes || '',
        createdAt: data.createdAt?.toDate() || new Date(),
        updatedAt: data.updatedAt?.toDate() || new Date(),
      });
    });

    return customers;
  },

  // Müşteri Ekleme
  async add(
    customer: Omit<Customer, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...customer,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    return docRef.id;
  },

  // Müşteri Güncelleme
  async update(
    id: string,
    data: Partial<Omit<Customer, 'id' | 'createdAt'>>,
  ): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  // Müşteri Silme
  async delete(id: string): Promise<void> {
    const failed = await deleteRecords('customer', [id]);
    if (failed.has(id)) throw Error(failed.get(id));
  },
};
