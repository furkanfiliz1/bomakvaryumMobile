import { useState } from 'react';
import Feather from '@expo/vector-icons/Feather';
import { Tabs, useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo, color, type IconName } from '../../components/ui';
import { OptionList, Panel } from '../../components/choice';
import { usePilot } from '../../features/session';

function Header({ title }: { title: string }) {
  const router = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const { session } = usePilot();
  const links = [
    { id: '/', name: 'Genel bakış' },
    { id: '/placement', name: 'Yerleşim' },
    { id: '/tanks', name: 'Tanklar' },
    { id: '/stock', name: 'Stok' },
    { id: '/cash', name: 'Kasa' },
    { id: '/expenses', name: 'Giderler' },
    { id: '/more', name: 'Diğer' },
  ] as const;
  const initials = session
    ? (session.user.displayName?.trim() || session.user.email || 'Test')
        .slice(0, 2)
        .toLocaleUpperCase('tr')
    : 'BA';
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={local.safe}>
      <View style={local.header}>
        {title === 'Genel bakış' ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Menüyü aç"
              onPress={() => router.navigate('/more')}
              style={local.profile}
            >
              <Feather name="menu" size={20} color={color.muted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => setSearchOpen(true)}
              style={local.search}
            >
              <Feather name="search" size={16} color={color.muted} />
              <Text style={local.searchText}>Menüde ara</Text>
            </Pressable>
          </>
        ) : (
          <>
            <Logo />
            <Text
              accessibilityRole="header"
              numberOfLines={1}
              style={local.title}
            >
              {title}
            </Text>
          </>
        )}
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
              if (target) router.navigate(target.id);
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
        header: ({ options }) => (
          <Header title={options.title || 'Bom Akvaryum'} />
        ),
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
      <Tabs.Screen name="stock" options={{ title: 'Stok', href: null }} />
      <Tabs.Screen name="cash" options={{ title: 'Kasa', href: null }} />
      <Tabs.Screen name="expenses" options={{ title: 'Giderler', href: null }} />
      <Tabs.Screen
        name="more/index"
        options={{ title: 'Diğer', tabBarIcon: tabIcon('grid') }}
      />
    </Tabs>
  );
}
const local = StyleSheet.create({
  safe: {
    backgroundColor: color.white,
    borderBottomColor: color.edge,
    borderBottomWidth: 1,
  },
  header: {
    height: 48,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: { color: color.ink, fontSize: 17, fontWeight: '700', flex: 1 },
  search: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fcfdfe',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: color.edge,
    paddingHorizontal: 10,
    height: 38,
  },
  searchText: { color: color.muted, fontSize: 14 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#6995e9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: color.white, fontSize: 11, fontWeight: '700' },
  profile: {
    minWidth: 42,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
