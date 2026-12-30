import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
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
import type { Fish } from '../../../src/v2/types/fish';
import type { Tank, TankStock } from '../../../src/v2/types/tank';
import type { BreedingPair, FryBatch } from '../../../src/v2/types/breeding';
import type { dashboardFinance } from '../../../src/v2/utils/mobileDashboard';
import type { SpawnInput } from './spawnOptions';
import { startTestSpawn } from './testSpawn';
import { app, auth } from './firebase';
import { createExpenseStore } from '../../../src/v2/services/expenseStore';
import type { ExpenseFormData } from '../../../src/v2/types/expense';
import type { Option } from '../components/choice';

export type ExpenseOptions = {
  categories: Option[];
  operators: Option[];
  customers: Option[];
};
type ExpenseInput = ExpenseFormData & { userName: string };

export type PilotData = {
  published?: Published;
  tanks: Tank[];
  stocks: TankStock[];
  batches: FryBatch[];
  pairs: BreedingPair[];
  finance: Parameters<typeof dashboardFinance>[0];
  fishes?: (Fish & { id: string })[];
};
type Session = { user: User };
type PilotSession = {
  session: Session | null;
  authReady: boolean;
  testConfigured: boolean;
  data: PilotData | null;
  dataError: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => void;
  expenseOptions: () => Promise<ExpenseOptions>;
  newExpenseId: () => string;
  saveExpense: (id: string, input: ExpenseInput) => Promise<void>;
  updateExpense: (id: string, input: ExpenseInput) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  newSpawnId: () => string;
  saveSpawn: (id: string, input: SpawnInput) => Promise<void>;
};
const Context = createContext<PilotSession | null>(null);
function signedInTestDb() {
  if (!app || app.options.projectId !== 'bomakvaryum-test' || !auth?.currentUser)
    throw Error('Test hesabıyla tekrar giriş yap.');
  return getFirestore(app);
}

function createExpenseActions() {
  return {
    async expenseOptions(): Promise<ExpenseOptions> {
      const db = signedInTestDb();
      const [categories, operators, customers] = await Promise.all([
        getDocs(collection(db, 'expenseCategories')),
        getDocs(collection(db, 'users')),
        getDocs(collection(db, 'customers')),
      ]);
      const toOptions = (rows: { id: string; name: string }[]) =>
        rows
          .filter((row) => row.name?.trim())
          .sort((a, b) => a.name.localeCompare(b.name, 'tr'));
      return {
        categories: toOptions(
          categories.docs
            .filter((row) => row.data().isActive !== false)
            .map((row) => ({ id: row.data().name, name: row.data().name })),
        ),
        operators: toOptions(
          operators.docs.map((row) => ({
            id: row.id,
            name: row.data().username,
          })),
        ),
        customers: toOptions(
          customers.docs.map((row) => ({ id: row.id, name: row.data().name })),
        ),
      };
    },
    newExpenseId() {
      return doc(collection(signedInTestDb(), 'expenses')).id;
    },
  };
}

const expenseActions = createExpenseActions();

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
    fishes,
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
    read<Fish & { id: string }>('fishes'),
  ]);
  const ids = new Set(published?.plan.tanks.map((tank) => tank.id));
  const currentTanks = tanks
    .filter((tank) => tank.id && ids.has(tank.id))
    .map((tank) => ({
      ...tank,
      name: tank.name || tank.code || tank.id!,
      code: tank.code || tank.name || tank.id!,
      isActive: tank.isActive !== false && !tank.archived,
    }));
  const active = new Set(
    currentTanks
      .filter((tank) => tank.isActive !== false && !tank.archived)
      .map((tank) => tank.id),
  );
  const fishNames = new Map(fishes.map((fish) => [fish.id, fish.name]));
  return {
    published,
    tanks: currentTanks,
    stocks: stocks
      .filter((stock) => active.has(stock.tankId))
      .map((stock) => ({
        ...stock,
        quantity: Number(stock.quantity || 0),
        fishTypeName: stock.fishTypeName || fishNames.get(stock.fishTypeId),
      })),
    batches,
    pairs,
    finance: { sales, expenses, payments, purchases, cash },
    fishes,
  };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!auth);
  const [data, setData] = useState<PilotData | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const dataOwner = useRef<string | undefined>(undefined);
  useEffect(
    () =>
      auth
        ? onAuthStateChanged(auth, (user) => {
            setSession(user ? { user } : null);
            setAuthReady(true);
          })
        : undefined,
    [],
  );
  useEffect(() => {
    let mounted = true;
    const nextOwner = session?.user.uid;
    if (nextOwner !== dataOwner.current) {
      dataOwner.current = nextOwner;
      setData(null);
    }
    setDataError(null);
    if (session)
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
          const result = await signInWithEmailAndPassword(auth, email, password);
          setSession({ user: result.user });
        },
        async logout() {
          if (auth) await firebaseSignOut(auth);
          setData(null);
          setSession(null);
        },
        newSpawnId() {
          if (!app) throw Error('Test bağlantısı eksik.');
          return doc(collection(getFirestore(app), 'fryBatches')).id;
        },
        async saveSpawn(id, input) {
          if (!session || !data) throw Error('Oturum gerekli.');
          if (!app || !auth?.currentUser)
            throw Error('Test hesabıyla tekrar giriş yap.');
          await startTestSpawn(getFirestore(app), id, input);
          setRevision((value) => value + 1);
        },
        ...expenseActions,
        async saveExpense(id, input) {
          await createExpenseStore(signedInTestDb()).addExpense(
            input,
            undefined,
            id,
          );
          setRevision((value) => value + 1);
        },
        async updateExpense(id, input) {
          await createExpenseStore(signedInTestDb()).updateExpense(id, input);
          setRevision((value) => value + 1);
        },
        async deleteExpense(id) {
          await createExpenseStore(signedInTestDb()).deleteExpense(id);
          setRevision((value) => value + 1);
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
