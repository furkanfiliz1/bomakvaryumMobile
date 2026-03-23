import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  Fish,
  FishCategory,
  CreateFishInput,
  CreateFishCategoryInput,
} from '../types/fish';

const CATEGORIES_COLLECTION = 'fishCategories';
const FISHES_COLLECTION = 'fishes';

export const fishService = {
  // ─── KATEGORİLER ─────────────────────────────────────────────

  async getAllCategories(): Promise<FishCategory[]> {
    const q = query(
      collection(db, CATEGORIES_COLLECTION),
      orderBy('name'),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        name: data.name || '',
        description: data.description || '',
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      } as FishCategory;
    });
  },

  async addCategory(input: CreateFishCategoryInput): Promise<FishCategory> {
    const docRef = await addDoc(collection(db, CATEGORIES_COLLECTION), {
      name: input.name,
      description: input.description || '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: docRef.id, ...input };
  },

  async updateCategory(
    id: string,
    input: CreateFishCategoryInput,
  ): Promise<void> {
    await updateDoc(doc(db, CATEGORIES_COLLECTION, id), {
      name: input.name,
      description: input.description || '',
      updatedAt: serverTimestamp(),
    });
  },

  async deleteCategory(id: string): Promise<void> {
    await deleteDoc(doc(db, CATEGORIES_COLLECTION, id));
  },

  // ─── BALIK TÜRLERİ ──────────────────────────────────────────

  async getAllFishes(): Promise<Fish[]> {
    const q = query(collection(db, FISHES_COLLECTION), orderBy('name'));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => {
      const data = d.data();
      return {
        id: d.id,
        categoryId: data.categoryId || '',
        categoryName: data.categoryName || '',
        name: data.name || '',
        unitPrice: Number(data.unitPrice) || 0,
        stock: Number(data.stock) || 0,
        availableSizes: data.availableSizes || [],
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      } as Fish;
    });
  },

  async addFish(input: CreateFishInput): Promise<Fish> {
    const docRef = await addDoc(collection(db, FISHES_COLLECTION), {
      ...input,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { id: docRef.id, ...input };
  },

  async updateFish(id: string, input: Partial<CreateFishInput>): Promise<void> {
    await updateDoc(doc(db, FISHES_COLLECTION, id), {
      ...input,
      updatedAt: serverTimestamp(),
    });
  },

  async deleteFish(id: string): Promise<void> {
    await deleteDoc(doc(db, FISHES_COLLECTION, id));
  },
};
