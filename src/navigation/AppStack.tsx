import React, { useEffect, useRef, useState } from 'react';
import { Text, View, StyleSheet } from 'react-native';
import type { NavigatorScreenParams } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { signOut } from 'firebase/auth';
import { getTestAuth } from '../config/firebase';
import Icon from '../components/Icon';
import { colors } from '../theme';
import { DataProvider, useDataV2, operationId } from '../v2/mobile/data';
import { FinanceScreen, SalesScreen } from '../v2/mobile/BusinessScreens';
import { ClassicHome } from '../v2/mobile/ClassicHome';
import { MoreNavigator, type MoreRoutes } from '../v2/mobile/MoreNavigator';
import { StocksScreen } from '../v2/mobile/StocksScreen';
import type { AddToCart } from '../v2/mobile/InventoryScreens';
import { Btn, Page, ui } from '../v2/mobile/ui';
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
  Sales: undefined;
  Expenses: undefined;
  TankStocks:
    | { filter?: 'all' | 'count' | 'grade' | 'sell'; request?: number }
    | undefined;
  More: NavigatorScreenParams<MoreRoutes> | undefined;
};
const Tab = createBottomTabNavigator<Tabs>();
function TabIcon({ icon, focused }: { icon: string; focused: boolean }) {
  return (
    <View style={[styles.iconWrapper, focused && styles.iconWrapperFocused]}>
      <Icon
        name={icon}
        size={20}
        color={focused ? colors.primary.main : colors.neutral[500]}
      />
    </View>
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
        headerTintColor: colors.dark[900],
        headerTitleStyle: { fontWeight: '600', fontSize: 16 },
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: colors.primary.main,
        tabBarInactiveTintColor: colors.neutral[500],
        tabBarLabelStyle: styles.tabLabel,
        tabBarIcon: ({ focused }) => (
          <TabIcon
            focused={focused}
            icon={
              {
                Home: 'home',
                Sales: 'shopping-cart',
                Expenses: 'credit-card',
                TankStocks: 'package',
                More: 'menu',
              }[route.name]
            }
          />
        ),
      })}
    >
      <Tab.Screen
        name="Home"
        options={{ title: 'Ana Sayfa', headerShown: false }}
      >
        {({ navigation }) => (
          <ClassicHome
            go={(target) => {
              const request = ++navRequest.current;
              if (target === 'Sales') navigation.navigate('Sales');
              else if (target === 'Expenses') navigation.navigate('Expenses');
              else if (
                target === 'Sell' ||
                target === 'Count' ||
                target === 'Grade'
              )
                navigation.navigate('TankStocks', {
                  filter:
                    target === 'Sell'
                      ? 'sell'
                      : target === 'Count'
                        ? 'count'
                        : 'grade',
                  request,
                });
              else if (target === 'Tanks' || target === 'StockEntry')
                navigation.navigate('More', {
                  screen: 'Tanks',
                  params: {
                    intent: target === 'StockEntry' ? 'entry' : undefined,
                    request,
                  },
                  initial: false,
                });
              else if (target === 'Production')
                navigation.navigate('More', {
                  screen: 'Pairs',
                  initial: false,
                });
              else if (target === 'Fry')
                navigation.navigate('More', { screen: 'Fry', initial: false });
              else if (
                target === 'Collections' ||
                target === 'Purchases' ||
                target === 'Cash' ||
                target === 'Layout' ||
                target === 'Reports' ||
                target === 'Tasks'
              )
                navigation.navigate('More', { screen: target, initial: false });
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Sales"
        options={{
          title: 'Satışlar',
          tabBarBadge: cart.lines.length || undefined,
        }}
      >
        {({ navigation }) => (
          <SalesScreen
            cart={cart}
            setCart={update}
            persistPending={persistPending}
            onSaved={onSaved}
            onAdd={() =>
              navigation.navigate('TankStocks', {
                filter: 'sell',
                request: ++navRequest.current,
              })
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Expenses" options={{ title: 'Giderler' }}>
        {() => <FinanceScreen initialMode="expenses" standalone />}
      </Tab.Screen>
      <Tab.Screen name="TankStocks" options={{ title: 'Stok' }}>
        {({ route, navigation }) => (
          <StocksScreen
            key={route.params?.request || 0}
            initialFilter={route.params?.filter}
            addToCart={addToCart}
            onCart={() => navigation.navigate('Sales')}
            onTankSelect={() =>
              navigation.navigate('More', {
                screen: 'Tanks',
                params: { intent: 'entry', request: ++navRequest.current },
                initial: false,
              })
            }
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="More" options={{ title: 'Diğer', headerShown: false }}>
        {() => <MoreNavigator addToCart={addToCart} />}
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

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.common.white,
    borderTopWidth: 1,
    borderTopColor: colors.grey[300],
    paddingTop: 6,
    paddingHorizontal: 8,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  tabLabel: { fontSize: 11, fontWeight: '500', marginTop: 2 },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 28,
    borderRadius: 8,
  },
  iconWrapperFocused: { backgroundColor: colors.primary[300] },
});
