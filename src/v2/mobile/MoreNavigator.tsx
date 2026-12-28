import React from 'react';
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { signOut } from 'firebase/auth';
import { getTestAuth } from '../../config/firebase';
import Icon from '../../components/Icon';
import { colors, shadows } from '../../theme';
import CustomersScreen from '../../screens/Customers/CustomersScreen';
import SuppliersScreen from '../../screens/Suppliers/SuppliersScreen';
import FishCategoriesScreen from '../../screens/FishCategories/FishCategoriesScreen';
import FishSpeciesScreen from '../../screens/FishSpecies/FishSpeciesScreen';
import { FinanceScreen, ProductionScreen } from './BusinessScreens';
import { PurchasesScreen, CashScreen } from './FinanceForms';
import { TanksScreen, type AddToCart } from './InventoryScreens';
import { LayoutScreen } from './LayoutScreen';
import {
  ExpenseCategoriesScreen,
  OperatorsScreen,
  TasksScreen,
} from './ManagementScreens';
import { ReportsScreen } from './ReportsScreen';
export type MoreRoutes = {
  Menu: undefined;
  Purchases: undefined;
  Suppliers: undefined;
  Cash: undefined;
  Tanks: { intent?: 'entry' | 'sell'; request?: number } | undefined;
  Reports: undefined;
  FishCategories: undefined;
  FishSpecies: undefined;
  Customers: undefined;
  Users: undefined;
  Collections: undefined;
  ExpenseCategories: undefined;
  Layout: undefined;
  Pairs: undefined;
  Fry: undefined;
  Tasks: undefined;
};
const Stack = createNativeStackNavigator<MoreRoutes>();
const items: {
  name: Exclude<keyof MoreRoutes, 'Menu'>;
  title: string;
  icon: string;
  description: string;
}[] = [
  {
    name: 'Purchases',
    title: 'Balık Alışları',
    icon: 'shopping-bag',
    description: 'Tedarikçiden yapılan alışlar',
  },
  {
    name: 'Suppliers',
    title: 'Tedarikçiler',
    icon: 'truck',
    description: 'Tedarikçi yönetimi',
  },
  {
    name: 'Customers',
    title: 'Müşteriler',
    icon: 'users',
    description: 'Müşteri yönetimi',
  },
  {
    name: 'Collections',
    title: 'Tahsilatlar',
    icon: 'banknote',
    description: 'Kalan alacaklar',
  },
  {
    name: 'Cash',
    title: 'Kasa',
    icon: 'dollar-sign',
    description: 'Kasa hareketleri',
  },
  {
    name: 'Reports',
    title: 'Raporlar',
    icon: 'bar-chart-2',
    description: 'İşletme analizleri',
  },
  {
    name: 'Tanks',
    title: 'Tanklar',
    icon: 'database',
    description: 'Tank yönetimi',
  },
  {
    name: 'Layout',
    title: 'Yerleşim',
    icon: 'map',
    description: '2D / 3D yerleşim',
  },
  {
    name: 'Tasks',
    title: 'İş Takibi',
    icon: 'list',
    description: 'Bekleyen kontroller',
  },
  {
    name: 'Pairs',
    title: 'Damızlık Çiftler',
    icon: 'users',
    description: 'Eşleşme ve yumurta',
  },
  {
    name: 'Fry',
    title: 'Yavru Takibi',
    icon: 'layers',
    description: 'Yavru partileri',
  },
  {
    name: 'FishCategories',
    title: 'Balık Kategorileri',
    icon: 'folder',
    description: 'Kategori yönetimi',
  },
  {
    name: 'FishSpecies',
    title: 'Balık Türleri',
    icon: 'list',
    description: 'Türler ve boy fiyatları',
  },
  {
    name: 'ExpenseCategories',
    title: 'Gider Kategorileri',
    icon: 'credit-card',
    description: 'Gider türleri',
  },
  {
    name: 'Users',
    title: 'Kullanıcılar',
    icon: 'user',
    description: 'İşletme kullanıcıları',
  },
];
function Menu({ navigation }: NativeStackScreenProps<MoreRoutes, 'Menu'>) {
  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.list}>
      <View style={styles.grid}>
        {items.map((item) => (
          <TouchableOpacity
            key={item.name}
            style={styles.tile}
            onPress={() => navigation.navigate(item.name as 'Purchases')}
            activeOpacity={0.7}
          >
            <View style={styles.icon}>
              <Icon name={item.icon} size={20} color={colors.primary.main} />
            </View>
            <Text style={styles.title}>{item.title}</Text>
            <Text style={styles.description}>{item.description}</Text>
          </TouchableOpacity>
        ))}
      </View>
      <TouchableOpacity
        style={styles.logout}
        onPress={() =>
          Alert.alert('Çıkış yap', 'Oturum kapatılsın mı?', [
            { text: 'Vazgeç' },
            {
              text: 'Çıkış',
              style: 'destructive',
              onPress: () =>
                signOut(getTestAuth()).catch((e) =>
                  Alert.alert('Hata', String(e)),
                ),
            },
          ])
        }
      >
        <Icon name="log-out" size={20} color={colors.error[700]} />
        <Text style={styles.logoutText}>Çıkış Yap</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}
const title = (name: keyof MoreRoutes) =>
  items.find((i) => i.name === name)?.title || 'Diğer';
export function MoreNavigator({ addToCart }: { addToCart: AddToCart }) {
  return (
    <Stack.Navigator
      initialRouteName="Menu"
      screenOptions={({ route }) => ({
        title: title(route.name),
        headerStyle: { backgroundColor: colors.common.white },
        headerTintColor: colors.dark[900],
        headerTitleStyle: { fontSize: 16, fontWeight: '600' },
      })}
    >
      <Stack.Screen name="Menu" component={Menu} />
      <Stack.Screen name="Purchases" component={PurchasesScreen} />
      <Stack.Screen name="Suppliers" component={SuppliersScreen} />
      <Stack.Screen name="Customers" component={CustomersScreen} />
      <Stack.Screen name="Cash" component={CashScreen} />
      <Stack.Screen name="Reports" component={ReportsScreen} />
      <Stack.Screen name="Collections">
        {() => <FinanceScreen initialMode="collections" standalone />}
      </Stack.Screen>
      <Stack.Screen name="Tanks">
        {({ route }) => (
          <TanksScreen
            key={route.params?.request || 0}
            addToCart={addToCart}
            intent={route.params?.intent}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="Layout">
        {() => <LayoutScreen addToCart={addToCart} />}
      </Stack.Screen>
      <Stack.Screen name="Pairs">
        {() => <ProductionScreen initialMode="pairs" standalone />}
      </Stack.Screen>
      <Stack.Screen name="Fry">
        {() => <ProductionScreen initialMode="fry" standalone />}
      </Stack.Screen>
      <Stack.Screen name="Tasks">
        {({ navigation }) => (
          <TasksScreen
            openPair={() => navigation.navigate('Pairs')}
            openFry={() => navigation.navigate('Fry')}
          />
        )}
      </Stack.Screen>
      <Stack.Screen name="FishCategories" component={FishCategoriesScreen} />
      <Stack.Screen name="FishSpecies" component={FishSpeciesScreen} />
      <Stack.Screen
        name="ExpenseCategories"
        component={ExpenseCategoriesScreen}
      />
      <Stack.Screen name="Users" component={OperatorsScreen} />
    </Stack.Navigator>
  );
}
const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  list: { padding: 10, gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '46%',
    flexGrow: 1,
    alignItems: 'center',
    backgroundColor: colors.common.white,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    justifyContent: 'center',
    ...shadows.card,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primary[200],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[900],
    textAlign: 'center',
  },
  description: {
    fontSize: 11,
    color: colors.neutral[500],
    marginTop: 3,
    textAlign: 'center',
  },
  logout: {
    marginTop: 24,
    marginBottom: 8,
    backgroundColor: colors.common.white,
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoutText: { fontSize: 15, fontWeight: '600', color: colors.error[700] },
});
