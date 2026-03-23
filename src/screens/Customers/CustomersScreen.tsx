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
import { customerService } from '../../services/customerService';
import { Customer } from '../../types/customer';
import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';
import {
  customerSchema,
  customerTypeOptions,
  CustomerFormValues,
} from './customer.schema';

export default function CustomersScreen() {
  // 1. Filter sheet görünürlüğü
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  // 2. Draft filterler
  const [draftName, setDraftName] = useState('');
  const [draftType, setDraftType] = useState('');

  // 3. Applied filterler
  const [appliedName, setAppliedName] = useState('');
  const [appliedType, setAppliedType] = useState('');

  // 4. Aktif filtre sayısı
  const activeFilterCount =
    (appliedName.trim() ? 1 : 0) + (appliedType ? 1 : 0);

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
  } = useCrud<Customer>({
    fetchFn: customerService.getAll,
    addFn: values =>
      customerService.add({
        name: (values.name as string).trim(),
        type: values.type as Customer['type'],
        phone: (values.phone as string | undefined)?.trim(),
        city: (values.city as string | undefined)?.trim(),
        notes: (values.notes as string | undefined)?.trim(),
      }),
    updateFn: (id, values) =>
      customerService.update(id, {
        name: (values.name as string).trim(),
        type: values.type as Customer['type'],
        phone: (values.phone as string | undefined)?.trim(),
        city: (values.city as string | undefined)?.trim(),
        notes: (values.notes as string | undefined)?.trim(),
      }),
    deleteFn: customerService.delete,
    entityName: 'Müşteri',
    filterFn: item => {
      const nameMatch =
        !appliedName.trim() ||
        item.name.toLowerCase().includes(appliedName.trim().toLowerCase());
      const typeMatch = !appliedType || item.type === appliedType;
      return nameMatch && typeMatch;
    },
    activeFilterCount,
  });

  // 8. useForm
  const form = useForm<CustomerFormValues>({
    resolver: yupResolver(customerSchema),
    defaultValues: {
      name: '',
      type: 'bireysel',
      phone: '',
      city: '',
      notes: '',
    },
  });

  // 9. useEffect (load)
  useEffect(() => {
    load();
  }, [load]);

  // 10. Filter handlers
  const handleApplyFilter = () => {
    setAppliedName(draftName);
    setAppliedType(draftType);
  };

  const handleClearFilter = () => {
    setDraftName('');
    setDraftType('');
    setAppliedName('');
    setAppliedType('');
  };

  const openFilterSheet = () => {
    setDraftName(appliedName);
    setDraftType(appliedType);
    setFilterSheetVisible(true);
  };

  // 11. Modal handlers
  const onOpenAdd = () => {
    form.reset({ name: '', type: 'bireysel', phone: '', city: '', notes: '' });
    openAdd();
  };

  const onOpenEdit = (item: Customer) => {
    form.reset({
      name: item.name,
      type: item.type,
      phone: item.phone || '',
      city: item.city || '',
      notes: item.notes || '',
    });
    openEdit(item);
  };

  const onSave = form.handleSubmit(async (values: CustomerFormValues) => {
    await handleSave(values as unknown as Record<string, unknown>);
  });

  const renderItem = ({ item }: { item: Customer }) => (
    <View style={styles.card}>
      <View style={styles.cardContent}>
        <Text style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardMeta}>
          {customerTypeOptions.find(o => o.id === item.type)?.name ?? item.type}
          {item.city ? ` · ${item.city}` : ''}
        </Text>
        {item.phone ? <Text style={styles.cardPhone}>{item.phone}</Text> : null}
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
      {/* 1. Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>{filteredData.length} müşteri</Text>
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
              <Icon name="users" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Sonuç bulunamadı'
                  : 'Henüz müşteri yok'}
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
          <Text style={styles.filterLabel}>Müşteri Adı</Text>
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
          <Text style={styles.filterLabel}>Müşteri Tipi</Text>
          <View style={styles.selectList}>
            <TouchableOpacity
              style={[
                styles.selectOption,
                !draftType && styles.selectOptionActive,
              ]}
              onPress={() => setDraftType('')}
            >
              <Text
                style={[
                  styles.selectOptionText,
                  !draftType && styles.selectOptionTextActive,
                ]}
              >
                Tümü
              </Text>
            </TouchableOpacity>
            {customerTypeOptions.map(opt => (
              <TouchableOpacity
                key={opt.id}
                style={[
                  styles.selectOption,
                  draftType === opt.id && styles.selectOptionActive,
                ]}
                onPress={() => setDraftType(opt.id)}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    draftType === opt.id && styles.selectOptionTextActive,
                  ]}
                >
                  {opt.name}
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
        title={editingItem ? 'Müşteri Düzenle' : 'Yeni Müşteri'}
      >
        <Form form={form} schema={customerSchema} />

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
