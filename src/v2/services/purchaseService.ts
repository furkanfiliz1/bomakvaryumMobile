import { saveInventoryDocument } from './inventoryDocumentService';
import { collection, doc, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Purchase } from '../types/purchase';

export const purchaseService = {
  // Get all purchases
  getAllPurchases: async (): Promise<Purchase[]> => {
    try {
      const purchasesRef = collection(db, 'purchases');
      const q = query(purchasesRef, orderBy('createdAt', 'desc'));
      const querySnapshot = await getDocs(q);

      return querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as unknown as Purchase[];
    } catch (error) {
      console.error('Error getting purchases:', error);
      throw error;
    }
  },

  addPurchase: async (data: Omit<Purchase, 'id' | 'createdAt'>,operationId?:string): Promise<string> => {
    const ref = operationId?doc(db,'purchases',operationId):doc(collection(db, 'purchases'));
    await saveInventoryDocument('purchases', ref.id, data, true);
    return ref.id;
  },
  updatePurchase: async (id: string, data: Partial<Purchase>): Promise<void> => {
    await saveInventoryDocument('purchases', id, data);
  },
  deletePurchase: async (id: string): Promise<void> => {
    await saveInventoryDocument('purchases', id, null);
  },
};
