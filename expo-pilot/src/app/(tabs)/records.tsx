import { Fragment, useCallback, useRef } from 'react';
import {
  useFocusEffect,
  useIsFocused,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import { TankDetail } from '../../../../src/v2/mobile/InventoryScreens';
import { Groups, PlanEditor } from '../../../../src/v2/mobile/PlanEditor';
import { DataProvider, useDataV2 } from '../../../../src/v2/mobile/data';
import {
  SalesList,
  CollectionsList,
  PurchasesList,
} from '../../features/TradeLists';
import { PairsList, FryList, TasksList } from '../../features/ProductionLists';
import { CatalogLists } from '../../features/CatalogLists';
import { QuickTransfer } from '../../features/QuickTransfer';
import { StockOperations } from '../../features/StockOperations';
import { ReportsList } from '../../features/ReportsList';
import { Notice, Page } from '../../components/ui';
import { usePilot } from '../../features/session';

export default function Records() {
  const router = useRouter();
  const focused = useIsFocused();
  const { screen, stock, tank, section, operation, source, pair, batch } =
    useLocalSearchParams<{
      screen?: string;
      stock?: string;
      tank?: string;
      section?: string;
      operation?: string;
      source?: string;
      pair?: string;
      batch?: string;
    }>();
  const { refresh, session } = usePilot();
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useFocusEffect(useCallback(() => () => refreshRef.current(), []));
  if (
    !session ||
    (!focused && (source === 'placement' || screen === 'stock-operations'))
  )
    return null;
  const content = (() => {
    switch (screen) {
      case 'plan-editor':
      case 'tank-groups':
        return focused ? (
          <PlacementEditorShortcut grouping={screen === 'tank-groups'} />
        ) : null;
      case 'stock-operations':
        return (
          <StockOperations
            key={[stock || tank, section, operation, source].join(':')}
            stockId={stock}
            tankId={tank}
            sectionId={section}
            initialAction={
              operation === 'count' ||
              operation === 'move' ||
              operation === 'pair'
                ? operation
                : undefined
            }
            fromPlacement={source === 'placement'}
          />
        );
      case 'sales':
        return (
          <SalesList
            key={session.user.uid + ':' + (stock || '')}
            initialStock={stock}
          />
        );
      case 'collections':
        return <CollectionsList />;
      case 'purchases':
        return <PurchasesList />;
      case 'pairs':
        return (
          <PairsList
            key={pair || 'all'}
            spawnId={pair}
            onShortcutClose={
              source === 'placement'
                ? () =>
                    router.navigate({
                      pathname: '/placement',
                      params: { tank, section },
                    })
                : undefined
            }
          />
        );
      case 'fry':
        return (
          <FryList
            key={batch || 'all'}
            batchId={batch}
            initial={
              operation === 'transfer' || operation === 'check'
                ? operation
                : undefined
            }
            onShortcutClose={
              source === 'placement'
                ? () =>
                    router.navigate({
                      pathname: '/placement',
                      params: { tank, section },
                    })
                : undefined
            }
          />
        );
      case 'tank-detail':
        return <TankDetailShortcut tank={tank} section={section} />;
      case 'tasks':
        return <TasksList />;
      case 'customers':
      case 'suppliers':
      case 'fish':
      case 'fish-categories':
      case 'expense-categories':
      case 'operators':
        return <CatalogLists kind={screen} />;
      case 'reports':
        return <ReportsList />;
      default:
        return (
          <Page>
            <Notice>Menüden bir liste seçin.</Notice>
          </Page>
        );
    }
  })();
  return (
    <DataProvider key={session.user.uid}>
      <Fragment key={screen}>{content}</Fragment>
    </DataProvider>
  );
}

function TankDetailShortcut({
  tank,
  section,
}: {
  tank?: string;
  section?: string;
}) {
  const { data, refresh } = usePilot();
  const d = useDataV2(),
    router = useRouter();
  const row = d.current.rows.find(r => r.tankId === tank && r.slot === section);
  const close = () =>
    router.navigate({ pathname: '/placement', params: { tank, section } });
  if (!d.ready || !row)
    return (
      <Page>
        <Notice>{d.error || 'Akvaryum yükleniyor…'}</Notice>
      </Page>
    );
  return (
    <TankDetail
      row={row}
      onClose={close}
      addToCart={() => {
        throw Error('Satış sepetini açın.');
      }}
      renderTransfer={
        data
          ? (source, onSaved, onBusy) => (
              <QuickTransfer
                source={source}
                data={data}
                embedded
                onBusy={onBusy}
                onSaved={() => {
                  onSaved();
                  refresh();
                }}
              />
            )
          : undefined
      }
      onSellStock={stock =>
        router.navigate({
          pathname: '/records',
          params: { screen: 'sales', stock: stock.id },
        })
      }
    />
  );
}

function PlacementEditorShortcut({ grouping }: { grouping: boolean }) {
  const { ready, error } = useDataV2();
  const { refresh } = usePilot();
  const router = useRouter();
  const close = () => {
    refresh();
    router.navigate('/placement');
  };
  if (!ready)
    return (
      <Page>
        <Notice>{error || 'Yerleşim yükleniyor…'}</Notice>
      </Page>
    );
  return grouping ? <Groups onClose={close} /> : <PlanEditor onClose={close} />;
}
