import React, { useEffect } from 'react';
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
import { Form } from '../../components/Form';
import Icon from '../../components/Icon';
import { SkeletonList } from '../../components/Skeleton';
import { useCrud } from '../../hooks/useCrud';
import { userService } from '../../services/userService';
import { User } from '../../types/user';
import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';
import { userSchema, UserFormValues } from './user.schema';

export default function UsersScreen() {
  // useCrud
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
  } = useCrud<User>({
    fetchFn: userService.getAll,
    addFn: values =>
      userService.add({
        username: (values.username as string).trim(),
        password: values.password as string,
      }),
    updateFn: (id, values) =>
      userService.update(id, {
        username: (values.username as string).trim(),
        password: values.password as string,
      }),
    deleteFn: userService.delete,
    entityName: 'Kullanıcı',
  });

  // Form
  const form = useForm<UserFormValues>({
    resolver: yupResolver(userSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  // İlk yükleme
  useEffect(() => {
    load();
  }, [load]);

  // Yeni ekleme
  const onOpenAdd = () => {
    form.reset({ username: '', password: '' });
    openAdd();
  };

  // Düzenleme
  const onOpenEdit = (item: User) => {
    form.reset({
      username: item.username,
      password: item.password,
    });
    openEdit(item);
  };

  // Kaydet
  const onSave = form.handleSubmit(async (values: UserFormValues) => {
    await handleSave(values as unknown as Record<string, unknown>);
  });

  // Kart render
  const renderItem = ({ item }: { item: User }) => (
    <View style={styles.card}>
      <View style={styles.avatarContainer}>
        <Icon name="user" size={20} color={colors.primary.main} />
      </View>
      <View style={styles.cardContent}>
        <Text style={styles.cardName}>{item.username}</Text>
        <View style={styles.roleContainer}>
          <Text style={styles.roleText}>Admin</Text>
        </View>
        {item.createdAt ? (
          <Text style={styles.cardDate}>
            {new Date(item.createdAt).toLocaleDateString('tr-TR')}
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
          onPress={() => handleDelete(item, i => i.username)}
          activeOpacity={0.7}
        >
          <Icon name="trash-2" size={16} color={colors.error[700]} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>{filteredData.length} kullanıcı</Text>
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

      {/* Liste */}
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
              <Text style={styles.emptyText}>Henüz kullanıcı yok</Text>
            </View>
          }
        />
      )}

      {/* Add / Edit Bottom Sheet */}
      <BottomSheet
        visible={modalVisible}
        onClose={closeModal}
        title={editingItem ? 'Kullanıcı Düzenle' : 'Yeni Kullanıcı'}
      >
        <Form form={form} schema={userSchema} />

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
  avatarContainer: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary[200],
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  cardContent: {
    flex: 1,
    gap: 3,
  },
  cardName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.dark[900],
  },
  roleContainer: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primary[200],
    borderRadius: borderRadius.xxl,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  roleText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary.main,
  },
  cardDate: {
    fontSize: 11,
    color: colors.neutral[400],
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
