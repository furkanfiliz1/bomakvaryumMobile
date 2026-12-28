import React, { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { onAuthStateChanged } from 'firebase/auth';
import { useAppDispatch } from '../hooks';
import { authRedux } from '../store';
import { getTestAuth } from '../config/firebase';
import { colors } from '../theme/colors';
import AuthStack from './AuthStack';
import AppStack from './AppStack';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function RootNavigation() {
  const dispatch = useAppDispatch();
  const [authState, setAuthState] = useState<'loading' | 'signedIn' | 'signedOut'>(
    'loading',
  );

  useEffect(() => {
    const auth = getTestAuth();
    return onAuthStateChanged(auth, user => {
      if (user) {
        dispatch(
          authRedux.login({
            token: user.uid,
            user: {
              userName: user.displayName || user.email || 'Test kullanıcısı',
              email: user.email || undefined,
            },
          }),
        );
        setAuthState('signedIn');
      } else {
        dispatch(authRedux.logout());
        setAuthState('signedOut');
      }
    });
  }, [dispatch]);

  if (authState === 'loading') {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.primary.main} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {authState === 'signedIn' ? (
          <Stack.Screen name="App" component={AppStack} />
        ) : (
          <Stack.Screen name="Auth" component={AuthStack} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
