export interface CashTransaction {
  id?: string;
  expenseId?: string;
  paymentId?: string;
  userId: string;
  username: string;
  amount: number;
  type: 'income' | 'expense';
  description: string;
  createdAt?: string;
}

export interface CashBalance {
  userId: string;
  username: string;
  balance: number;
  totalIncome: number;
  totalExpense: number;
}
