import { db } from '../config/firebase';
import { createExpenseStore } from './expenseStore';

export const expenseService = createExpenseStore(db);
