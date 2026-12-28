import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signOut } from 'firebase/auth';
import { getTestAuth } from '../config/firebase';
import Icon from '../components/Icon';
import { colors } from '../theme';
import { DataProvider, useDataV2, operationId } from '../v2/mobile/data';
import {
  FinanceScreen,
  ProductionScreen,
  SalesScreen,
} from '../v2/mobile/BusinessScreens';
import { Dashboard } from '../v2/mobile/DashboardScreen';
import { TanksScreen, type AddToCart } from '../v2/mobile/InventoryScreens';
import { PurchasesScreen, CashScreen } from '../v2/mobile/FinanceForms';
import { LayoutScreen } from '../v2/mobile/LayoutScreen';
import { Btn, Card, Page, ui } from '../v2/mobile/ui';
import {
  emptyCart,
  restoreCart,
  makeCartLine,
  lineProblem,
  type SaleCartDraft,
} from '../v2/utils/saleCart';
import { errorMessage } from '../v2/mobile/model';

type Tabs = {
  Home: undefined;
  Tanks:
    | {
        filter?: 'all' | 'count' | 'grade';
        intent?: 'sell' | 'entry';
        request?: number;
      }
    | undefined;
  Production: { mode?: 'pairs' | 'fry'; request?: number } | undefined;
  Sales: undefined;
  More: { screen?: MoreMode; request?: number } | undefined;
};
type MoreMode =
  | 'menu'
  | 'finance'
  | 'expenses'
  | 'layout'
  | 'purchases'
  | 'cash';
const Tab = createBottomTabNavigator<Tabs>();
function More({
  screen,
  addToCart,
  request,
}: {
  screen?: MoreMode;
  request?: number;
  addToCart: AddToCart;
}) {
  const [mode, setMode] = useState<MoreMode>(screen || 'menu');
  const [error, setError] = useState('');
  useEffect(() => {
    if (screen) setMode(screen);
  }, [screen, request]);
  if (mode === 'finance' || mode === 'expenses')
    return (
      <View style={ui.page}>
        <Btn label="Geri" alt onPress={() => setMode('menu')} />
        <FinanceScreen
          key={mode}
          initialMode={mode === 'expenses' ? 'expenses' : 'collections'}
        />
      </View>
    );
  if (mode === 'purchases')
    return (
      <View style={ui.page}>
        <Btn label="Geri" alt onPress={() => setMode('menu')} />
        <PurchasesScreen />
      </View>
    );
  if (mode === 'cash')
    return (
      <View style={ui.page}>
        <Btn label="Geri" alt onPress={() => setMode('menu')} />
        <CashScreen />
      </View>
    );
  if (mode === 'layout')
    return (
      <View style={ui.page}>
        <Btn label="Geri" alt onPress={() => setMode('menu')} />
        <LayoutScreen addToCart={addToCart} />
      </View>
    );
  return (
    <Page>
      <Btn label="2D / 3D yerleşim" onPress={() => setMode('layout')} />
      <Btn
        label="Tahsilat ve giderler"
        alt
        onPress={() => setMode('finance')}
      />
      <Btn label="Alışlar" alt onPress={() => setMode('purchases')} />
      <Btn label="Kasa" alt onPress={() => setMode('cash')} />
      <Card>
        <Text style={ui.label}>Test ortamı</Text>
        <Text style={ui.muted}>bomakvaryum-test</Text>
        <Btn
          label="Çıkış yap"
          alt
          onPress={async () => {
            try {
              await signOut(getTestAuth());
            } catch (e) {
              setError(errorMessage(e));
            }
          }}
        />
        {error !== '' && <Text style={ui.error}>{error}</Text>}
      </Card>
    </Page>
  );
}
function Shell() {
  const d = useDataV2();
  const navRequest = useRef(0);
  const [cart, setCart] = useState<SaleCartDraft>(emptyCart);
  const cartRef = useRef(cart);
  const [loaded, setLoaded] = useState(false);
  const [storageError, setStorageError] = useState('');
  const key = 'bom-mobile-v2-pending-' + getTestAuth().currentUser?.uid;
  const update = (draft: SaleCartDraft) => {
    cartRef.current = draft;
    setCart(draft);
  };
  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(key)
      .then((raw) => {
        if (alive) {
          update(restoreCart(raw));
          setLoaded(true);
        }
      })
      .catch(() => {
        if (alive)
          setStorageError(
            'Bekleyen satışlar okunamadı. Satış geçici olarak kilitli.',
          );
      });
    return () => {
      alive = false;
    };
  }, [key]);
  const persistPending = async (draft: SaleCartDraft) => {
    if (!loaded) throw Error('Sepet yüklenmedi.');
    await AsyncStorage.setItem(key, JSON.stringify(draft));
    update(draft);
  };
  const onSaved = async () => {
    await AsyncStorage.removeItem(key);
    update(emptyCart());
  };
  const addToCart: AddToCart = (stock, inputs) => {
    if (!loaded) throw Error('Sepet henüz hazır değil.');
    const old = cartRef.current;
    if (old.pending) throw Error('Önce bekleyen satışı tamamla.');
    const tank = d.current.tanks.find((t) => t.id === stock.tankId);
    if (!tank) throw Error('Tank bulunamadı.');
    const line = makeCartLine(stock, tank, inputs, operationId());
    const lines = [...old.lines, line];
    const problem = lineProblem(line, lines, d.current.stocks, d.current.tanks);
    if (problem) throw Error(problem);
    update({ ...old, lines });
  };
  if (storageError)
    return (
      <Page>
        <Text style={ui.error}>{storageError}</Text>
        <Btn
          label="Çıkış yap"
          alt
          onPress={() => {
            signOut(getTestAuth()).catch(() => {});
          }}
        />
      </Page>
    );
  if (!loaded)
    return (
      <Page>
        <Text style={ui.muted}>Sepet hazırlanıyor…</Text>
      </Page>
    );
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: colors.common.white },
        headerTintColor: colors.secondary.main,
        tabBarActiveTintColor: colors.secondary.main,
        tabBarInactiveTintColor: colors.neutral[700],
        tabBarIcon: ({ color, size }) => (
          <Icon
            name={
              {
                Home: 'home',
                Tanks: 'database',
                Production: 'layers',
                Sales: 'shopping-cart',
                More: 'menu',
              }[route.name]
            }
            color={color}
            size={size}
          />
        ),
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      })}
    >
      <Tab.Screen name="Home" options={{ title: 'Özet', headerShown: false }}>
        {({ navigation }) => (
          <Dashboard
            go={(tab) => {
              const request = ++navRequest.current;
              if (
                tab === 'Collections' ||
                tab === 'Expenses' ||
                tab === 'Purchases' ||
                tab === 'Cash' ||
                tab === 'Layout'
              ) {
                const screen: MoreMode =
                  tab === 'Collections'
                    ? 'finance'
                    : tab === 'Expenses'
                      ? 'expenses'
                      : tab === 'Purchases'
                        ? 'purchases'
                        : tab === 'Cash'
                          ? 'cash'
                          : 'layout';
                navigation.navigate('More', { screen, request });
              } else if (
                tab === 'Count' ||
                tab === 'Grade' ||
                tab === 'Tanks' ||
                tab === 'Sell' ||
                tab === 'StockEntry'
              ) {
                navigation.navigate('Tanks', {
                  intent:
                    tab === 'Sell'
                      ? 'sell'
                      : tab === 'StockEntry'
                        ? 'entry'
                        : undefined,
                  filter:
                    tab === 'Count'
                      ? 'count'
                      : tab === 'Grade'
                        ? 'grade'
                        : 'all',
                  request,
                });
              } else if (tab === 'Production' || tab === 'Fry') {
                navigation.navigate('Production', {
                  mode: tab === 'Fry' ? 'fry' : 'pairs',
                  request,
                });
              } else navigation.navigate('Sales');
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Tanks" options={{ title: 'Tanklar' }}>
        {({ route }) => (
          <TanksScreen
            key={route.params?.request || route.params?.filter || 'all'}
            initialFilter={route.params?.filter}
            intent={route.params?.intent}
            addToCart={addToCart}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Production" options={{ title: 'Üretim' }}>
        {({ route }) => (
          <ProductionScreen
            key={route.params?.request || 0}
            initialMode={route.params?.mode}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Sales"
        options={{
          title: 'Satış',
          tabBarBadge: cart.lines.length || undefined,
        }}
      >
        {() => (
          <SalesScreen
            cart={cart}
            setCart={update}
            persistPending={persistPending}
            onSaved={onSaved}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="More" options={{ title: 'Diğer' }}>
        {({ route }) => (
          <More
            key={route.params?.request || 0}
            screen={route.params?.screen}
            request={route.params?.request}
            addToCart={addToCart}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}
export default function AppStack() {
  return (
    <DataProvider>
      <Shell />
    </DataProvider>
  );
}
