import Feather from '@expo/vector-icons/Feather';
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Button,
  Card,
  color,
  type IconName,
  Notice,
  Page,
  styles,
} from '../../../components/ui';
import { usePilot } from '../../../features/session';

const items: { name: string; icon: IconName; route?: Href }[] = [
  { name: 'Yerleşim', icon: 'map', route: '/placement' },
  { name: 'Tanklar', icon: 'database', route: '/tanks' },
  { name: 'Güncel stok', icon: 'box', route: '/stock' },
  { name: 'Satışlar', icon: 'shopping-cart' },
  { name: 'Balık alışları', icon: 'shopping-bag' },
  { name: 'Tahsilatlar', icon: 'credit-card' },
  { name: 'Kasa', icon: 'credit-card', route: '/cash' },
  { name: 'Giderler', icon: 'trending-down', route: '/expenses' },
  { name: 'Damızlık çiftler', icon: 'heart' },
  { name: 'Yavru takibi', icon: 'layers' },
  { name: 'Müşteriler', icon: 'users' },
  { name: 'Raporlar', icon: 'bar-chart-2' },
];

export default function More() {
  const router = useRouter();
  const { logout } = usePilot();
  const [error, setError] = useState(false);
  return (
    <Page>
      <Text accessibilityRole="header" style={styles.pageTitle}>
        Diğer
      </Text>
      <Notice>
        Test oturumu · Soluk kutular sonraki ekranları gösteriyor.
      </Notice>
      <View style={local.grid}>
        {items.map((item) => (
          <Pressable
            key={item.name}
            accessibilityRole="button"
            accessibilityLabel={item.name}
            disabled={!item.route}
            onPress={() => {
              if (item.route) router.navigate(item.route);
            }}
            style={[local.cell, !item.route && { opacity: 0.55 }]}
          >
            <Card style={local.tile}>
              <Feather name={item.icon} size={22} color={color.ink} />
              <Text style={styles.label}>{item.name}</Text>
            </Card>
          </Pressable>
        ))}
      </View>
      {error && <Notice warning>Oturum kapatılamadı. Tekrar dene.</Notice>}
      <Button
        outline
        icon="log-out"
        onPress={() => {
          logout().catch(() => setError(true));
        }}
      >
        Çıkış yap
      </Button>
    </Page>
  );
}
const local = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cell: { flexBasis: '47%', flexGrow: 1 },
  tile: { minHeight: 85, alignItems: 'center', justifyContent: 'center' },
});
