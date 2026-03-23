import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { MoreStackParamList } from './types';
import PlaceholderScreen from '../screens/PlaceholderScreen';
import FishCategoriesScreen from '../screens/FishCategories/FishCategoriesScreen';
import FishSpeciesScreen from '../screens/FishSpecies/FishSpeciesScreen';
import CustomersScreen from '../screens/Customers/CustomersScreen';
import SuppliersScreen from '../screens/Suppliers/SuppliersScreen';
import UsersScreen from '../screens/Users/UsersScreen';
import PurchasesScreen from '../screens/Purchases/PurchasesScreen';
import TanksScreen from '../screens/Tanks/TanksScreen';
import CashScreen from '../screens/Cash/CashScreen';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  SafeAreaView,
} from 'react-native';
import Icon from '../components/Icon';
import { colors } from '../theme/colors';
import { useAppDispatch } from '../hooks';
import { authRedux } from '../store';
import { useNotice } from '../components/Notice';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

const Stack = createNativeStackNavigator<MoreStackParamList>();

const moreItems: Array<{
  name: keyof Omit<MoreStackParamList, 'MoreHome'>;
  title: string;
  icon: string;
  description: string;
}> = [
  {
    name: 'Purchases',
    title: 'Balık Alışlar',
    icon: 'shopping-bag',
    description: 'Tedarikçiden yapılan alışlar',
  },
  {
    name: 'Suppliers',
    title: 'Tedarikçiler',
    icon: 'truck',
    description: 'Tedarikçi listesi ve yönetimi',
  },
  {
    name: 'Cash',
    title: 'Kasa',
    icon: 'dollar-sign',
    description: 'Kasa hareketleri',
  },
  {
    name: 'Tanks',
    title: 'Tanklar',
    icon: 'database',
    description: 'Tank yönetimi',
  },
  {
    name: 'Reports',
    title: 'Raporlar',
    icon: 'bar-chart-2',
    description: 'Finansal raporlar',
  },
  {
    name: 'FishCategories',
    title: 'Balık Kategoriler',
    icon: 'folder',
    description: 'Kategori yönetimi',
  },
  {
    name: 'FishSpecies',
    title: 'Balık Türleri',
    icon: 'list',
    description: 'Balık türleri listesi',
  },
  {
    name: 'Customers',
    title: 'Müşteriler',
    icon: 'users',
    description: 'Müşteri listesi ve bilgileri',
  },
  {
    name: 'Users',
    title: 'Kullanıcılar',
    icon: 'user',
    description: 'Kullanıcı yönetimi',
  },
];

function ListFooter() {
  const dispatch = useAppDispatch();
  const notice = useNotice();

  const handleLogout = () => {
    notice({
      type: 'confirm',
      variant: 'warning',
      catchOnCancel: true,
      title: 'Çıkış Yap',
      message: 'Oturumunuzu kapatmak istediğinize emin misiniz?',
      buttonTitle: 'Çıkış Yap',
      cancelTitle: 'İptal',
      icon: 'log-out',
    })
      .then(() => dispatch(authRedux.logout()))
      .catch(() => {});
  };

  return (
    <TouchableOpacity
      style={styles.logoutButton}
      onPress={handleLogout}
      activeOpacity={0.7}
    >
      <View style={styles.logoutInner}>
        <View style={[styles.iconContainer, styles.logoutIconContainer]}>
          <Icon name="log-out" size={20} color={colors.error[700]} />
        </View>
        <Text style={styles.logoutText}>Çıkış Yap</Text>
      </View>
    </TouchableOpacity>
  );
}

function MoreHomeScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<MoreStackParamList>>();

  return (
    <SafeAreaView style={styles.container}>
      <FlatList
        data={moreItems}
        keyExtractor={item => item.name}
        contentContainerStyle={styles.list}
        numColumns={2}
        columnWrapperStyle={styles.row}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.menuItem}
            onPress={() => navigation.navigate(item.name)}
            activeOpacity={0.7}
          >
            <View style={styles.iconContainer}>
              <Icon name={item.icon} size={20} color={colors.primary.main} />
            </View>
            <Text style={styles.menuTitle}>{item.title}</Text>
            <Text style={styles.menuDescription}>{item.description}</Text>
          </TouchableOpacity>
        )}
        ListFooterComponent={ListFooter}
      />
    </SafeAreaView>
  );
}

const SuppliersPlaceholder = SuppliersScreen;
const CashScreenComponent = CashScreen;
const ReportsScreen = () => (
  <PlaceholderScreen title="Raporlar" icon="bar-chart-2" />
);
const FishCategoriesPlaceholder = FishCategoriesScreen;
const FishSpeciesPlaceholder = FishSpeciesScreen;
const CustomersPlaceholder = CustomersScreen;
const UsersPlaceholder = UsersScreen;

export default function MoreStack() {
  return (
    <Stack.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.common.white },
        headerTintColor: colors.dark[900],
        headerTitleStyle: { fontWeight: '600', fontSize: 16 },
      }}
    >
      <Stack.Screen
        name="MoreHome"
        component={MoreHomeScreen}
        options={{ title: 'Diğer' }}
      />
      <Stack.Screen
        name="Purchases"
        component={PurchasesScreen}
        options={{ title: 'Balık Alışlar' }}
      />
      <Stack.Screen
        name="Suppliers"
        component={SuppliersPlaceholder}
        options={{ title: 'Tedarikçiler' }}
      />
      <Stack.Screen
        name="Cash"
        component={CashScreenComponent}
        options={{ title: 'Kasa' }}
      />
      <Stack.Screen
        name="Tanks"
        component={TanksScreen}
        options={{ title: 'Tanklar' }}
      />
      <Stack.Screen
        name="Reports"
        component={ReportsScreen}
        options={{ title: 'Raporlar' }}
      />
      <Stack.Screen
        name="FishCategories"
        component={FishCategoriesPlaceholder}
        options={{ title: 'Balık Kategoriler' }}
      />
      <Stack.Screen
        name="FishSpecies"
        component={FishSpeciesPlaceholder}
        options={{ title: 'Balık Türleri' }}
      />
      <Stack.Screen
        name="Customers"
        component={CustomersPlaceholder}
        options={{ title: 'Müşteriler' }}
      />
      <Stack.Screen
        name="Users"
        component={UsersPlaceholder}
        options={{ title: 'Kullanıcılar' }}
      />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.grey[100],
  },
  list: {
    padding: 10,
    gap: 8,
  },
  row: {
    gap: 8,
    marginBottom: 0,
  },
  menuItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: colors.common.white,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.primary[200],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  menuTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[900],
    textAlign: 'center',
  },
  menuDescription: {
    fontSize: 11,
    color: colors.neutral[500],
    marginTop: 3,
    textAlign: 'center',
  },
  chevron: {
    fontSize: 22,
    color: colors.neutral[400],
    marginLeft: 8,
  },
  separator: {
    height: 8,
  },
  logoutButton: {
    marginTop: 24,
    marginBottom: 8,
    backgroundColor: colors.common.white,
    borderRadius: 12,
    overflow: 'hidden',
  },
  logoutInner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
  },
  logoutIconContainer: {
    backgroundColor: '#fee2e2',
  },
  logoutText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.error[700],
    marginLeft: 12,
  },
});
