import type { Href } from 'expo-router';
import type { IconName } from '../components/ui';

export const businessLinks = [
  { id: 'sales', name: 'Satışlar', icon: 'shopping-cart' },
  { id: 'collections', name: 'Tahsilatlar', icon: 'credit-card' },
  { id: 'purchases', name: 'Balık alışları', icon: 'shopping-bag' },
  { id: 'pairs', name: 'Damızlık çiftler', icon: 'heart' },
  { id: 'fry', name: 'Yavru takibi', icon: 'layers' },
  { id: 'tasks', name: 'İş takibi', icon: 'check-square' },
  { id: 'customers', name: 'Müşteriler', icon: 'users' },
  { id: 'suppliers', name: 'Tedarikçiler', icon: 'truck' },
  { id: 'fish', name: 'Balık türleri', icon: 'list' },
  { id: 'fish-categories', name: 'Balık kategorileri', icon: 'folder' },
  { id: 'expense-categories', name: 'Gider kategorileri', icon: 'tag' },
  { id: 'operators', name: 'İşletme kullanıcıları', icon: 'user' },
  { id: 'reports', name: 'Raporlar', icon: 'bar-chart-2' },
] as const satisfies readonly { id: string; name: string; icon: IconName }[];

export function businessRoute(
  screen: (typeof businessLinks)[number]['id'],
): Href {
  return { pathname: '/records', params: { screen } };
}
