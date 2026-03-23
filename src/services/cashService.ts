import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  Timestamp,
  query,
  orderBy,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { CashTransaction, CashBalance } from '../types/cash';

const COLLECTION_NAME = 'cash_transactions';

export const cashService = {
  // Tüm kasa hareketlerini getir
  async getAll(): Promise<CashTransaction[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('createdAt', 'desc'),
    );
    const querySnapshot = await getDocs(q);

    const transactions: CashTransaction[] = [];
    querySnapshot.forEach(docSnap => {
      const data = docSnap.data();
      transactions.push({
        id: docSnap.id,
        userId: data.userId || '',
        username: data.username || '',
        amount: Number(data.amount) || 0,
        type: data.type || 'income',
        description: data.description || '',
        createdAt: data.createdAt,
      });
    });

    return transactions;
  },

  // Kasa hareketi ekle
  async add(transaction: {
    userId: string;
    username: string;
    amount: number;
    type: 'income' | 'expense';
    description: string;
  }): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      userId: transaction.userId,
      username: transaction.username,
      amount: Number(transaction.amount),
      type: transaction.type,
      description: transaction.description,
      createdAt: Timestamp.now(),
    });

    return docRef.id;
  },

  // Kasa hareketi sil
  async delete(id: string): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
  },

  // Kullanıcı bazlı bakiye hesapla
  getBalanceByUser(transactions: CashTransaction[]): CashBalance[] {
    const balanceMap = new Map<string, CashBalance>();

    transactions.forEach(transaction => {
      const existing = balanceMap.get(transaction.userId) || {
        userId: transaction.userId,
        username: transaction.username,
        balance: 0,
        totalIncome: 0,
        totalExpense: 0,
      };

      if (transaction.type === 'income') {
        existing.balance += Number(transaction.amount);
        existing.totalIncome += Number(transaction.amount);
      } else {
        existing.balance -= Number(transaction.amount);
        existing.totalExpense += Number(transaction.amount);
      }

      balanceMap.set(transaction.userId, existing);
    });

    return Array.from(balanceMap.values());
  },
};
