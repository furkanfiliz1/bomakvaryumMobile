import {
  collection,
  addDoc,
  getDocs,
  query,
  orderBy,
  doc,
  Timestamp,
  runTransaction,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { CashTransaction, CashBalance } from '../types/cash';

class CashService {
  private collectionName = 'cash_transactions';

  async addTransaction(
    transaction: Omit<CashTransaction, 'id' | 'createdAt'>,
    operationId?: string,
  ): Promise<void> {
    if (operationId) {
      await runTransaction(db, async (tx) => {
        const target = doc(db, this.collectionName, operationId);
        if ((await tx.get(target)).exists()) return;
        tx.set(target, { ...transaction, createdAt: Timestamp.now() });
      });
      return;
    }
    await addDoc(collection(db, this.collectionName), {
      ...transaction,
      createdAt: Timestamp.now(),
    });
  }

  async updateTransaction(
    id: string,
    values: Pick<
      CashTransaction,
      'userId' | 'username' | 'amount' | 'type' | 'description'
    >,
  ): Promise<void> {
    if (
      !values.userId ||
      !values.description.trim() ||
      !Number.isFinite(values.amount) ||
      values.amount <= 0
    )
      throw Error('Kullanıcı, pozitif tutar ve açıklama gerekli.');
    await runTransaction(db, async (tx) => {
      const ref = doc(db, this.collectionName, id);
      const row = (await tx.get(ref)).data();
      if (!row) throw Error('Kasa hareketi bulunamadı.');
      if (row.expenseId || row.paymentId)
        throw Error('Bağlı kasa hareketini kaynak işlemden düzenleyin.');
      tx.update(ref, values);
    });
  }

  async deleteTransaction(id: string): Promise<void> {
    await runTransaction(db, async (tx) => {
      const ref = doc(db, this.collectionName, id);
      const row = (await tx.get(ref)).data();
      if (!row) return;
      if (row.expenseId || row.paymentId)
        throw Error('Bağlı kasa hareketini kaynak işlemden iptal edin.');
      tx.delete(ref);
    });
  }

  async getAllTransactions(): Promise<CashTransaction[]> {
    const q = query(
      collection(db, this.collectionName),
      orderBy('createdAt', 'desc'),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
      createdAt: doc.data().createdAt?.toDate().toISOString(),
    })) as CashTransaction[];
  }

  async getBalanceByUser(
    transactions: CashTransaction[],
  ): Promise<CashBalance[]> {
    const balanceMap = new Map<string, CashBalance>();

    transactions.forEach((transaction) => {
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
  }
}

export const cashService = new CashService();
