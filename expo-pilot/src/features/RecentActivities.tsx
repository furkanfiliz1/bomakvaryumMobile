import Feather from '@expo/vector-icons/Feather';
import { useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { ActivityRow, type ActivityRowProps } from '../components/ActivityRow';
import { Panel } from '../components/choice';
import { Card, color, styles } from '../components/ui';

type Entry = ActivityRowProps & { id: string };

export function RecentActivities({ entries }: { entries: Entry[] }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <Card style={local.card}>
      <View style={local.header}>
        <Text accessibilityRole="header" style={styles.label}>
          Son işlemler
        </Text>
        {entries.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tümünü gör"
            onPress={() => setExpanded(true)}
            style={local.action}
          >
            <Text style={local.actionText}>Tümünü gör</Text>
            <Feather name="chevron-right" size={15} color={color.teal} />
          </Pressable>
        )}
      </View>
      {entries.slice(0, 3).map((entry, index) => (
        <View key={entry.id}>
          {index > 0 && <View style={local.separator} />}
          <ActivityRow {...entry} />
        </View>
      ))}
      {entries.length === 0 && (
        <Text style={styles.muted}>Bu dönemde işlem yok.</Text>
      )}
      {expanded && (
        <Panel title="Son işlemler" onClose={() => setExpanded(false)}>
          <FlatList
            data={entries}
            keyExtractor={(entry) => entry.id}
            renderItem={({ item }) => <ActivityRow {...item} />}
            ItemSeparatorComponent={() => <View style={local.separator} />}
            style={{ maxHeight: 440, flexGrow: 0 }}
          />
        </Panel>
      )}
    </Card>
  );
}

const local = StyleSheet.create({
  card: { paddingHorizontal: 12, paddingTop: 3, paddingBottom: 6, gap: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  action: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 1 },
  actionText: { color: color.teal, fontSize: 13, fontWeight: '600' },
  separator: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: color.edge,
    marginLeft: 41,
  },
});
