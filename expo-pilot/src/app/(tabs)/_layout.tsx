import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { Tabs, useRouter, type Href } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { color, type IconName } from '../../components/ui';
import { OptionList, Panel } from '../../components/choice';
import { usePilot } from '../../features/session';
import { businessLinks, businessRoute } from '../../features/menu';

function Header() {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const { session } = usePilot();
  const links: { id: string; name: string; route: Href }[] = [
    { id: '/', name: 'Genel bakış', route: '/' },
    { id: '/placement', name: 'Yerleşim', route: '/placement' },
    { id: '/tanks', name: 'Tanklar', route: '/tanks' },
    { id: '/stock', name: 'Stok', route: '/stock' },
    { id: '/cash', name: 'Kasa', route: '/cash' },
    { id: '/expenses', name: 'Giderler', route: '/expenses' },
    ...businessLinks.map((item) => ({
      ...item,
      route: businessRoute(item.id),
    })),
  ];
  const initials = session
    ? (session.user.displayName?.trim() || session.user.email || 'Test')
        .slice(0, 2)
        .toLocaleUpperCase('tr')
    : 'BA';
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={local.safe}>
      <View style={local.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Menüyü aç"
          onPress={() => router.navigate('/more')}
          style={local.profile}
        >
          <Feather name="menu" size={21} color={color.ink} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Menüde ara"
          onPress={() => setSearchOpen(true)}
          style={local.search}
        >
          <Feather name="search" size={16} color={color.muted} />
          <Text style={local.searchText}>Menüde ara</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Diğer menüsünü aç"
          onPress={() => router.navigate('/more')}
          style={local.profile}
        >
          <View style={local.avatar}>
            <Text style={local.avatarText}>{initials}</Text>
          </View>
        </Pressable>
      </View>
      {searchOpen && (
        <Panel title="Menüde ara" onClose={() => setSearchOpen(false)}>
          <OptionList
            searchable
            options={[...links]}
            onChange={(id) => {
              const target = links.find((item) => item.id === id);
              setSearchOpen(false);
              if (target) router.navigate(target.route);
            }}
          />
        </Panel>
      )}
    </SafeAreaView>
  );
}
const tabIcon =
  (name: IconName) =>
  ({ focused }: { focused: boolean }) => (
    <Feather name={name} size={21} color={focused ? color.teal : color.muted} />
  );
export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        header: () => <Header />,
        tabBarActiveTintColor: color.teal,
        tabBarInactiveTintColor: color.muted,
        tabBarStyle: {
          backgroundColor: color.white,
          borderTopColor: color.edge,
          ...(Platform.OS === 'web' ? { height: 62, paddingBottom: 7 } : {}),
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Genel bakış',
          tabBarLabel: 'Ana sayfa',
          tabBarIcon: tabIcon('home'),
        }}
      />
      <Tabs.Screen
        name="placement"
        options={{ title: 'Yerleşim', tabBarIcon: tabIcon('map') }}
      />
      <Tabs.Screen
        name="tanks"
        options={{ title: 'Tanklar', tabBarIcon: tabIcon('database') }}
      />
      <Tabs.Screen name="records" options={{ title: 'Kayıtlar', href: null }} />
      <Tabs.Screen name="stock" options={{ title: 'Stok', href: null }} />
      <Tabs.Screen name="cash" options={{ title: 'Kasa', href: null }} />
      <Tabs.Screen
        name="expenses"
        options={{ title: 'Giderler', href: null }}
      />
      <Tabs.Screen
        name="more/index"
        options={{ title: 'Diğer', tabBarIcon: tabIcon('grid') }}
      />
    </Tabs>
  );
}
const local = StyleSheet.create({
  safe: {
    backgroundColor: color.background,
  },
  header: {
    height: 52,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: color.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: color.edge,
    paddingHorizontal: 10,
    height: 44,
  },
  searchText: { color: color.muted, fontSize: 14 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: color.edge,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: color.ink, fontSize: 11, fontWeight: '700' },
  profile: {
    minWidth: 42,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
