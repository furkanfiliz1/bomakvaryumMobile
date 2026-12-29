import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { getApps, initializeApp } from 'firebase/app';
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  where,
} from 'firebase/firestore';
import type { Published } from '../../../src/v2/types/layout';
import type { Tank, TankStock } from '../../../src/v2/types/tank';
import type { BreedingPair, FryBatch } from '../../../src/v2/types/breeding';
import type { dashboardFinance } from '../../../src/v2/utils/mobileDashboard';
import { sampleData } from './fixture';
import { appendDemoPair, type DemoPairInput } from './demoPairs';
import { appendDemoSpawn, type DemoSpawnInput } from './demoSpawn';

export type PilotData = {
  published?: Published;
  tanks: Tank[];
  stocks: TankStock[];
  batches: FryBatch[];
  pairs: BreedingPair[];
  finance: Parameters<typeof dashboardFinance>[0];
};
type Session = { kind: 'demo' } | { kind: 'test'; user: User };
type PilotSession = {
  session: Session | null;
  authReady: boolean;
  testConfigured: boolean;
  data: PilotData | null;
  dataError: string | null;
  login: (email: string, password: string) => Promise<void>;
  preview: () => void;
  logout: () => Promise<void>;
  refresh: () => void;
  saveDemoSpawn: (input: DemoSpawnInput) => void;
  saveDemoPair: (input: DemoPairInput) => void;
};
const Context = createContext<PilotSession | null>(null);
const apiKey = process.env.EXPO_PUBLIC_BOM_TEST_API_KEY;
const appId = process.env.EXPO_PUBLIC_BOM_TEST_APP_ID;
const app =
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
const auth = app ? getAuth(app) : null;

async function fetchPilotData(): Promise<PilotData> {
  if (!app) throw Error('Test bağlantısı eksik.');
  const db = getFirestore(app);
  const read = async <T,>(name: string, inventoryId?: string): Promise<T[]> => {
    const ref = collection(db, name);
    const result = await getDocs(
      inventoryId ? query(ref, where('inventoryId', '==', inventoryId)) : ref,
    );
    return result.docs.map((row) => ({ ...row.data(), id: row.id }) as T);
  };
  const current = await getDoc(doc(db, 'aquariumLayouts', 'current'));
  const published = current.data() as Published | undefined;
  const inventory = published?.inventoryId;
  const [
    tanks,
    stocks,
    batches,
    pairs,
    sales,
    expenses,
    payments,
    purchases,
    cash,
  ] = await Promise.all([
    inventory ? read<Tank>('tanks', inventory) : Promise.resolve([]),
    inventory ? read<TankStock>('tankStocks', inventory) : Promise.resolve([]),
    read<FryBatch>('fryBatches'),
    read<BreedingPair>('breedingPairs'),
    read<PilotData['finance']['sales'][number]>('sales'),
    read<PilotData['finance']['expenses'][number]>('expenses'),
    read<PilotData['finance']['payments'][number]>('collections'),
    read<PilotData['finance']['purchases'][number]>('purchases'),
    read<PilotData['finance']['cash'][number]>('cash_transactions'),
  ]);
  const ids = new Set(published?.plan.tanks.map((tank) => tank.id));
  const currentTanks = tanks.filter((tank) => tank.id && ids.has(tank.id));
  const active = new Set(
    currentTanks
      .filter((tank) => tank.isActive !== false && !tank.archived)
      .map((tank) => tank.id),
  );
  return {
    published,
    tanks: currentTanks,
    stocks: stocks.filter((stock) => active.has(stock.tankId)),
    batches,
    pairs,
    finance: { sales, expenses, payments, purchases, cash },
  };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!auth);
  const [data, setData] = useState<PilotData | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  useEffect(
    () =>
      auth
        ? onAuthStateChanged(auth, (user) => {
            setSession(user ? { kind: 'test', user } : null);
            setAuthReady(true);
          })
        : undefined,
    [],
  );
  useEffect(() => {
    let mounted = true;
    setData(null);
    setDataError(null);
    if (session?.kind === 'demo') setData(sampleData());
    if (session?.kind === 'test')
      fetchPilotData().then(
        (next) => {
          if (mounted) setData(next);
        },
        () => {
          if (mounted)
            setDataError(
              'Test verileri okunamadı. Bağlantıyı ve hesap yetkisini kontrol et.',
            );
        },
      );
    return () => {
      mounted = false;
    };
  }, [session, revision]);
  return (
    <Context.Provider
      value={{
        session,
        authReady,
        testConfigured: !!auth,
        data,
        dataError,
        async login(email, password) {
          if (!auth) throw Error('Test bağlantısı ayarlanmadı.');
          const result = await signInWithEmailAndPassword(
            auth,
            email,
            password,
          );
          setSession({ kind: 'test', user: result.user });
        },
        preview: () => setSession({ kind: 'demo' }),
        async logout() {
          if (session?.kind === 'test' && auth) await firebaseSignOut(auth);
          setData(null);
          setSession(null);
        },
        saveDemoPair(input) {
          if (session?.kind !== 'demo' || !data)
            throw Error('Örnek oturum gerekli.');
          setData(appendDemoPair(data, input));
        },
        saveDemoSpawn(input) {
          if (session?.kind !== 'demo' || !data)
            throw Error('Örnek oturum gerekli.');
          setData(appendDemoSpawn(data, input));
        },
        refresh: () => setRevision((value) => value + 1),
      }}
    >
      {children}
    </Context.Provider>
  );
}

export function usePilot() {
  const context = useContext(Context);
  if (!context) throw Error('SessionProvider eksik.');
  return context;
}
