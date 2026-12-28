import { saveInventoryDocument } from './inventoryDocumentService';
import { db } from '../config/firebase';
import { collection, getDocs, doc, Timestamp, query, orderBy } from 'firebase/firestore';
import { Sale, SaleFormData } from '../types/sale';

const COLLECTION_NAME = 'sales';

export const salesService = {
  async addSale(sale: SaleFormData, operationId?:string): Promise<string> {
    const ref = operationId?doc(db,COLLECTION_NAME,operationId):doc(collection(db, COLLECTION_NAME));
    await saveInventoryDocument('sales', ref.id, { ...sale, date: Timestamp.fromDate(sale.date) }, true);
    return ref.id;
  },
  async updateSale(id: string, data: Partial<SaleFormData>): Promise<void> {
    await saveInventoryDocument('sales', id, {
      ...data,
      ...(data.date ? { date: Timestamp.fromDate(data.date) } : {}),
    });
  },
  async deleteSale(id: string): Promise<void> {
    await saveInventoryDocument('sales', id, null);
  },

  // Tüm Satışları Getirme
  async getAllSales(): Promise<Sale[]> {
    const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    const querySnapshot = await getDocs(q);

    const sales: Sale[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      sales.push({
        id: doc.id,
        inventoryVersion: data.inventoryVersion,
        customerId: data.customerId || '',
        customerName: data.customerName || '',
        date: data.date,
        items: data.items || [],
        subtotal: Number(data.subtotal) || 0,
        discount: Number(data.discount) || 0,
        total: Number(data.total) || 0,
        notes: data.notes || '',
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      });
    });

    return sales;
  },
};
