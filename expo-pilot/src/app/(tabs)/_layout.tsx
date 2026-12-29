import Feather from '@expo/vector-icons/Feather';
import { Tabs, useRouter } from 'expo-router';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Logo, color, type IconName } from '../../components/ui';

function Header({ title }: { title: string }) {
  const router = useRouter();
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={local.safe}>
      <View style={local.header}>
        <Logo />
        <Text accessibilityRole="header" numberOfLines={1} style={local.title}>
          {title}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Diğer menüsünü aç"
          onPress={() => router.navigate('/more')}
          style={local.profile}
        >
          <Feather name="user" size={17} color={color.teal} />
        </Pressable>
      </View>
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
        name="stock"
        options={{ title: 'Stok', tabBarIcon: tabIcon('box') }}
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
  profile: {
    minWidth: 42,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
