import {
  collection,
  doc,
  getDocs,
  onSnapshot,
  runTransaction,
  Timestamp,
  type Transaction,
  type Firestore,
  type DocumentData,
} from 'firebase/firestore';
import type { Expense, ExpenseFormData } from '../types/expense';
import { calendarMonth } from '../utils/reportPeriod';
import {
  monthlyCategory,
  recorded,
  type MonthlyExpense,
} from '../utils/monthlyExpenses';

type Input = ExpenseFormData & { userName?: string };
const duplicate =
  'Bu ay bu gider kaydedilmiş. Ek bir gider için Giderler sayfasını kullanın.';
function rows(docs: { id: string; data: () => DocumentData }[]): Expense[] {
  return docs
    .map((d) => {
      const e = d.data();
      return {
        ...e,
        id: d.id,
        amount: Number(e.amount) || 0,
        category: e.category || 'diğer',
        description: e.description || '',
        userName: e.userName || '',
        userId: e.userId || '',
        monthKey: e.monthKey || calendarMonth(e.date),
        year: Number(e.year) || 0,
      } as Expense;
    })
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}
function fields(input: Input) {
  const monthKey = calendarMonth(input.date),
    amount = Number(input.amount);
  if (
    !monthKey ||
    !input.category ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    !input.userId
  )
    throw Error(
      'Gider için tarih, kategori, kullanıcı ve pozitif tutar gerekli.',
    );
  if (input.paymentType === 'nakit' && !input.userName)
    throw Error('Nakit işlem için kullanıcı seçin.');
  return {
    date: Timestamp.fromDate(input.date),
    monthKey,
    year: Number(monthKey.slice(0, 4)),
    category: input.category,
    amount,
    description: input.description || '',
    paymentType: input.paymentType || '',
    relatedPartyId: input.relatedPartyId || '',
    userId: input.userId,
    userName: input.userName || '',
  };
}
export function createExpenseStore(db: Firestore) {
  const ref = (id: string) => doc(db, 'expenses', id);
  const cashRef = (id: string) => doc(db, 'cash_transactions', 'expense-' + id);
  // A pointer serializes quick entries from separate clients. Normal purchases of feed etc. can repeat.
  async function reserve(
    tx: Transaction,
    data: ReturnType<typeof fields>,
    id: string,
    quick?: MonthlyExpense['id'],
  ) {
    const category = monthlyCategory(data);
    if (
      quick &&
      (category !== quick || data.monthKey !== calendarMonth(new Date()))
    )
      throw Error('Gideri ve güncel ayı kontrol edin.');
    if (!category) return;
    const key = doc(db, 'expenseMonths', data.monthKey + '-' + category);
    const last = (await tx.get(key)).data()?.expenseId;
    if (
      quick &&
      last &&
      recorded((await tx.get(ref(last))).data(), data.monthKey, quick)
    )
      throw Error(duplicate);
    tx.set(key, { expenseId: id, monthKey: data.monthKey, category });
  }
  function syncCash(
    tx: Transaction,
    id: string,
    data: ReturnType<typeof fields>,
    createdAt: Timestamp,
  ) {
    if (data.paymentType === 'nakit') {
      tx.set(cashRef(id), {
        expenseId: id,
        userId: data.userId,
        username: data.userName,
        amount: data.amount,
        type: 'expense',
        createdAt,
        description:
          'Gider · ' +
          data.category +
          ' · ' +
          (data.description || 'Açıklama yok'),
      });
    } else tx.delete(cashRef(id));
  }
  return {
    watchExpenses(
      accept: (values: Expense[]) => void,
      fail: (e: Error) => void,
    ) {
      return onSnapshot(
        collection(db, 'expenses'),
        (snapshot) => accept(rows(snapshot.docs)),
        fail,
      );
    },
    async getAllExpenses() {
      return rows((await getDocs(collection(db, 'expenses'))).docs);
    },
    async addExpense(
      input: Input,
      quick?: MonthlyExpense['id'],
      operationId?: string,
    ): Promise<string> {
      const data = fields(input),
        expense = operationId
          ? doc(db, 'expenses', operationId)
          : doc(collection(db, 'expenses'));
      const id = operationId || expense.id;
      if (
        quick &&
        (await this.getAllExpenses()).some((e) =>
          recorded(e, data.monthKey, quick),
        )
      )
        throw Error(duplicate);
      await runTransaction(db, async (tx) => {
        if (operationId && (await tx.get(expense)).exists()) return;
        const now = Timestamp.now();
        await reserve(tx, data, id, quick);
        tx.set(expense, {
          ...data,
          createdAt: now,
          createdBy: data.userId,
          linkedCash: true,
        });
        if (data.paymentType === 'nakit') syncCash(tx, id, data, now);
      });
      return id;
    },
    async updateExpense(id: string, input: Input) {
      const data = fields(input);
      await runTransaction(db, async (tx) => {
        const old = (await tx.get(ref(id))).data();
        if (!old) throw Error('Gider bulunamadı.');
        await reserve(tx, data, id);
        tx.update(ref(id), data);
        if (
          old.linkedCash &&
          (old.paymentType === 'nakit' || data.paymentType === 'nakit')
        )
          syncCash(tx, id, data, old.createdAt || Timestamp.now());
      });
    },
    async deleteExpense(id: string) {
      await runTransaction(db, async (tx) => {
        const old = (await tx.get(ref(id))).data();
        if (!old) return;
        if (old.linkedCash && old.paymentType === 'nakit')
          tx.delete(cashRef(id));
        tx.delete(ref(id));
      });
    },
  };
}
