import { configureStore } from '@reduxjs/toolkit';
import { combineReducers } from 'redux';
import { persistReducer, persistStore } from 'redux-persist';
import AsyncStorage from '@react-native-async-storage/async-storage';

import authReducer from './slices/auth';
import * as authRedux from './slices/auth';

export { authRedux };

const persistConfig = {
  key: 'mobile-test-auth-v2',
  // Never restore a legacy token or persist Firebase session credentials.
  blacklist: ['token', 'accessToken', 'user', 'permissions'],
  version: 1,
  storage: AsyncStorage,
};

export const rootReducer = combineReducers({
  auth: persistReducer(persistConfig, authReducer),
});

export const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      immutableCheck: false,
      serializableCheck: false,
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
