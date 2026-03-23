import { Timestamp } from 'firebase/firestore';

export type ExpenseCategory =
  | 'kira'
  | 'elektrik'
  | 'doğalgaz'
  | 'akvaryumMalzeme'
  | 'yem'
  | 'poşet'
  | 'malzeme'
  | 'kargo'
  | 'diğer'
  | 'Kredi Taksit';

export type PaymentType = 'nakit' | 'kart';

export interface Expense {
  id?: string;
  date: Timestamp;
  monthKey: string;
  year: number;
  category: ExpenseCategory;
  amount: number;
  description?: string;
  paymentType?: PaymentType;
  relatedPartyId?: string;
  userId?: string;
  userName?: string;
  createdAt?: Timestamp;
  createdBy?: string;
}

export const EXPENSE_CATEGORIES: Array<{ id: ExpenseCategory; name: string }> = [
  { id: 'kira', name: 'Kira' },
  { id: 'elektrik', name: 'Elektrik' },
  { id: 'doğalgaz', name: 'Doğalgaz' },
  { id: 'akvaryumMalzeme', name: 'Akvaryum Malzeme' },
  { id: 'yem', name: 'Yem' },
  { id: 'poşet', name: 'Poşet' },
  { id: 'malzeme', name: 'Malzeme' },
  { id: 'kargo', name: 'Kargo' },
  { id: 'diğer', name: 'Diğer' },
  { id: 'Kredi Taksit', name: 'Kredi Taksit' },
];

export const PAYMENT_TYPES: Array<{ id: PaymentType; name: string }> = [
  { id: 'nakit', name: 'Nakit' },
  { id: 'kart', name: 'Kart' },
];

export const getCategoryLabel = (category: string): string => {
  const found = EXPENSE_CATEGORIES.find(c => c.id === category);
  return found?.name ?? category;
};

export const getPaymentTypeLabel = (type: string): string => {
  const found = PAYMENT_TYPES.find(t => t.id === type);
  return found?.name ?? type;
};
