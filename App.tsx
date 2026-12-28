import React from 'react';
import { StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { store, persistor } from './src/store';
import RootNavigation from './src/navigation';
import { NoticeProvider } from './src/components/Notice';
import { isTestEnvironment } from './src/config/firebase';
import { colors, spacing, typography } from './src/theme';

function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" />
        {isTestEnvironment ? (
          <Provider store={store}>
            <PersistGate loading={null} persistor={persistor}>
              <NoticeProvider>
                <SafeAreaView edges={['top']} style={styles.banner}>
                  <Text style={styles.bannerText}>TEST ORTAMI</Text>
                </SafeAreaView>
                <View style={styles.root}>
                  <RootNavigation />
                </View>
              </NoticeProvider>
            </PersistGate>
          </Provider>
        ) : (
          <SafeAreaView style={styles.blocked}>
            <Text style={styles.title}>Test sürümü gerekli</Text>
            <Text style={styles.message}>
              Bu sürümde canlı veri bağlantısı kapalı.
            </Text>
          </SafeAreaView>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  banner: {
    backgroundColor: colors.warning[200],
    paddingBottom: spacing.xs,
  },
  bannerText: {
    ...typography.caption,
    color: colors.warning[900],
    fontWeight: '600',
    textAlign: 'center',
  },
  blocked: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  title: {
    ...typography.h3,
    color: colors.neutral[900],
    textAlign: 'center',
  },
  message: {
    ...typography.body2,
    color: colors.neutral[700],
    textAlign: 'center',
  },
});

export default App;
