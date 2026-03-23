/**
 * Navigation type definitions for the entire app.
 * Mirrors the web project's router structure.
 */

// Auth (Unauthorized) stack — Login
export type AuthStackParamList = {
  Login: undefined;
};

// Bottom Tab Navigator — 5 ana sekme
export type AppTabParamList = {
  Home: undefined;       // Ana Sayfa
  Sales: undefined;      // Satışlar
  Expenses: undefined;   // Giderler
  TankStocks: undefined; // Stok Yönetimi
  More: undefined;       // Diğer
};

// "Diğer" sekmesi altındaki stack navigator
export type MoreStackParamList = {
  MoreHome: undefined;        // Diğer ana liste
  Purchases: undefined;       // Balık Alışlar
  Suppliers: undefined;       // Tedarikçiler
  Cash: undefined;            // Kasa
  Tanks: undefined;           // Tanklar
  Reports: undefined;         // Raporlar
  FishCategories: undefined;  // Balık Kategoriler
  FishSpecies: undefined;     // Balık Türleri
  Customers: undefined;       // Müşteriler
  Users: undefined;           // Kullanıcılar
};

// Root-level navigation: either Auth or App
export type RootStackParamList = {
  Auth: undefined;
  App: undefined;
};
