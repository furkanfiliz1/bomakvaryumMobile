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
} from 'react-native';
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';
import BottomSheet from '../../components/BottomSheet';
import FilterSheet, { FilterButton } from '../../components/FilterSheet';
import { Form } from '../../components/Form';
import Icon from '../../components/Icon';
import { SkeletonList } from '../../components/Skeleton';
import { useCrud } from '../../hooks/useCrud';
import { expenseService } from '../../services/expenseService';
import { userService } from '../../services/userService';
import {
  Expense,
  EXPENSE_CATEGORIES,
  PAYMENT_TYPES,
  getCategoryLabel,
  getPaymentTypeLabel,
} from '../../types/expense';
import { User } from '../../types/user';
import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';
import { createExpenseSchema } from './expense.schema';

/* ─── Helpers ─── */

const formatDate = (timestamp: unknown): string => {
  if (!timestamp) {
    return '-';
  }
  const ts = timestamp as { toDate?: () => Date };
  const date = ts.toDate ? ts.toDate() : new Date(timestamp as string);
  return date.toLocaleDateString('tr-TR');
};

const formatCurrency = (amount: number): string => {
  return `${amount.toLocaleString('tr-TR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ₺`;
};

const getCategoryColor = (category: string): { bg: string; text: string } => {
  const map: Record<string, { bg: string; text: string }> = {
    kira: { bg: colors.error[200], text: colors.error[900] },
    elektrik: { bg: colors.warning[200], text: colors.warning[900] },
    doğalgaz: { bg: colors.warning[200], text: colors.warning[900] },
    yem: { bg: colors.success[200], text: colors.success[900] },
    malzeme: { bg: colors.primary[200], text: colors.primary[900] },
    akvaryumMalzeme: { bg: colors.primary[200], text: colors.primary[900] },
    poşet: { bg: colors.neutral[200], text: colors.neutral[800] },
    kargo: { bg: colors.primary[300], text: colors.primary[800] },
    'Kredi Taksit': { bg: colors.error[200], text: colors.error[800] },
  };
  return (
    map[category] ?? { bg: colors.neutral[200], text: colors.neutral[800] }
  );
};

/* ─── Component ─── */

export default function ExpensesScreen() {
  // 1. Filter sheet görünürlüğü
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  // 2. Draft filterler
  const [draftCategory, setDraftCategory] = useState('');
  const [draftPaymentType, setDraftPaymentType] = useState('');

  // 3. Applied filterler
  const [appliedCategory, setAppliedCategory] = useState('');
  const [appliedPaymentType, setAppliedPaymentType] = useState('');

  // 4. Users (auxiliary)
  const [users, setUsers] = useState<User[]>([]);

  // 5. Aktif filtre sayısı
  const activeFilterCount =
    (appliedCategory ? 1 : 0) + (appliedPaymentType ? 1 : 0);

  // 6. useCrud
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
  } = useCrud<Expense>({
    fetchFn: expenseService.getAll,
    addFn: values => {
      const selectedUser = users.find(u => u.id === values.userId);
      return expenseService.add({
        date: new Date(values.date as string),
        category: values.category as string,
        amount: Number(values.amount),
        description: (values.description as string) || '',
        paymentType: (values.paymentType as string) || '',
        userId: (values.userId as string) || '',
        userName: selectedUser?.username || '',
      });
    },
    updateFn: (id, values) => {
      const selectedUser = users.find(u => u.id === values.userId);
      return expenseService.update(id, {
        date: new Date(values.date as string),
        category: values.category as string,
        amount: Number(values.amount),
        description: (values.description as string) || '',
        paymentType: (values.paymentType as string) || '',
        userId: (values.userId as string) || '',
        userName: selectedUser?.username || '',
      });
    },
    deleteFn: expenseService.delete,
    entityName: 'Gider',
    filterFn: item => {
      const categoryMatch =
        !appliedCategory || item.category === appliedCategory;
      const paymentMatch =
        !appliedPaymentType || item.paymentType === appliedPaymentType;
      return categoryMatch && paymentMatch;
    },
    activeFilterCount,
  });

  // 7. Kullanıcıları yükle
  useEffect(() => {
    const loadUsers = async () => {
      try {
        const data = await userService.getAll();
        setUsers(data);
      } catch {
        // silently fail
      }
    };
    loadUsers();
  }, []);

  // 8. Dinamik şema (kullanıcı seçenekleriyle)
  const userOptions = useMemo(
    () => users.map(u => ({ id: u.id, name: u.username })),
    [users],
  );
  const schema = useMemo(() => createExpenseSchema(userOptions), [userOptions]);

  // 9. useForm
  const form = useForm({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      date: new Date().toISOString().split('T')[0],
      category: '',
      amount: 0,
      paymentType: '',
      userId: '',
      description: '',
    },
  });

  // 10. useEffect (load)
  useEffect(() => {
    load();
  }, [load]);

  // 11. Filter handlers
  const handleApplyFilter = () => {
    setAppliedCategory(draftCategory);
    setAppliedPaymentType(draftPaymentType);
  };

  const handleClearFilter = () => {
    setDraftCategory('');
    setDraftPaymentType('');
    setAppliedCategory('');
    setAppliedPaymentType('');
  };

  const openFilterSheet = () => {
    setDraftCategory(appliedCategory);
    setDraftPaymentType(appliedPaymentType);
    setFilterSheetVisible(true);
  };

  // 12. Modal handlers
  const onOpenAdd = () => {
    form.reset({
      date: new Date().toISOString().split('T')[0],
      category: '',
      amount: 0,
      paymentType: '',
      userId: '',
      description: '',
    });
    openAdd();
  };

  const onOpenEdit = (item: Expense) => {
    const date = item.date?.toDate ? item.date.toDate() : new Date();
    form.reset({
      date: date.toISOString().split('T')[0],
      category: item.category || '',
      amount: item.amount || 0,
      paymentType: item.paymentType || '',
      userId: item.userId || '',
      description: item.description || '',
    });
    openEdit(item);
  };

  const onSave = form.handleSubmit(async values => {
    await handleSave(values as Record<string, unknown>);
  });

  // 13. Toplam tutar hesabı
  const totalAmount = useMemo(
    () => filteredData.reduce((sum, e) => sum + (e.amount || 0), 0),
    [filteredData],
  );

  const renderItem = ({ item }: { item: Expense }) => {
    const catColor = getCategoryColor(item.category);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View
            style={[styles.categoryBadge, { backgroundColor: catColor.bg }]}
          >
            <Text style={[styles.categoryText, { color: catColor.text }]}>
              {getCategoryLabel(item.category)}
            </Text>
          </View>
          <Text style={styles.cardDate}>{formatDate(item.date)}</Text>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardInfo}>
            <Text style={styles.cardAmount}>{formatCurrency(item.amount)}</Text>
            {item.paymentType ? (
              <View style={styles.paymentBadge}>
                <Icon
                  name={
                    item.paymentType === 'nakit' ? 'dollar-sign' : 'credit-card'
                  }
                  size={12}
                  color={colors.neutral[600]}
                />
                <Text style={styles.paymentText}>
                  {getPaymentTypeLabel(item.paymentType)}
                </Text>
              </View>
            ) : null}
            {item.userName ? (
              <Text style={styles.cardMeta}>
                <Icon name="user" size={11} color={colors.neutral[500]} />{' '}
                {item.userName}
              </Text>
            ) : null}
            {item.description ? (
              <Text style={styles.cardDescription} numberOfLines={2}>
                {item.description}
              </Text>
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
              onPress={() =>
                handleDelete(item, i => getCategoryLabel(i.category))
              }
              activeOpacity={0.7}
            >
              <Icon name="trash-2" size={16} color={colors.error[700]} />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* 1. Summary Bar */}
      <View style={styles.summaryBar}>
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Toplam Gider</Text>
          <Text style={styles.summaryValue}>{formatCurrency(totalAmount)}</Text>
        </View>
        <View style={styles.summaryDivider} />
        <View style={styles.summaryItem}>
          <Text style={styles.summaryLabel}>Kayıt</Text>
          <Text style={styles.summaryValue}>{filteredData.length}</Text>
        </View>
      </View>

      {/* 2. Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>{filteredData.length} gider</Text>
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

      {/* 3. Liste */}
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
              <Icon name="credit-card" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Sonuç bulunamadı'
                  : 'Henüz gider kaydı yok'}
              </Text>
            </View>
          }
        />
      )}

      {/* 4. Filter Sheet */}
      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        onApply={handleApplyFilter}
        onClear={handleClearFilter}
      >
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Kategori</Text>
          <View style={styles.selectList}>
            <TouchableOpacity
              style={[
                styles.selectOption,
                !draftCategory && styles.selectOptionActive,
              ]}
              onPress={() => setDraftCategory('')}
            >
              <Text
                style={[
                  styles.selectOptionText,
                  !draftCategory && styles.selectOptionTextActive,
                ]}
              >
                Tümü
              </Text>
            </TouchableOpacity>
            {EXPENSE_CATEGORIES.map(cat => (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.selectOption,
                  draftCategory === cat.id && styles.selectOptionActive,
                ]}
                onPress={() => setDraftCategory(cat.id)}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    draftCategory === cat.id && styles.selectOptionTextActive,
                  ]}
                >
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Ödeme Tipi</Text>
          <View style={styles.selectList}>
            <TouchableOpacity
              style={[
                styles.selectOption,
                !draftPaymentType && styles.selectOptionActive,
              ]}
              onPress={() => setDraftPaymentType('')}
            >
              <Text
                style={[
                  styles.selectOptionText,
                  !draftPaymentType && styles.selectOptionTextActive,
                ]}
              >
                Tümü
              </Text>
            </TouchableOpacity>
            {PAYMENT_TYPES.map(pt => (
              <TouchableOpacity
                key={pt.id}
                style={[
                  styles.selectOption,
                  draftPaymentType === pt.id && styles.selectOptionActive,
                ]}
                onPress={() => setDraftPaymentType(pt.id)}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    draftPaymentType === pt.id && styles.selectOptionTextActive,
                  ]}
                >
                  {pt.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </FilterSheet>

      {/* 5. Add / Edit Bottom Sheet */}
      <BottomSheet
        visible={modalVisible}
        onClose={closeModal}
        title={editingItem ? 'Gider Düzenle' : 'Yeni Gider'}
      >
        <Form form={form as never} schema={schema as never} />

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
  /* Summary */
  summaryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.common.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[300],
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 11,
    color: colors.neutral[500],
    fontWeight: '500',
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.error[700],
  },
  summaryDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.grey[300],
  },
  /* Header */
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
  /* List */
  list: {
    padding: spacing.md,
  },
  separator: {
    height: spacing.sm,
  },
  /* Card */
  card: {
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.card,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  categoryBadge: {
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.xxl,
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
  },
  cardDate: {
    fontSize: 12,
    color: colors.neutral[500],
  },
  cardBody: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardInfo: {
    flex: 1,
  },
  cardAmount: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.dark[900],
  },
  paymentBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  paymentText: {
    fontSize: 12,
    color: colors.neutral[600],
    fontWeight: '500',
  },
  cardMeta: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 2,
  },
  cardDescription: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 4,
    fontStyle: 'italic',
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
  /* Empty */
  empty: {
    alignItems: 'center',
    marginTop: 80,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: 15,
    color: colors.neutral[500],
  },
  /* Filter */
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
  /* Modal */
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
