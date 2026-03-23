import { Timestamp } from 'firebase/firestore';

export type CashTransactionType = 'income' | 'expense';

export interface CashTransaction {
  id?: string;
  userId: string;
  username: string;
  amount: number;
  type: CashTransactionType;
  description: string;
  createdAt?: Timestamp;
}

export interface CashBalance {
  userId: string;
  username: string;
  balance: number;
  totalIncome: number;
  totalExpense: number;
}

export const CASH_TRANSACTION_TYPES: Array<{ id: CashTransactionType; name: string }> = [
  { id: 'income', name: 'Gelir' },
  { id: 'expense', name: 'Gider' },
];

export const getTransactionTypeLabel = (type: string): string => {
  const found = CASH_TRANSACTION_TYPES.find(t => t.id === type);
  return found?.name ?? type;
};
