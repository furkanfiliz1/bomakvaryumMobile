import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { getAuth } from 'firebase/auth';
import { isTestEnvironmentEnabled } from './environment';

// Public Firebase client configuration, shared with the web test environment.
// Release builds remain disabled until the deployment task configures them.
const testFirebaseConfig = {
  apiKey: 'AIzaSyCR7RK682eD-MJ79TnkbSyRcQODtfEW1HU',
  authDomain: 'bomakvaryum-test.firebaseapp.com',
  projectId: 'bomakvaryum-test',
  storageBucket: 'bomakvaryum-test.firebasestorage.app',
  messagingSenderId: '269724505931',
  appId: '1:269724505931:web:078181c0da2826c2897ace',
  measurementId: 'G-LSHSQVK3QG',
};

export const isTestEnvironment = isTestEnvironmentEnabled(
  __DEV__,
  testFirebaseConfig.projectId,
);

const appName = isTestEnvironment ? 'bom-mobile-test' : 'bom-mobile-disabled';
const config = isTestEnvironment
  ? testFirebaseConfig
  : { projectId: 'demo-bom-mobile-disabled', apiKey: 'disabled' };

const app =
  getApps().find(existing => existing.name === appName) ??
  initializeApp(config, appName);

export const db = getFirestore(app);

export function getTestAuth() {
  if (!isTestEnvironment) {
    throw new Error('Mobile test environment is disabled.');
  }
  return getAuth(app);
}

export default app;
