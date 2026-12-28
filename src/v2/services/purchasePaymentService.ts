import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  PurchasePayment,
  PurchasePaymentFormData,
} from '../types/purchasePayment';
import { addLedgerPayment } from './paymentLedgerService';

const COLLECTION_NAME = 'purchase_payments';

class PurchasePaymentService {
  async addPayment(
    paymentData: PurchasePaymentFormData,
    operationId?: string,
  ): Promise<void> {
    await addLedgerPayment('purchase_payments', paymentData, operationId);
  }

  async getAllPayments(): Promise<PurchasePayment[]> {
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('createdAt', 'desc'),
    );
    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        date: data.date?.toDate().toISOString(),
        createdAt: data.createdAt?.toDate().toISOString(),
      } as PurchasePayment;
    });
  }

  async getPaymentsByPurchase(purchaseId: string): Promise<PurchasePayment[]> {
    const allPayments = await this.getAllPayments();
    return allPayments.filter((p) => p.purchaseId === purchaseId);
  }
}

export const purchasePaymentService = new PurchasePaymentService();
