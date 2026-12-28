import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import { db } from '../config/firebase';
import { Collection, CollectionFormData } from '../types/collection';
import { addLedgerPayment, deleteLedgerCollection } from './paymentLedgerService';

const COLLECTION_NAME = 'collections';

class CollectionService {
  async addCollection(collectionData: CollectionFormData, operationId?: string): Promise<void> {
    await addLedgerPayment('collections', collectionData, operationId);
  }

  async getAllCollections(): Promise<Collection[]> {
    const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);

    return snapshot.docs.map((doc) => {
      const data = doc.data();
      return {
        id: doc.id,
        ...data,
        date: data.date?.toDate().toISOString(),
        createdAt: data.createdAt?.toDate().toISOString(),
      } as Collection;
    });
  }

  async getCollectionsBySale(saleId: string): Promise<Collection[]> {
    const allCollections = await this.getAllCollections();
    return allCollections.filter((c) => c.saleId === saleId);
  }

  async deleteCollection(collectionId: string): Promise<void> {
    await deleteLedgerCollection(collectionId);
  }
}

export const collectionService = new CollectionService();
