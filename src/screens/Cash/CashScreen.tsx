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
import { cashService } from '../../services/cashService';
import { userService } from '../../services/userService';
import { expenseService } from '../../services/expenseService';
import {
  CashTransaction,
  CASH_TRANSACTION_TYPES,
  getTransactionTypeLabel,
} from '../../types/cash';
import { Expense } from '../../types/expense';
import { User } from '../../types/user';
import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';
import { createCashTransactionSchema } from './cash.schema';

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

const getTypeColor = (
  type: string,
): { bg: string; text: string; icon: string } => {
  if (type === 'income') {
    return {
      bg: colors.success[200],
      text: colors.success[900],
      icon: 'arrow-down-left',
    };
  }
  return {
    bg: colors.error[200],
    text: colors.error[900],
    icon: 'arrow-up-right',
  };
};

/* ─── Component ─── */

// Ana kullanıcı ID'si (diğer kullanıcılar yatırımcı olarak kabul edilir)
const MAIN_USER_ID = 'CEUQM60I32jmou5sA4rU';

export default function CashScreen() {
  // 1. Filter sheet görünürlüğü
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  // 2. Draft filterler
  const [draftType, setDraftType] = useState('');
  const [draftUser, setDraftUser] = useState('');

  // 3. Applied filterler
  const [appliedType, setAppliedType] = useState('');
  const [appliedUser, setAppliedUser] = useState('');

  // 4. Users (auxiliary)
  const [users, setUsers] = useState<User[]>([]);

  // 5. Expenses (kart harcamaları için)
  const [expenses, setExpenses] = useState<Expense[]>([]);

  // 6. Aktif filtre sayısı
  const activeFilterCount = (appliedType ? 1 : 0) + (appliedUser ? 1 : 0);

  // 7. useCrud
  const {
    data: allData,
    filteredData,
    loading,
    refreshing,
    saving,
    modalVisible,
    load,
    onRefresh,
    openAdd,
    closeModal,
    handleSave,
    handleDelete,
  } = useCrud<CashTransaction>({
    fetchFn: cashService.getAll,
    addFn: values => {
      const selectedUser = users.find(u => u.id === values.userId);
      return cashService.add({
        userId: (values.userId as string) || '',
        username: selectedUser?.username || '',
        amount: Number(values.amount),
        type: (values.type as 'income' | 'expense') || 'income',
        description: (values.description as string) || '',
      });
    },
    updateFn: async () => {
      /* Kasa hareketleri güncellenemiyor */
    },
    deleteFn: cashService.delete,
    entityName: 'Kasa Hareketi',
    filterFn: item => {
      const typeMatch = !appliedType || item.type === appliedType;
      const userMatch = !appliedUser || item.userId === appliedUser;
      return typeMatch && userMatch;
    },
    activeFilterCount,
  });

  // 8. Kullanıcıları ve giderleri yükle
  useEffect(() => {
    const loadAuxiliary = async () => {
      try {
        const [usersData, expensesData] = await Promise.all([
          userService.getAll(),
          expenseService.getAll(),
        ]);
        setUsers(usersData);
        setExpenses(expensesData);
      } catch {
        // silently fail
      }
    };
    loadAuxiliary();
  }, []);

  // 8. Dinamik şema (kullanıcı seçenekleriyle)
  const userOptions = useMemo(
    () => users.map(u => ({ id: u.id, name: u.username })),
    [users],
  );
  const schema = useMemo(
    () => createCashTransactionSchema(userOptions),
    [userOptions],
  );

  // 9. useForm
  const form = useForm({
    resolver: yupResolver(schema) as never,
    defaultValues: {
      userId: '',
      type: '',
      amount: 0,
      description: '',
    },
  });

  // 10. useEffect (load)
  useEffect(() => {
    load();
  }, [load]);

  // 11. Filter handlers
  const handleApplyFilter = () => {
    setAppliedType(draftType);
    setAppliedUser(draftUser);
  };

  const handleClearFilter = () => {
    setDraftType('');
    setDraftUser('');
    setAppliedType('');
    setAppliedUser('');
  };

  const openFilterSheet = () => {
    setDraftType(appliedType);
    setDraftUser(appliedUser);
    setFilterSheetVisible(true);
  };

  // 12. Modal handlers
  const onOpenAdd = () => {
    form.reset({
      userId: '',
      type: '',
      amount: 0,
      description: '',
    });
    openAdd();
  };

  const onSave = form.handleSubmit(async values => {
    await handleSave(values as Record<string, unknown>);
  });

  // 13. Tüm veriden bakiye hesapla (filtre uygulamadan)
  const allBalances = useMemo(
    () => cashService.getBalanceByUser(allData),
    [allData],
  );

  // 14. Ana kullanıcının bakiyesi
  const mainUserBalance = useMemo(
    () => allBalances.find(b => b.userId === MAIN_USER_ID),
    [allBalances],
  );
  const totalBalance = mainUserBalance?.balance || 0;

  // 15. Yatırımcı bakiyeleri (ana kullanıcı hariç)
  const investorBalances = useMemo(
    () => allBalances.filter(b => b.userId !== MAIN_USER_ID),
    [allBalances],
  );

  // 16. Her kullanıcı için kart harcamalarını hesapla (expenses tablosundan)
  const cardExpensesByUser = useMemo(() => {
    const expenseMap: Record<string, number> = {};
    expenses.forEach(expense => {
      if (expense.paymentType === 'kart' && expense.userId) {
        expenseMap[expense.userId] =
          (expenseMap[expense.userId] || 0) + (expense.amount || 0);
      }
    });
    return expenseMap;
  }, [expenses]);

  // 17. Yatırımcı toplamları
  const investorTotals = useMemo(() => {
    let totalIncome = 0;
    let totalExpense = 0;
    let totalCardExpense = 0;
    let totalOutOfPocket = 0;

    investorBalances.forEach(b => {
      const card = cardExpensesByUser[b.userId] || 0;
      const outOfPocket = b.totalExpense + card;
      totalIncome += b.totalIncome;
      totalExpense += b.totalExpense;
      totalCardExpense += card;
      totalOutOfPocket += outOfPocket;
    });

    return { totalIncome, totalExpense, totalCardExpense, totalOutOfPocket };
  }, [investorBalances, cardExpensesByUser]);

  const renderItem = ({ item }: { item: CashTransaction }) => {
    const typeColor = getTypeColor(item.type);

    return (
      <View style={styles.card}>
        <View style={styles.cardHeader}>
          <View style={[styles.typeBadge, { backgroundColor: typeColor.bg }]}>
            <Icon name={typeColor.icon} size={12} color={typeColor.text} />
            <Text style={[styles.typeText, { color: typeColor.text }]}>
              {getTransactionTypeLabel(item.type)}
            </Text>
          </View>
          <Text style={styles.cardDate}>{formatDate(item.createdAt)}</Text>
        </View>

        <View style={styles.cardBody}>
          <View style={styles.cardInfo}>
            <Text
              style={[
                styles.cardAmount,
                {
                  color:
                    item.type === 'income'
                      ? colors.success[700]
                      : colors.error[700],
                },
              ]}
            >
              {item.type === 'income' ? '+' : '-'}
              {formatCurrency(item.amount)}
            </Text>
            {item.username ? (
              <View style={styles.userBadge}>
                <Icon name="user" size={11} color={colors.neutral[500]} />
                <Text style={styles.cardMeta}>{item.username}</Text>
              </View>
            ) : null}
            {item.description ? (
              <Text style={styles.cardDescription} numberOfLines={2}>
                {item.description}
              </Text>
            ) : null}
          </View>

          <View style={styles.cardActions}>
            <TouchableOpacity
              style={[styles.actionBtn, styles.deleteBtn]}
              onPress={() =>
                handleDelete(item, i => getTransactionTypeLabel(i.type))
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
      {/* 1. Toplam Bakiye (Dükkan) */}
      <View style={styles.totalBalanceBar}>
        <Text style={styles.totalBalanceLabel}>Toplam Bakiye</Text>
        <Text
          style={[
            styles.totalBalanceValue,
            {
              color:
                totalBalance >= 0 ? colors.success[700] : colors.error[700],
            },
          ]}
        >
          {formatCurrency(totalBalance)}
        </Text>
      </View>

      {/* 2. Yatırımcı Bakiyeleri */}
      {investorBalances.length > 0 && (
        <View style={styles.investorSection}>
          <Text style={styles.investorSectionTitle}>Yatırımcı Bakiyeleri</Text>
          {investorBalances.map(balance => {
            const cardExp = cardExpensesByUser[balance.userId] || 0;
            const outOfPocket = balance.totalExpense + cardExp;

            return (
              <View key={balance.userId} style={styles.investorCard}>
                <Text style={styles.investorName}>{balance.username}</Text>
                <View style={styles.investorRow}>
                  <View style={styles.investorStatItem}>
                    <Text style={styles.investorStatLabel}>Gider</Text>
                    <View
                      style={[
                        styles.investorBadge,
                        { backgroundColor: colors.error[200] },
                      ]}
                    >
                      <Text
                        style={[
                          styles.investorBadgeText,
                          { color: colors.error[900] },
                        ]}
                      >
                        {formatCurrency(balance.totalExpense)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.investorStatItem}>
                    <Text style={styles.investorStatLabel}>Kart Harc.</Text>
                    <View
                      style={[
                        styles.investorBadge,
                        { backgroundColor: colors.warning[200] },
                      ]}
                    >
                      <Text
                        style={[
                          styles.investorBadgeText,
                          { color: colors.warning[900] },
                        ]}
                      >
                        {formatCurrency(cardExp)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.investorStatItem}>
                    <Text style={styles.investorStatLabel}>Cepten Çıkan</Text>
                    <View
                      style={[
                        styles.investorBadge,
                        { backgroundColor: colors.primary[200] },
                      ]}
                    >
                      <Text
                        style={[
                          styles.investorBadgeText,
                          { color: colors.primary[900] },
                        ]}
                      >
                        {formatCurrency(outOfPocket)}
                      </Text>
                    </View>
                  </View>
                </View>
              </View>
            );
          })}

          {/* Toplam Satırı */}
          <View style={styles.investorTotalCard}>
            <Text style={styles.investorTotalTitle}>TOPLAM</Text>
            <View style={styles.investorRow}>
              <View style={styles.investorStatItem}>
                <Text style={styles.investorStatLabel}>Gider</Text>
                <View
                  style={[
                    styles.investorBadge,
                    { backgroundColor: colors.error[300] },
                  ]}
                >
                  <Text
                    style={[
                      styles.investorBadgeTextBold,
                      { color: colors.error[900] },
                    ]}
                  >
                    {formatCurrency(investorTotals.totalExpense)}
                  </Text>
                </View>
              </View>
              <View style={styles.investorStatItem}>
                <Text style={styles.investorStatLabel}>Kart Harc.</Text>
                <View
                  style={[
                    styles.investorBadge,
                    { backgroundColor: colors.warning[300] },
                  ]}
                >
                  <Text
                    style={[
                      styles.investorBadgeTextBold,
                      { color: colors.warning[900] },
                    ]}
                  >
                    {formatCurrency(investorTotals.totalCardExpense)}
                  </Text>
                </View>
              </View>
              <View style={styles.investorStatItem}>
                <Text style={styles.investorStatLabel}>Cepten Çıkan</Text>
                <View
                  style={[
                    styles.investorBadge,
                    { backgroundColor: colors.primary[300] },
                  ]}
                >
                  <Text
                    style={[
                      styles.investorBadgeTextBold,
                      { color: colors.primary[900] },
                    ]}
                  >
                    {formatCurrency(investorTotals.totalOutOfPocket)}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>
      )}

      {/* 3. Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>{filteredData.length} hareket</Text>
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

      {/* 4. Liste */}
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
              <Icon name="dollar-sign" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Sonuç bulunamadı'
                  : 'Henüz kasa hareketi yok'}
              </Text>
            </View>
          }
        />
      )}

      {/* 5. Filter Sheet */}
      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        onApply={handleApplyFilter}
        onClear={handleClearFilter}
      >
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>İşlem Türü</Text>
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
            {CASH_TRANSACTION_TYPES.map(t => (
              <TouchableOpacity
                key={t.id}
                style={[
                  styles.selectOption,
                  draftType === t.id && styles.selectOptionActive,
                ]}
                onPress={() => setDraftType(t.id)}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    draftType === t.id && styles.selectOptionTextActive,
                  ]}
                >
                  {t.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Kullanıcı</Text>
          <View style={styles.selectList}>
            <TouchableOpacity
              style={[
                styles.selectOption,
                !draftUser && styles.selectOptionActive,
              ]}
              onPress={() => setDraftUser('')}
            >
              <Text
                style={[
                  styles.selectOptionText,
                  !draftUser && styles.selectOptionTextActive,
                ]}
              >
                Tümü
              </Text>
            </TouchableOpacity>
            {users.map(u => (
              <TouchableOpacity
                key={u.id}
                style={[
                  styles.selectOption,
                  draftUser === u.id && styles.selectOptionActive,
                ]}
                onPress={() => setDraftUser(u.id)}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    draftUser === u.id && styles.selectOptionTextActive,
                  ]}
                >
                  {u.username}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </FilterSheet>

      {/* 6. Add Bottom Sheet */}
      <BottomSheet
        visible={modalVisible}
        onClose={closeModal}
        title="Yeni Kasa Hareketi"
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
              <Text style={styles.saveBtnText}>Kaydet</Text>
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
  /* Total Balance */
  totalBalanceBar: {
    alignItems: 'center',
    backgroundColor: colors.common.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[300],
  },
  totalBalanceLabel: {
    fontSize: 12,
    color: colors.neutral[500],
    fontWeight: '500',
    marginBottom: 4,
  },
  totalBalanceValue: {
    fontSize: 22,
    fontWeight: '700',
  },
  /* Investor Section */
  investorSection: {
    backgroundColor: colors.common.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[300],
  },
  investorSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.dark[900],
    marginBottom: spacing.md,
  },
  investorCard: {
    backgroundColor: colors.grey[100],
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.xs,
  },
  investorName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[900],
    marginBottom: 4,
  },
  investorRow: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  investorStatItem: {
    flex: 1,
  },
  investorStatLabel: {
    fontSize: 9,
    color: colors.neutral[500],
    fontWeight: '500',
    marginBottom: 1,
  },
  investorBadge: {
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: borderRadius.xxl,
    alignItems: 'center',
  },
  investorBadgeText: {
    fontSize: 10,
    fontWeight: '600',
  },
  investorBadgeTextBold: {
    fontSize: 10,
    fontWeight: '700',
  },
  investorTotalCard: {
    backgroundColor: colors.primary[200],
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    marginTop: spacing.xs,
  },
  investorTotalTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.dark[900],
    marginBottom: 4,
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
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.xxl,
  },
  typeText: {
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
  },
  userBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  cardMeta: {
    fontSize: 12,
    color: colors.neutral[500],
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
