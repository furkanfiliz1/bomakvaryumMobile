import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Collection } from '../types/collection';
import { cashService } from './cashService';

const COLLECTION_NAME = 'collections';
const SALES_USER_ID = 'CEUQM60I32jmou5sA4rU'; // Sabit kullanıcı ID'si satışlar için

export const collectionService = {
  async getAll(): Promise<Collection[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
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

  async addCollection(data: {
    saleId: string;
    customerId: string;
    customerName: string;
    saleTotal: number;
    collectedAmount: number;
    date: Date;
    notes?: string;
  }): Promise<string> {
    // Tahsilat kaydı oluştur
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      saleId: data.saleId,
      customerId: data.customerId,
      customerName: data.customerName,
      saleTotal: data.saleTotal,
      collectedAmount: data.collectedAmount,
      date: Timestamp.fromDate(data.date),
      notes: data.notes || '',
      createdAt: Timestamp.now(),
    });

    // Kasaya gelir olarak ekle
    await cashService.add({
      userId: SALES_USER_ID,
      username: 'Dükkan',
      amount: Number(data.collectedAmount),
      type: 'income',
      description: `${data.customerName} - Satış Tahsilatı`,
    });

    return docRef.id;
  },
};
