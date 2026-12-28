import {
  collection,
  doc,
  onSnapshot,
  getDocs,
  addDoc,
  updateDoc,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { categoryKey } from '../utils/expenseCategories';

export type ExpenseCategoryRecord = {
  id: string;
  name: string;
  description: string;
  isActive: boolean;
};
const ref = () => collection(db, 'expenseCategories');
type Raw = {
  id: string;
  data: () => { name?: string; description?: string; isActive?: boolean };
};
const rows = (docs: Raw[]): ExpenseCategoryRecord[] =>
  docs
    .map((d) => ({
      id: d.id,
      name: d.data().name || '',
      description: d.data().description || '',
      isActive: d.data().isActive !== false,
    }))
    .filter((d) => d.name.trim())
    .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
export const expenseCategoryService = {
  watch(
    onData: (values: ExpenseCategoryRecord[]) => void,
    onError: (e: Error) => void,
  ) {
    return onSnapshot(ref(), (snap) => onData(rows(snap.docs)), onError);
  },
  async save(
    values: { name: string; description: string; isActive: boolean },
    id?: string,
  ) {
    const name = values.name.trim();
    if (!name || name.length > 80 || !categoryKey(name))
      throw Error('Geçerli kategori adı girin.');
    const list = rows((await getDocs(ref())).docs);
    if (
      list.some((c) => c.id !== id && categoryKey(c.name) === categoryKey(name))
    )
      throw Error('Bu kategori adı zaten kullanılıyor.');
    const data = {
      ...values,
      name,
      description: values.description.trim(),
      updatedAt: Timestamp.now(),
    };
    if (id) await updateDoc(doc(db, 'expenseCategories', id), data);
    else await addDoc(ref(), { ...data, createdAt: Timestamp.now() });
  },
};
