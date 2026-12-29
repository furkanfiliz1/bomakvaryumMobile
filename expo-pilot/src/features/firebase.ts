import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const apiKey = process.env.EXPO_PUBLIC_BOM_TEST_API_KEY;
const appId = process.env.EXPO_PUBLIC_BOM_TEST_APP_ID;
export const app =
  apiKey && appId
    ? (getApps().find((item) => item.name === 'bom-expo-test') ??
      initializeApp(
        {
          apiKey,
          appId,
          projectId: 'bomakvaryum-test',
          authDomain: 'bomakvaryum-test.firebaseapp.com',
        },
        'bom-expo-test',
      ))
    : null;
export const auth = app ? getAuth(app) : null;

const fallback = () =>
  getApps().find((item) => item.name === 'bom-expo-disabled') ??
  initializeApp({ projectId: 'demo-bom-expo-disabled' }, 'bom-expo-disabled');

export const db = getFirestore(app ?? fallback());
export const isTestEnvironment = !!auth;
export function getTestAuth() {
  if (!auth) throw Error('Test bağlantısı ayarlanmadı.');
  return auth;
}
export default app;
