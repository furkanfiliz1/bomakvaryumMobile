import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StyleSheet, View } from 'react-native';
import Icon from '../components/Icon';
import { AppTabParamList } from './types';
import HomeScreen from '../screens/Home/HomeScreen';
import SalesScreen from '../screens/Sales/SalesScreen';
import ExpensesScreen from '../screens/Expenses/ExpensesScreen';
import TankStocksScreen from '../screens/TankStocks/TankStocksScreen';
import MoreStack from './MoreStack';
import { colors } from '../theme/colors';

const Tab = createBottomTabNavigator<AppTabParamList>();

// Tab ikon bileşeni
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

export default function AppStack() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerStyle: { backgroundColor: colors.common.white },
        headerTintColor: colors.dark[900],
        headerTitleStyle: { fontWeight: '600', fontSize: 16 },
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: colors.primary.main,
        tabBarInactiveTintColor: colors.neutral[500],
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'Ana Sayfa',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="home" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Sales"
        component={SalesScreen}
        options={{
          title: 'Satışlar',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="shopping-cart" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="Expenses"
        component={ExpensesScreen}
        options={{
          title: 'Giderler',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="credit-card" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="TankStocks"
        component={TankStocksScreen}
        options={{
          title: 'Stok',
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="package" focused={focused} />
          ),
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreStack}
        options={{
          title: 'Diğer',
          headerShown: false,
          tabBarIcon: ({ focused }) => (
            <TabIcon icon="menu" focused={focused} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.common.white,
    borderTopWidth: 1,
    borderTopColor: colors.grey[300],
    paddingTop: 6,
    paddingHorizontal: 8,
    height: 88,
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 36,
    height: 28,
    borderRadius: 8,
  },
  iconWrapperFocused: {
    backgroundColor: colors.primary[300],
  },
});
