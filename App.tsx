/**
 * Bom Akvaryum Mobile App
 * Web projesindeki (bomakvaryumotomasyon) App.tsx yapısının React Native karşılığı.
 *
 * Provider (Redux) + PersistGate + NavigationContainer + SafeAreaProvider
 *
 * @format
 */

import React from 'react';
import { StatusBar, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { store, persistor } from './src/store';
import RootNavigation from './src/navigation';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { NoticeProvider } from './src/components/Notice';

const rootStyle = { flex: 1 } as const;

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <GestureHandlerRootView style={rootStyle}>
      <Provider store={store}>
        <PersistGate loading={null} persistor={persistor}>
          <SafeAreaProvider>
            <StatusBar
              barStyle={isDarkMode ? 'light-content' : 'dark-content'}
            />
            <NoticeProvider>
              <RootNavigation />
            </NoticeProvider>
          </SafeAreaProvider>
        </PersistGate>
      </Provider>
    </GestureHandlerRootView>
  );
}

export default App;
