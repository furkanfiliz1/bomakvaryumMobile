import { Fragment, useCallback, useRef } from 'react';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { DataProvider } from '../../../../src/v2/mobile/data';
import {
  SalesList,
  CollectionsList,
  PurchasesList,
} from '../../features/TradeLists';
import { PairsList, FryList, TasksList } from '../../features/ProductionLists';
import { CatalogLists } from '../../features/CatalogLists';
import { StockOperations } from '../../features/StockOperations';
import { ReportsList } from '../../features/ReportsList';
import { Notice, Page } from '../../components/ui';
import { usePilot } from '../../features/session';

export default function Records() {
  const { screen, stock, tank, section } = useLocalSearchParams<{
    screen?: string;
    stock?: string;
    tank?: string;
    section?: string;
  }>();
  const { refresh, session } = usePilot();
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  useFocusEffect(useCallback(() => () => refreshRef.current(), []));
  if (!session) return null;
  const content = (() => {
    switch (screen) {
      case 'stock-operations':
        return (
          <StockOperations
            key={(stock || tank || '') + ':' + (section || '')}
            stockId={stock}
            tankId={tank}
            sectionId={section}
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
        return <PairsList />;
      case 'fry':
        return <FryList />;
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
