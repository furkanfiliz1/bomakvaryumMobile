import Feather from '@expo/vector-icons/Feather';
import { useState, type ReactNode } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { OptionList, Panel, type Option } from './choice';
import {
  Button,
  color,
  Notice,
  styles,
  valueColors,
  type IconName,
} from './ui';

export function ListHeading({
  title,
  subtitle,
  analysis,
  onAnalysis,
  onAdd,
  addLabel = 'Gider ekle',
}: {
  title: string;
  subtitle: string;
  analysis: boolean;
  onAnalysis?: () => void;
  onAdd?: () => void;
  addLabel?: string;
}) {
  return (
    <View style={local.line}>
      <View style={local.grow}>
        <Text accessibilityRole="header" style={styles.pageTitle}>
          {title}
        </Text>
        <Text style={styles.muted}>{subtitle}</Text>
      </View>
      {onAnalysis && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={analysis ? 'Listeye dön' : 'Analizi aç'}
          onPress={onAnalysis}
          style={[local.control, local.icon, local.circle]}
        >
          <Feather
            name={analysis ? 'list' : 'pie-chart'}
            size={20}
            color={analysis ? color.ink : color.teal}
          />
        </Pressable>
      )}
      {onAdd && (
        <Button icon="plus" label={addLabel} onPress={onAdd}>
          Ekle
        </Button>
      )}
    </View>
  );
}

export function ListToolbar({
  searchLabel,
  search,
  onSearch,
  selectionLabel,
  options,
  value,
  onSelect,
  onFilters,
  filterCount = 0,
}: {
  searchLabel: string;
  search: string;
  onSearch: (value: string) => void;
  selectionLabel: string;
  options: Option[];
  value: string;
  onSelect: (value: string) => void;
  onFilters?: () => void;
  filterCount?: number;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find(option => option.id === value)?.name || 'Tümü';
  return (
    <View style={local.line}>
      <View style={[local.control, local.grow]}>
        <Feather name="search" size={16} color={color.muted} />
        <TextInput
          accessibilityLabel={searchLabel}
          placeholder={searchLabel}
          placeholderTextColor={color.muted}
          autoCorrect={false}
          value={search}
          onChangeText={onSearch}
          style={local.input}
        />
      </View>
      {options.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={selectionLabel + ' · ' + selected}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen(true)}
          style={[local.control, local.select]}
        >
          <Text style={[styles.label, local.selectLabel]} numberOfLines={1}>
            {selected}
          </Text>
          <Feather name="chevron-down" size={15} color={color.muted} />
        </Pressable>
      )}
      {onFilters && <FilterIcon count={filterCount} onPress={onFilters} />}
      {open && (
        <Panel title={selectionLabel} onClose={() => setOpen(false)}>
          <OptionList
            options={options}
            value={value}
            onChange={next => {
              onSelect(next);
              setOpen(false);
            }}
          />
        </Panel>
      )}
    </View>
  );
}

export function FilterIcon({
  count = 0,
  onPress,
}: {
  count?: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        count ? 'Detaylı filtre · ' + count + ' aktif' : 'Detaylı filtre'
      }
      onPress={onPress}
      style={[local.control, local.icon, count > 0 && local.active]}
    >
      <Feather name="sliders" size={17} color={color.ink} />
      {count > 0 && <View style={local.dot} />}
    </Pressable>
  );
}

export type RowAction = {
  icon: IconName;
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

export function CompactRow({
  title,
  subtitle,
  value,
  detail,
  marker,
  tone = 'neutral',
  onPress,
  actions = [],
  maxShortcuts = 2,
}: {
  title: string;
  subtitle?: string;
  value: string;
  detail?: string;
  marker?: 'positive' | 'warning';
  tone?: keyof typeof valueColors;
  onPress?: () => void;
  actions?: RowAction[];
  maxShortcuts?: number;
}) {
  const shortcuts = actions.slice(0, maxShortcuts);
  const content = (
    <>
      <View style={local.grow}>
        <Text style={local.rowTitle} numberOfLines={2}>
          {title}
        </Text>
        {!!subtitle && (
          <Text style={styles.muted} numberOfLines={1}>
            {subtitle}
          </Text>
        )}
      </View>
      <View style={local.rowEnd}>
        <View style={local.valueLine}>
          {marker && (
            <View
              style={[
                local.statusDot,
                { backgroundColor: valueColors[marker] },
              ]}
            />
          )}
          <Text style={[local.value, { color: valueColors[marker ?? tone] }]}>
            {value}
          </Text>
        </View>
        {!!detail && <Text style={local.rowDetail}>{detail}</Text>}
      </View>
      {onPress && shortcuts.length === 0 && (
        <Feather name="chevron-right" size={16} color={color.muted} />
      )}
    </>
  );
  const body = onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, value, detail]
        .filter(Boolean)
        .join(' · ')}
      onPress={onPress}
      style={({ pressed }) => [local.row, pressed && local.active]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={local.row}>{content}</View>
  );
  if (!shortcuts.length) return body;
  return (
    <View style={local.rowWithActions}>
      <View style={local.grow}>{body}</View>
      {shortcuts.map(action => (
        <Pressable
          key={action.label}
          accessibilityRole="button"
          accessibilityLabel={action.label + ' · ' + title}
          onPress={action.onPress}
          style={({ pressed }) => [local.rowAction, pressed && local.active]}
        >
          <Feather
            name={action.icon}
            size={16}
            color={action.destructive ? color.error : color.teal}
          />
          <Text
            numberOfLines={1}
            style={[
              local.actionLabel,
              action.destructive && { color: color.error },
            ]}
          >
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function CompactList<T>({
  rows,
  rowKey,
  renderRow,
  header,
  empty,
}: {
  rows: T[];
  rowKey: (row: T, index: number) => string;
  renderRow: (row: T) => ReactNode;
  header: ReactNode;
  empty?: string;
}) {
  return (
    <FlatList
      style={styles.page}
      contentContainerStyle={local.list}
      data={rows}
      keyExtractor={rowKey}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      ListHeaderComponent={<View style={local.header}>{header}</View>}
      ListEmptyComponent={empty ? <Notice>{empty}</Notice> : undefined}
      renderItem={({ item, index }) => (
        <View
          style={[
            local.item,
            index === 0 && local.first,
            index === rows.length - 1 ? local.last : local.separator,
          ]}
        >
          {renderRow(item)}
        </View>
      )}
    />
  );
}

const local = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  grow: { flex: 1, minWidth: 0 },
  control: {
    minHeight: 44,
    backgroundColor: color.white,
    borderColor: color.edge,
    borderWidth: 1,
    borderRadius: 9,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 9,
    gap: 6,
  },
  select: { maxWidth: '37%' },
  selectLabel: { flexShrink: 1, color: color.ink },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    color: color.ink,
    fontSize: 16,
  },
  icon: { width: 44, paddingHorizontal: 0, justifyContent: 'center' },
  circle: { borderRadius: 22 },
  dot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: color.teal,
  },
  active: { backgroundColor: color.pale },
  list: {
    width: '100%',
    maxWidth: 740,
    alignSelf: 'center',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 24,
  },
  header: { gap: 11, marginBottom: 11 },
  item: {
    backgroundColor: color.white,
    borderColor: color.edge,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    overflow: 'hidden',
  },
  first: {
    borderTopWidth: 1,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  },
  last: {
    borderBottomWidth: 1,
    borderBottomLeftRadius: 12,
    borderBottomRightRadius: 12,
  },
  separator: { borderBottomWidth: StyleSheet.hairlineWidth },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    minHeight: 52,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  rowWithActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: 5,
  },
  rowAction: {
    minWidth: 44,
    maxWidth: 63,
    minHeight: 44,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    gap: 2,
  },
  actionLabel: { fontSize: 10, color: color.muted },
  rowTitle: { color: color.ink, fontSize: 15, fontWeight: '600' },
  rowEnd: { alignItems: 'flex-end', maxWidth: '47%' },
  valueLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  rowDetail: {
    color: color.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: 'right',
  },
  value: {
    color: color.ink,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
});
