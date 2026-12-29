import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { collection, onSnapshot, doc, query, where } from 'firebase/firestore';
import { db } from '../config/firebase';
import { watchInventory, type InventoryView } from '../services/tankService';
import type {
  BreedingPair,
  FryBatch,
  ProductionTaskState,
} from '../types/breeding';
import type { Supplier } from '../types/supplier';
import type { Fish, FishCategory } from '../types/fish';
import type { Customer } from '../types/customer';
import type { Sale } from '../types/sale';
import type { Expense } from '../types/expense';
import type { Purchase } from '../types/purchase';
import type { PurchasePayment } from '../types/purchasePayment';
import type { CashTransaction } from '../types/cash';
import type { Collection } from '../types/collection';
import { calendarDay } from '../utils/reportPeriod';
import type { GrowthMovement } from '../utils/growthForecast';
import { currentInventory } from './model';

function useRows<T>(name: string) {
  const [rows, setRows] = useState<T[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(
    () =>
      onSnapshot(
        collection(db, name),
        (snapshot) => {
          setRows(
            snapshot.docs.map(
              (d) =>
                (name === 'users'
                  ? { id: d.id, username: d.data().username || '' }
                  : { ...d.data(), id: d.id }) as T,
            ),
          );
          setError('');
          setReady(true);
        },
        () => {
          setError(name + ' okunamadı.');
          setReady(false);
        },
      ),
    [name],
  );
  return { rows, ready, error };
}
export const operationId = () => doc(collection(db, 'tankMovements')).id;
function useData() {
  const [view, setView] = useState<InventoryView>({ tanks: [], stocks: [] });
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  useEffect(
    () =>
      watchInventory(
        (value) => {
          setView(value);
          setReady(true);
          setError('');
        },
        () => {
          setError('Envanter okunamadı.');
          setReady(false);
        },
      ),
    [],
  );
  const pairs = useRows<BreedingPair>('breedingPairs');
  const batches = useRows<FryBatch>('fryBatches');
  const fish = useRows<Fish>('fishes');
  const fishCategories = useRows<
    FishCategory & { id: string; description?: string }
  >('fishCategories');
  const customers = useRows<Customer>('customers');
  const sales = useRows<Sale>('sales');
  const expenses = useRows<Expense>('expenses');
  const payments = useRows<Collection>('collections');
  const purchases = useRows<Purchase>('purchases');
  const purchasePayments = useRows<PurchasePayment>('purchase_payments');
  const suppliers = useRows<Supplier & { id: string }>('suppliers');
  const taskStates = useRows<ProductionTaskState>('productionTaskStates');
  const operators = useRows<{ id: string; username: string }>('users');
  const categories = useRows<{
    id: string;
    name: string;
    description?: string;
    isActive?: boolean;
  }>('expenseCategories');
  const cash = useRows<CashTransaction>('cash_transactions');
  const [movements, setMovements] = useState<GrowthMovement[] | null>(null);
  useEffect(
    () =>
      onSnapshot(
        query(
          collection(db, 'tankMovements'),
          where('type', 'in', ['grade', 'transfer']),
        ),
        (snapshot) => {
          setMovements(
            snapshot.docs.map((doc) => {
              const row = doc.data();
              let day = '';
              try {
                day = calendarDay(row.at);
              } catch {
                /* Invalid historical date */
              }
              return { ...row, day } as GrowthMovement;
            }),
          );
        },
        () => setMovements(null),
      ),
    [],
  );
  const current = useMemo(
    () => currentInventory(view, pairs.rows, batches.rows),
    [view, pairs.rows, batches.rows],
  );
  return {
    view,
    current,
    pairs,
    batches,
    fish,
    fishCategories,
    customers,
    sales,
    expenses,
    payments,
    movements,
    purchases,
    purchasePayments,
    suppliers,
    taskStates,
    operators,
    categories,
    cash,
    ready: ready && pairs.ready && batches.ready,
    error: error || pairs.error || batches.error,
  };
}
const Context = createContext<ReturnType<typeof useData> | null>(null);
export function DataProvider({ children }: { children: React.ReactNode }) {
  const data = useData();
  return <Context.Provider value={data}>{children}</Context.Provider>;
}
export function useDataV2() {
  const data = useContext(Context);
  if (!data) throw Error('Envanter sağlayıcısı bulunamadı.');
  return data;
}
