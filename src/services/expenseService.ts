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
import { Expense } from '../types/expense';

const COLLECTION_NAME = 'expenses';

export const expenseService = {
  // Tüm Giderleri Getirme
  async getAll(): Promise<Expense[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('createdAt', 'desc'),
    );
    const querySnapshot = await getDocs(q);

    const expenses: Expense[] = [];
    querySnapshot.forEach(docSnap => {
      const data = docSnap.data();
      expenses.push({
        id: docSnap.id,
        date: data.date,
        monthKey: data.monthKey || '',
        year: Number(data.year) || 0,
        category: data.category || 'diğer',
        amount: Number(data.amount) || 0,
        description: data.description || '',
        paymentType: data.paymentType || '',
        relatedPartyId: data.relatedPartyId || '',
        userId: data.userId || '',
        userName: data.userName || '',
        createdAt: data.createdAt,
        createdBy: data.createdBy || '',
      });
    });

    return expenses;
  },

  // Gider Ekleme
  async add(expense: {
    date: Date;
    category: string;
    amount: number;
    description?: string;
    paymentType?: string;
    userId?: string;
    userName?: string;
  }): Promise<string> {
    const date = expense.date;
    const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    const year = date.getFullYear();

    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      date: Timestamp.fromDate(date),
      monthKey,
      year,
      category: expense.category,
      amount: Number(expense.amount),
      description: expense.description || '',
      paymentType: expense.paymentType || '',
      userId: expense.userId || '',
      userName: expense.userName || '',
      createdAt: Timestamp.now(),
      createdBy: expense.userId || '',
    });

    return docRef.id;
  },

  // Gider Güncelleme
  async update(
    id: string,
    data: {
      date?: Date;
      category?: string;
      amount?: number;
      description?: string;
      paymentType?: string;
      userId?: string;
      userName?: string;
    },
  ): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    const updateData: Record<string, unknown> = { ...data };

    if (data.date) {
      const date = data.date;
      updateData.date = Timestamp.fromDate(date);
      updateData.monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      updateData.year = date.getFullYear();
    }

    await updateDoc(docRef, updateData);
  },

  // Gider Silme
  async delete(id: string): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
  },
};
