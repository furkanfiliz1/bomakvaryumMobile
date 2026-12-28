import React, { useEffect, useMemo, useState } from "react";
import { Btn, Dialog, Field, Choice, ui } from "../../v2/mobile/ui";
import { grades, gradeLabel } from "../../v2/utils/partitions";
import { parseNumber, errorMessage } from "../../v2/mobile/model";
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
} from "react-native";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import Icon from "../../components/Icon";
import BottomSheet from "../../components/BottomSheet";
import FilterSheet, { FilterButton } from "../../components/FilterSheet";
import { SkeletonList } from "../../components/Skeleton";
import { Form } from "../../components/Form";
import { useCrud } from "../../hooks/useCrud";
import { fishService } from "../../services/fishService";
import { Fish, FishCategory, FishSize } from "../../types/fish";
import { colors } from "../../theme/colors";
import { spacing } from "../../theme/spacing";
import { shadows } from "../../theme/shadows";
import { borderRadius } from "../../theme/borderRadius";
import {
  createFishSpeciesSchema,
  FishSpeciesFormValues,
} from "./fishSpecies.schema";

export default function FishSpeciesScreen() {
  const [priceFish, setPriceFish] = useState<Fish>();
  const [grade, setGrade] = useState("Satış");
  const [price, setPrice] = useState("");
  const [priceError, setPriceError] = useState("");
  const [priceBusy, setPriceBusy] = useState(false);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  // Draft filters (inside sheet)
  const [draftName, setDraftName] = useState("");
  const [draftCategoryId, setDraftCategoryId] = useState("");
  // Applied filters
  const [appliedName, setAppliedName] = useState("");
  const [appliedCategoryId, setAppliedCategoryId] = useState("");

  const activeFilterCount =
    (appliedName.trim() ? 1 : 0) + (appliedCategoryId ? 1 : 0);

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
  } = useCrud<Fish>({
    fetchFn: fishService.getAllFishes,
    auxiliaryFetchFn: fishService.getAllCategories,
    addFn: (values) => fishService.addFish(values as unknown as Fish),
    updateFn: (id, values) =>
      fishService.updateFish(id, values as unknown as Partial<Fish>),
    deleteFn: fishService.deleteFish,
    entityName: "Balık türü",
    filterFn: (item) => {
      const nameMatch =
        !appliedName.trim() ||
        item.name.toLowerCase().includes(appliedName.trim().toLowerCase());
      const categoryMatch =
        !appliedCategoryId || item.categoryId === appliedCategoryId;
      return nameMatch && categoryMatch;
    },
    activeFilterCount,
  });

  const categories = useMemo(
    () => (auxiliaryData as FishCategory[]) ?? [],
    [auxiliaryData],
  );

  const schema = useMemo(
    () => createFishSpeciesSchema(categories),
    [categories],
  );

  const form = useForm<FishSpeciesFormValues>({
    resolver: yupResolver(schema),
    defaultValues: { name: "", categoryId: "" },
  });

  useEffect(() => {
    load();
  }, [load]);

  const handleApplyFilter = () => {
    setAppliedName(draftName);
    setAppliedCategoryId(draftCategoryId);
  };
  const handleClearFilter = () => {
    setDraftName("");
    setDraftCategoryId("");
    setAppliedName("");
    setAppliedCategoryId("");
  };
  const openFilterSheet = () => {
    setDraftName(appliedName);
    setDraftCategoryId(appliedCategoryId);
    setFilterSheetVisible(true);
  };

  const getCategoryName = (id: string) =>
    categories.find((c) => c.id === id)?.name || "Bilinmiyor";

  const onOpenAdd = () => {
    form.reset({ name: "", categoryId: categories[0]?.id || "" });
    openAdd();
  };

  const onOpenEdit = (item: Fish) => {
    form.reset({ name: item.name, categoryId: item.categoryId });
    openEdit(item);
  };

  const onSave = form.handleSubmit(async (values: FishSpeciesFormValues) => {
    await handleSave(values as unknown as Record<string, unknown>, (v) => ({
      ...v,
      name: (v.name as string).trim(),
      categoryName: getCategoryName(v.categoryId as string),
      unitPrice: editingItem?.unitPrice ?? 0,
      availableSizes: editingItem?.availableSizes ?? [],
    }));
  });

  const renderItem = ({ item }: { item: Fish }) => (
    <View style={styles.card}>
      <View style={styles.cardContent}>
        <Text style={styles.cardName}>{item.name}</Text>
        <Text style={styles.cardMeta}>{getCategoryName(item.categoryId)}</Text>
        {(item.availableSizes ?? []).length > 0 && (
          <View style={styles.cardBadges}>
            {(item.availableSizes as FishSize[]).map((s) => (
              <View key={s} style={styles.badge}>
                <Text style={styles.badgeText}>{s}</Text>
              </View>
            ))}
          </View>
        )}
      </View>
      <View style={styles.cardActions}>
        <TouchableOpacity
          style={[styles.actionBtn, styles.editBtn]}
          accessibilityLabel="Boy fiyatları"
          onPress={() => {
            setPriceFish(item);
            setGrade("Satış");
            setPrice(String(item.gradePrices?.["Satış"] ?? ""));
            setPriceError("");
          }}
        >
          <Icon name="dollar-sign" size={16} color={colors.primary.main} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.editBtn]}
          onPress={() => onOpenEdit(item)}
          activeOpacity={0.7}
        >
          <Icon name="edit-2" size={16} color={colors.primary.main} />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.actionBtn, styles.deleteBtn]}
          onPress={() => handleDelete(item, (i) => i.name as string)}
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
        <Text style={styles.headerCount}>{filteredData.length} balık türü</Text>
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
          keyExtractor={(item) => item.id!}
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
              <Icon name="list" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? "Sonuç bulunamadı"
                  : "Henüz balık türü yok"}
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
          <Text style={styles.filterLabel}>Balık Adı</Text>
          <TextInput
            style={styles.filterInput}
            value={draftName}
            onChangeText={setDraftName}
            placeholder="Balık adı ile filtrele..."
            placeholderTextColor={colors.neutral[500]}
            returnKeyType="done"
          />
        </View>

        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Kategori</Text>
          <View style={styles.selectList}>
            <TouchableOpacity
              style={[
                styles.selectOption,
                !draftCategoryId && styles.selectOptionActive,
              ]}
              onPress={() => setDraftCategoryId("")}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.selectOptionText,
                  !draftCategoryId && styles.selectOptionTextActive,
                ]}
              >
                Tümü
              </Text>
            </TouchableOpacity>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.selectOption,
                  draftCategoryId === cat.id && styles.selectOptionActive,
                ]}
                onPress={() => setDraftCategoryId(cat.id ?? "")}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.selectOptionText,
                    draftCategoryId === cat.id && styles.selectOptionTextActive,
                  ]}
                >
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </FilterSheet>

      {/* Bottom Sheet */}
      <BottomSheet
        visible={modalVisible}
        onClose={closeModal}
        title={editingItem ? "Balık Türü Düzenle" : "Yeni Balık Türü"}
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
                {editingItem ? "Güncelle" : "Kaydet"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </BottomSheet>
      {priceFish && (
        <Dialog
          title={priceFish.name + " · Boy fiyatları"}
          busy={priceBusy}
          onClose={() => setPriceFish(undefined)}
        >
          <Choice
            label="Boy"
            value={grade}
            options={grades.map((g) => ({ id: g, name: gradeLabel(g) }))}
            onChange={(g) => {
              setGrade(g);
              setPrice(String(priceFish.gradePrices?.[g] ?? ""));
            }}
          />
          <Field
            label="Birim satış fiyatı"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
          {!!priceError && <Text style={ui.error}>{priceError}</Text>}
          <Btn
            label="Kaydet"
            disabled={priceBusy}
            onPress={async () => {
              if (!priceFish.id) return;
              setPriceBusy(true);
              try {
                await fishService.updateGradePrice(
                  priceFish.id,
                  grade,
                  parseNumber(price),
                );
                setPriceFish(undefined);
                await load();
              } catch (e) {
                setPriceError(errorMessage(e));
              } finally {
                setPriceBusy(false);
              }
            }}
          />
        </Dialog>
      )}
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
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.common.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[300],
  },
  headerCount: {
    fontSize: 13,
    color: colors.neutral[500],
    fontWeight: "500",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  addButton: {
    backgroundColor: colors.primary.main,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  addButtonInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm - 2,
  },
  addButtonText: {
    color: colors.common.white,
    fontWeight: "600",
    fontSize: 14,
  },
  filterField: {
    marginBottom: spacing.lg,
  },
  filterLabel: {
    fontSize: 13,
    fontWeight: "600",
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
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm - 2,
  },
  selectOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm - 1,
    borderRadius: borderRadius.xxl,
    borderWidth: 1,
    borderColor: colors.grey[300],
    backgroundColor: colors.common.white,
  },
  selectOptionActive: {
    borderColor: colors.primary.main,
    backgroundColor: colors.primary[200],
  },
  selectOptionText: {
    fontSize: 13,
    fontWeight: "500",
    color: colors.neutral[700],
  },
  selectOptionTextActive: {
    color: colors.primary.main,
    fontWeight: "600",
  },
  list: {
    padding: spacing.md,
  },
  separator: {
    height: spacing.sm,
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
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
    fontWeight: "600",
    color: colors.dark[900],
  },
  cardMeta: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 2,
    marginBottom: spacing.sm - 2,
  },
  cardBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.xs,
  },
  badge: {
    backgroundColor: colors.primary[200],
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "500",
    color: colors.dark[800],
  },
  cardActions: {
    flexDirection: "row",
    gap: spacing.sm - 2,
    marginLeft: spacing.sm,
  },
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.md,
    alignItems: "center",
    justifyContent: "center",
  },
  editBtn: {
    backgroundColor: colors.primary[200],
  },
  deleteBtn: {
    backgroundColor: colors.error[200],
  },
  empty: {
    alignItems: "center",
    marginTop: 80,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: 15,
    color: colors.neutral[500],
  },
  modalButtons: {
    flexDirection: "row",
    gap: spacing.lg - 6,
    marginTop: spacing.sm,
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: borderRadius.lg,
    alignItems: "center",
  },
  cancelBtn: {
    backgroundColor: colors.grey[200],
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.dark[700],
  },
  saveBtn: {
    backgroundColor: colors.primary.main,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: colors.common.white,
  },
});
