import React, { useEffect, useMemo, useState } from 'react';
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
import { fishService } from '../../services/fishService';
import { supplierService } from '../../services/supplierService';
import { Fish } from '../../types/fish';
import { Supplier } from '../../types';
import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';
import { createSupplierSchema, SupplierFormValues } from './supplier.schema';

export default function SuppliersScreen() {
  // 1. Filter sheet görünürlüğü
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  // 2. Draft filterler
  const [draftName, setDraftName] = useState('');
  const [draftFishId, setDraftFishId] = useState('');

  // 3. Applied filterler
  const [appliedName, setAppliedName] = useState('');
  const [appliedFishId, setAppliedFishId] = useState('');

  // 4. Aktif filtre sayısı
  const activeFilterCount =
    (appliedName.trim() ? 1 : 0) + (appliedFishId ? 1 : 0);

  // 5. useCrud
  const {
    filteredData,
    auxiliaryData,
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
  } = useCrud<Supplier>({
    fetchFn: supplierService.getAll,
    auxiliaryFetchFn: fishService.getAllFishes,
    addFn: values =>
      supplierService.add({
        name: (values.name as string).trim(),
        fishIds: (values.fishIds as string[]) ?? [],
        phone: (values.phone as string | undefined)?.trim(),
        address: (values.address as string | undefined)?.trim(),
        notes: (values.notes as string | undefined)?.trim(),
      }),
    updateFn: (id, values) =>
      supplierService.update(id, {
        name: (values.name as string).trim(),
        fishIds: (values.fishIds as string[]) ?? [],
        phone: (values.phone as string | undefined)?.trim(),
        address: (values.address as string | undefined)?.trim(),
        notes: (values.notes as string | undefined)?.trim(),
      }),
    deleteFn: supplierService.delete,
    entityName: 'Tedarikçi',
    filterFn: item => {
      const nameMatch =
        !appliedName.trim() ||
        item.name.toLowerCase().includes(appliedName.trim().toLowerCase());
      const fishMatch = !appliedFishId || item.fishIds.includes(appliedFishId);
      return nameMatch && fishMatch;
    },
    activeFilterCount,
  });

  // 6. Yardımcı veriler
  const fishes = useMemo(
    () => (auxiliaryData as Fish[]) ?? [],
    [auxiliaryData],
  );

  // 7. Dinamik şema
  const schema = useMemo(() => createSupplierSchema(fishes), [fishes]);

  // 8. useForm
  const form = useForm<SupplierFormValues>({
    resolver: yupResolver(schema),
    defaultValues: { name: '', fishIds: [], phone: '', address: '', notes: '' },
  });

  // 9. useEffect (load)
  useEffect(() => {
    load();
  }, [load]);

  // 10. Filter handlers
  const handleApplyFilter = () => {
    setAppliedName(draftName);
    setAppliedFishId(draftFishId);
  };

  const handleClearFilter = () => {
    setDraftName('');
    setDraftFishId('');
    setAppliedName('');
    setAppliedFishId('');
  };

  const openFilterSheet = () => {
    setDraftName(appliedName);
    setDraftFishId(appliedFishId);
    setFilterSheetVisible(true);
  };

  // 11. Modal handlers
  const onOpenAdd = () => {
    form.reset({ name: '', fishIds: [], phone: '', address: '', notes: '' });
    openAdd();
  };

  const onOpenEdit = (item: Supplier) => {
    form.reset({
      name: item.name,
      fishIds: item.fishIds ?? [],
      phone: item.phone || '',
      address: item.address || '',
      notes: item.notes || '',
    });
    openEdit(item);
  };

  const onSave = form.handleSubmit(async (values: SupplierFormValues) => {
    await handleSave(values as unknown as Record<string, unknown>);
  });

  const renderItem = ({ item }: { item: Supplier }) => {
    const fishNames = item.fishIds
      .map(id => fishes.find(f => f.id === id)?.name)
      .filter(Boolean)
      .join(', ');

    return (
      <View style={styles.card}>
        <View style={styles.cardContent}>
          <Text style={styles.cardName}>{item.name}</Text>
          {fishNames ? <Text style={styles.cardMeta}>{fishNames}</Text> : null}
          {item.phone ? (
            <Text style={styles.cardPhone}>{item.phone}</Text>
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
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* 1. Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>{filteredData.length} tedarikçi</Text>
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

      {/* 2. Liste */}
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
              <Icon name="truck" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Sonuç bulunamadı'
                  : 'Henüz tedarikçi yok'}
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
          <Text style={styles.filterLabel}>Tedarikçi Adı</Text>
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
          <Text style={styles.filterLabel}>Balık Türü</Text>
          <View style={styles.selectList}>
            <TouchableOpacity
              style={[
                styles.selectOption,
                !draftFishId && styles.selectOptionActive,
              ]}
              onPress={() => setDraftFishId('')}
            >
              <Text
                style={[
                  styles.selectOptionText,
                  !draftFishId && styles.selectOptionTextActive,
                ]}
              >
                Tümü
              </Text>
            </TouchableOpacity>
            {fishes.map(fish => (
              <TouchableOpacity
                key={fish.id}
                style={[
                  styles.selectOption,
                  draftFishId === fish.id && styles.selectOptionActive,
                ]}
                onPress={() => setDraftFishId(fish.id ?? '')}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    draftFishId === fish.id && styles.selectOptionTextActive,
                  ]}
                >
                  {fish.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </FilterSheet>

      {/* 4. Add / Edit Bottom Sheet */}
      <BottomSheet
        visible={modalVisible}
        onClose={closeModal}
        title={editingItem ? 'Tedarikçi Düzenle' : 'Yeni Tedarikçi'}
      >
        <Form form={form} schema={schema} />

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
  selectList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm - 2,
  },
  selectOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: borderRadius.xxl,
    borderWidth: 1,
    borderColor: colors.grey[300],
    backgroundColor: colors.common.white,
  },
  selectOptionActive: {
    backgroundColor: colors.primary.main,
    borderColor: colors.primary.main,
  },
  selectOptionText: {
    fontSize: 13,
    color: colors.neutral[700],
    fontWeight: '500',
  },
  selectOptionTextActive: {
    color: colors.common.white,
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
  cardMeta: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 2,
  },
  cardPhone: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 1,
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
