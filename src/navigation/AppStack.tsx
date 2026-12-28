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
  Dashboard,
  FinanceScreen,
  ProductionScreen,
  SalesScreen,
} from '../v2/mobile/BusinessScreens';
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
  Tanks: { filter?: 'all' | 'count' | 'grade' } | undefined;
  Production: undefined;
  Sales: undefined;
  More: { screen?: 'finance' | 'layout' } | undefined;
};
const Tab = createBottomTabNavigator<Tabs>();
function More({
  screen,
  addToCart,
}: {
  screen?: 'finance' | 'layout';
  addToCart: AddToCart;
}) {
  const [mode, setMode] = useState<
    'menu' | 'finance' | 'layout' | 'purchases' | 'cash'
  >(screen || 'menu');
  const [error, setError] = useState('');
  useEffect(() => {
    if (screen) setMode(screen);
  }, [screen]);
  if (mode === 'finance')
    return (
      <View style={ui.page}>
        <Btn label="Geri" alt onPress={() => setMode('menu')} />
        <FinanceScreen />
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
      <Tab.Screen name="Home" options={{ title: 'Özet' }}>
        {({ navigation }) => (
          <Dashboard
            go={(tab) => {
              if (tab === 'Finance')
                navigation.navigate('More', { screen: 'finance' });
              else if (tab === 'Count' || tab === 'Grade' || tab === 'Tanks')
                navigation.navigate('Tanks', {
                  filter:
                    tab === 'Count'
                      ? 'count'
                      : tab === 'Grade'
                        ? 'grade'
                        : 'all',
                });
              else if (tab === 'Production') navigation.navigate('Production');
              else navigation.navigate('Sales');
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen name="Tanks" options={{ title: 'Tanklar' }}>
        {({ route }) => (
          <TanksScreen
            key={route.params?.filter || 'all'}
            initialFilter={route.params?.filter}
            addToCart={addToCart}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Production"
        options={{ title: 'Üretim' }}
        component={ProductionScreen}
      />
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
          <More screen={route.params?.screen} addToCart={addToCart} />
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
