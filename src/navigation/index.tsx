import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppSelector } from '../hooks';
import AuthStack from './AuthStack';
import AppStack from './AppStack';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

/**
 * Root navigation — mirrors web project's router logic:
 * - If token exists → AuthorizedLayout (AppStack with drawer)
 * - If no token → UnauthorizedLayout (AuthStack with login)
 */
export default function RootNavigation() {
  const { token } = useAppSelector(state => state.auth);
  const isAuthenticated = !!token;

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {isAuthenticated ? (
          <Stack.Screen name="App" component={AppStack} />
        ) : (
          <Stack.Screen name="Auth" component={AuthStack} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
