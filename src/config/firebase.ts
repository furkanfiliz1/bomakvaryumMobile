import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

// Web projesindeki (bomakvaryumotomasyon) firebase.ts ile aynı config
const firebaseConfig = {
  apiKey: 'AIzaSyAC8MCfS7FXcm4f7DzyP6EtGi7j1ztbxqU',
  authDomain: 'bomakvaryum-d98d2.firebaseapp.com',
  databaseURL: 'https://bomakvaryum-d98d2-default-rtdb.europe-west1.firebasedatabase.app',
  projectId: 'bomakvaryum-d98d2',
  storageBucket: 'bomakvaryum-d98d2.firebasestorage.app',
  messagingSenderId: '1007339268927',
  appId: '1:1007339268927:web:8beafef94a748314ebc18a',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app);
export default app;
