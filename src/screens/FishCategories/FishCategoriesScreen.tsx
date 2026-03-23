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
import Icon from '../../components/Icon';
import BottomSheet from '../../components/BottomSheet';
import FilterSheet, { FilterButton } from '../../components/FilterSheet';
import { SkeletonList } from '../../components/Skeleton';
import { Form } from '../../components/Form';
import { useCrud } from '../../hooks/useCrud';
import { fishService } from '../../services/fishService';
import { FishCategory } from '../../types/fish';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { shadows } from '../../theme/shadows';
import { borderRadius } from '../../theme/borderRadius';
import {
  fishCategorySchema,
  FishCategoryFormValues,
} from './fishCategory.schema';

export default function FishCategoriesScreen() {
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  // Draft filter (inside sheet, not yet applied)
  const [draftName, setDraftName] = useState('');
  // Applied filter (used by filterFn)
  const [appliedName, setAppliedName] = useState('');

  const activeFilterCount = appliedName.trim() ? 1 : 0;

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
  } = useCrud<FishCategory>({
    fetchFn: fishService.getAllCategories,
    addFn: values =>
      fishService.addCategory({
        name: (values.name as string).trim(),
        description: (values.description as string)?.trim(),
      }),
    updateFn: (id, values) =>
      fishService.updateCategory(id, {
        name: (values.name as string).trim(),
        description: (values.description as string)?.trim(),
      }),
    deleteFn: fishService.deleteCategory,
    entityName: 'Kategori',
    filterFn: item =>
      !appliedName.trim() ||
      item.name.toLowerCase().includes(appliedName.trim().toLowerCase()),
    activeFilterCount,
  });

  const handleApplyFilter = () => setAppliedName(draftName);
  const handleClearFilter = () => {
    setDraftName('');
    setAppliedName('');
  };
  const openFilterSheet = () => {
    setDraftName(appliedName); // sync draft to current applied
    setFilterSheetVisible(true);
  };

  const form = useForm<FishCategoryFormValues>({
    resolver: yupResolver(fishCategorySchema),
    defaultValues: { name: '', description: '' },
  });

  useEffect(() => {
    load();
  }, [load]);

  const onOpenAdd = () => {
    form.reset({ name: '', description: '' });
    openAdd();
  };

  const onOpenEdit = (item: FishCategory) => {
    form.reset({ name: item.name, description: item.description || '' });
    openEdit(item);
  };

  const onSave = form.handleSubmit(async (values: FishCategoryFormValues) => {
    await handleSave(values as unknown as Record<string, unknown>);
  });

  const renderItem = ({ item }: { item: FishCategory }) => (
    <View style={styles.card}>
      <View style={styles.cardContent}>
        <Text style={styles.cardName}>{item.name}</Text>
        {item.description ? (
          <Text style={styles.cardDesc}>{item.description}</Text>
        ) : null}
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
          onPress={() => handleDelete(item, i => i.name)}
          activeOpacity={0.7}
        >
          <Icon name="trash-2" size={16} color={colors.error[700]} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>{filteredData.length} kategori</Text>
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

      {/* List */}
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
              <Icon name="folder" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Sonuç bulunamadı'
                  : 'Henüz kategori yok'}
              </Text>
            </View>
          }
        />
      )}

      {/* Filter Sheet */}
      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        onApply={handleApplyFilter}
        onClear={handleClearFilter}
      >
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Kategori Adı</Text>
          <TextInput
            style={styles.filterInput}
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Kategori adı ile filtrele..."
            placeholderTextColor={colors.neutral[500]}
            returnKeyType="done"
          />
        </View>
      </FilterSheet>

      {/* Bottom Sheet */}
      <BottomSheet
        visible={modalVisible}
        onClose={closeModal}
        title={editingItem ? 'Kategori Düzenle' : 'Yeni Kategori'}
      >
        <Form form={form} schema={fishCategorySchema} />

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
  cardName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.dark[900],
  },
  cardDesc: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 2,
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
