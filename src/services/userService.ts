import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
  orderBy,
  Timestamp,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { User, CreateUserInput } from '../types/user';

const COLLECTION_NAME = 'users';

export const userService = {
  // Kullanıcı Ekleme
  async add(userData: CreateUserInput): Promise<string> {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      ...userData,
      role: 'admin',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    return docRef.id;
  },

  // Kullanıcı Güncelleme
  async update(id: string, data: Partial<CreateUserInput>): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await updateDoc(docRef, {
      ...data,
      updatedAt: Timestamp.now(),
    });
  },

  // Kullanıcı Silme
  async delete(id: string): Promise<void> {
    const docRef = doc(db, COLLECTION_NAME, id);
    await deleteDoc(docRef);
  },

  // Tüm Kullanıcıları Getirme
  async getAll(): Promise<User[]> {
    const q = query(collection(db, COLLECTION_NAME), orderBy('username'));
    const querySnapshot = await getDocs(q);

    const users: User[] = [];
    querySnapshot.forEach(docSnap => {
      const data = docSnap.data();
      users.push({
        id: docSnap.id,
        username: data.username,
        password: data.password,
        role: data.role,
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      });
    });

    return users;
  },

  // Kullanıcı adı ve şifre ile giriş kontrolü — web projesindeki validateUser ile aynı
  async validateUser(username: string, password: string): Promise<User | null> {
    const q = query(
      collection(db, COLLECTION_NAME),
      where('username', '==', username),
      where('password', '==', password),
    );
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      return null;
    }

    const doc = querySnapshot.docs[0];
    const data = doc.data();
    return {
      id: doc.id,
      username: data.username,
      password: data.password,
      role: data.role,
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    };
  },

  // Tüm Kullanıcıları Getirme
  async getAllUsers(): Promise<User[]> {
    const q = query(collection(db, COLLECTION_NAME), orderBy('username'));
    const querySnapshot = await getDocs(q);

    const users: User[] = [];
    querySnapshot.forEach((docSnap) => {
      const data = docSnap.data();
      users.push({
        id: docSnap.id,
        username: data.username,
        password: data.password,
        role: data.role,
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      });
    });

    return users;
  },
};
