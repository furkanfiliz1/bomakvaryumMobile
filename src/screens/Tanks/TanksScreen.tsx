import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
  RefreshControl,
  TextInput,
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import BottomSheet from '../../components/BottomSheet';
import FilterSheet, { FilterButton } from '../../components/FilterSheet';
import { Form } from '../../components/Form';
import Icon from '../../components/Icon';
import { SkeletonList } from '../../components/Skeleton';
import { useCrud } from '../../hooks/useCrud';
import { tankService } from '../../services/tankService';
import { Tank } from '../../types/tank';
import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';
import { tankSchema, TankFormValues } from './tank.schema';

export default function TanksScreen() {
  // 1. Filter sheet state
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  // 2. Draft filters
  const [draftName, setDraftName] = useState('');
  const [draftCode, setDraftCode] = useState('');

  // 3. Applied filters
  const [appliedName, setAppliedName] = useState('');
  const [appliedCode, setAppliedCode] = useState('');

  // 4. Active filter count
  const activeFilterCount =
    (appliedName.trim() ? 1 : 0) + (appliedCode.trim() ? 1 : 0);

  // 5. useCrud
  const {
    filteredData,
    loading,
    refreshing,
    saving,
    modalVisible,
    editingItem,
    load,
    onRefresh,
    openAdd,
    openEdit,
    closeModal,
    handleSave,
    handleDelete,
  } = useCrud<Tank>({
    fetchFn: tankService.getAllTanks,
    addFn: values =>
      tankService.addTank({
        name: (values.name as string).trim(),
        code: (values.code as string).trim(),
      }),
    updateFn: (id, values) =>
      tankService.updateTank(id, {
        name: (values.name as string).trim(),
        code: (values.code as string).trim(),
      }),
    deleteFn: tankService.deleteTank,
    entityName: 'Tank',
    filterFn: item => {
      const nameMatch =
        !appliedName.trim() ||
        item.name.toLowerCase().includes(appliedName.trim().toLowerCase());
      const codeMatch =
        !appliedCode.trim() ||
        item.code.toLowerCase().includes(appliedCode.trim().toLowerCase());
      return nameMatch && codeMatch;
    },
    activeFilterCount,
  });

  // 6. useForm
  const form = useForm<TankFormValues>({
    resolver: yupResolver(tankSchema),
    defaultValues: {
      name: '',
      code: '',
    },
  });

  // 7. useEffect (load)
  useEffect(() => {
    load();
  }, [load]);

  // 8. Filter handlers
  const handleApplyFilter = () => {
    setAppliedName(draftName);
    setAppliedCode(draftCode);
  };

  const handleClearFilter = () => {
    setDraftName('');
    setDraftCode('');
    setAppliedName('');
    setAppliedCode('');
  };

  const openFilterSheet = () => {
    setDraftName(appliedName);
    setDraftCode(appliedCode);
    setFilterSheetVisible(true);
  };

  // 9. Modal handlers
  const onOpenAdd = () => {
    form.reset({ name: '', code: '' });
    openAdd();
  };

  const onOpenEdit = (item: Tank) => {
    form.reset({
      name: item.name,
      code: item.code,
    });
    openEdit(item);
  };

  const onSave = form.handleSubmit(async (values: TankFormValues) => {
    await handleSave(values as unknown as Record<string, unknown>);
  });

  // 10. renderItem
  const renderItem = ({ item }: { item: Tank }) => (
    <View style={styles.card}>
      <View style={styles.cardContent}>
        <View style={styles.cardHeader}>
          <View style={styles.codeChip}>
            <Text style={styles.codeChipText}>{item.code}</Text>
          </View>
          <View
            style={[
              styles.statusChip,
              item.isActive ? styles.statusActive : styles.statusInactive,
            ]}
          >
            <Text
              style={[
                styles.statusText,
                item.isActive
                  ? styles.statusTextActive
                  : styles.statusTextInactive,
              ]}
            >
              {item.isActive ? 'Aktif' : 'Pasif'}
            </Text>
          </View>
        </View>
        <Text style={styles.cardName}>{item.name}</Text>
      </View>
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.editBtn]}
          onPress={() => onOpenEdit(item)}
          activeOpacity={0.7}
        >
          <Icon name="edit-2" size={16} color={colors.primary.main} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.deleteBtn]}
          onPress={() => handleDelete(item, i => `${i.name} (${i.code})`)}
          activeOpacity={0.7}
        >
          <Icon name="trash-2" size={16} color={colors.error[700]} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* 1. Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>{filteredData.length} tank</Text>
        <View style={styles.headerActions}>
          <FilterButton
            onPress={openFilterSheet}
            activeCount={activeFilterCount}
          />
          <TouchableOpacity
            style={styles.addButton}
            onPress={onOpenAdd}
            activeOpacity={0.8}
          >
            <View style={styles.addButtonInner}>
              <Icon name="plus" size={16} color={colors.common.white} />
              <Text style={styles.addButtonText}>Ekle</Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. List */}
      {loading ? (
        <SkeletonList count={5} />
      ) : (
        <FlatList
          data={filteredData}
          keyExtractor={item => item.id!}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          keyboardDismissMode="on-drag"
          ItemSeparatorComponent={Separator}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary.main}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name="database" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Filtreye uygun tank bulunamadı'
                  : 'Henüz tank eklenmedi'}
              </Text>
            </View>
          }
        />
      )}

      {/* 3. Filter Sheet */}
      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        onApply={handleApplyFilter}
        onClear={handleClearFilter}
      >
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Tank Adı</Text>
          <TextInput
            style={styles.filterInput}
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Ad ile filtrele..."
            placeholderTextColor={colors.neutral[500]}
            returnKeyType="done"
          />
        </View>

        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Tank Kodu</Text>
          <TextInput
            style={styles.filterInput}
            value={draftCode}
            onChangeText={setDraftCode}
            placeholder="Kod ile filtrele..."
            placeholderTextColor={colors.neutral[500]}
            returnKeyType="done"
          />
        </View>
      </FilterSheet>

      {/* 4. Add / Edit Bottom Sheet */}
      <BottomSheet
        visible={modalVisible}
        onClose={closeModal}
        title={editingItem ? 'Tank Düzenle' : 'Yeni Tank'}
      >
        <Form form={form} schema={tankSchema} />

        <View style={styles.modalButtons}>
          <TouchableOpacity
            style={[styles.modalBtn, styles.cancelBtn]}
            onPress={closeModal}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelBtnText}>İptal</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modalBtn, styles.saveBtn]}
            onPress={onSave}
            activeOpacity={0.8}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.common.white} />
            ) : (
              <Text style={styles.saveBtnText}>
                {editingItem ? 'Güncelle' : 'Kaydet'}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.grey[100],
  },
  headerBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.common.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[300],
  },
  headerCount: {
    fontSize: 13,
    color: colors.neutral[500],
    fontWeight: '500',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addButton: {
    backgroundColor: colors.primary.main,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  addButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm - 2,
  },
  addButtonText: {
    color: colors.common.white,
    fontWeight: '600',
    fontSize: 14,
  },
  filterField: {
    marginBottom: spacing.md,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.neutral[700],
    marginBottom: spacing.xs,
  },
  filterInput: {
    borderWidth: 1,
    borderColor: colors.grey[300],
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14,
    color: colors.dark[900],
    backgroundColor: colors.common.white,
  },
  list: {
    padding: spacing.md,
  },
  separator: {
    height: spacing.sm,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.card,
  },
  cardContent: {
    flex: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: 4,
  },
  codeChip: {
    backgroundColor: colors.primary[200],
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  codeChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary.main,
  },
  statusChip: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  statusActive: {
    backgroundColor: colors.success[200],
  },
  statusInactive: {
    backgroundColor: colors.grey[200],
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
  },
  statusTextActive: {
    color: colors.success[700],
  },
  statusTextInactive: {
    color: colors.neutral[500],
  },
  cardName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.dark[900],
  },
  cardActions: {
    flexDirection: 'row',
    gap: spacing.sm - 2,
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: {
    backgroundColor: colors.primary[200],
  },
  deleteBtn: {
    backgroundColor: colors.error[200],
  },
  empty: {
    alignItems: 'center',
    marginTop: 80,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: 15,
    color: colors.neutral[500],
  },
  modalButtons: {
    flexDirection: 'row',
    gap: spacing.lg - 6,
    marginTop: spacing.sm,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: borderRadius.lg,
    alignItems: 'center',
  },
  cancelBtn: {
    backgroundColor: colors.grey[200],
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.dark[700],
  },
  saveBtn: {
    backgroundColor: colors.primary.main,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.common.white,
  },
});
