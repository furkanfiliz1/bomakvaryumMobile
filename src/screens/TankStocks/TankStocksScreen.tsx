import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import BottomSheet from '../../components/BottomSheet';
import FilterSheet, { FilterButton } from '../../components/FilterSheet';
import Icon from '../../components/Icon';
import { SkeletonList } from '../../components/Skeleton';
import { useNotice } from '../../components/Notice';

import { tankService } from '../../services/tankService';
import { fishService } from '../../services/fishService';

import { Tank, TankStock } from '../../types/tank';
import { Fish, FishCategory } from '../../types/fish';

import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

// ─── Helpers ────────────────────────────────────────────────

function formatCurrency(n: number | undefined | null): string {
  const v = n ?? 0;
  return `₺${v
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

const SIZE_LABELS: Record<string, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
};

const SIZE_OPTIONS: { value: 'small' | 'medium' | 'large'; label: string }[] = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

// ─── Types ──────────────────────────────────────────────────

interface GroupedTankData {
  tankId: string;
  tankName: string;
  tankCode: string;
  stocks: TankStock[];
  totalFish: number;
  totalTypes: number;
  totalCost: number;
  totalDeathCount: number;
  totalDeathLoss: number;
}

// ═══════════════════════════════════════════════════════════════
// Component
// ═══════════════════════════════════════════════════════════════

export default function TankStocksScreen() {
  const notice = useNotice();

  // ── Data state ────────────────────────────────────────────
  const [tanks, setTanks] = useState<Tank[]>([]);
  const [tankStocks, setTankStocks] = useState<TankStock[]>([]);
  const [categories, setCategories] = useState<FishCategory[]>([]);
  const [fishes, setFishes] = useState<Fish[]>([]);

  // ── UI state ──────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedTankId, setExpandedTankId] = useState<string | null>(null);

  // ── Filter state ──────────────────────────────────────────
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [draftTankId, setDraftTankId] = useState('');
  const [draftCategoryId, setDraftCategoryId] = useState('');
  const [appliedTankId, setAppliedTankId] = useState('');
  const [appliedCategoryId, setAppliedCategoryId] = useState('');

  const activeFilterCount =
    (appliedTankId ? 1 : 0) + (appliedCategoryId ? 1 : 0);

  // ── Add stock state ───────────────────────────────────────
  const [addSheetVisible, setAddSheetVisible] = useState(false);
  const [formTankId, setFormTankId] = useState('');
  const [formCategoryId, setFormCategoryId] = useState('');
  const [formFishId, setFormFishId] = useState('');
  const [formSize, setFormSize] = useState<'small' | 'medium' | 'large'>(
    'medium',
  );
  const [formQuantity, setFormQuantity] = useState('');
  const [formEstimatedPrice, setFormEstimatedPrice] = useState('');
  const [saving, setSaving] = useState(false);

  // ── Edit stock state ──────────────────────────────────────
  const [editSheetVisible, setEditSheetVisible] = useState(false);
  const [editingStock, setEditingStock] = useState<TankStock | null>(null);
  const [editQuantity, setEditQuantity] = useState('');
  const [editUnitCost, setEditUnitCost] = useState('');
  const [editEstimatedPrice, setEditEstimatedPrice] = useState('');
  const [_editDeathCount, setEditDeathCount] = useState('');
  const [editNewDeaths, setEditNewDeaths] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // ─── Data loading ─────────────────────────────────────────

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    try {
      const results = await Promise.allSettled([
        tankService.getAllTanks(),
        tankService.getAllTankStocks(),
        fishService.getAllFishes(),
        fishService.getAllCategories(),
      ]);

      const [tanksResult, stocksResult, fishesResult, categoriesResult] =
        results;

      if (tanksResult.status === 'fulfilled') {
        setTanks(tanksResult.value);
      } else {
        console.error('Tanks load error:', tanksResult.reason);
      }

      if (stocksResult.status === 'fulfilled') {
        setTankStocks(stocksResult.value);
      } else {
        console.error('Stocks load error:', stocksResult.reason);
      }

      if (fishesResult.status === 'fulfilled') {
        setFishes(fishesResult.value);
      } else {
        console.error('Fishes load error:', fishesResult.reason);
      }

      if (categoriesResult.status === 'fulfilled') {
        setCategories(categoriesResult.value);
      } else {
        console.error('Categories load error:', categoriesResult.reason);
      }

      const failedCount = results.filter(r => r.status === 'rejected').length;
      if (failedCount > 0) {
        console.warn(`${failedCount} of 4 data sources failed to load`);
      }
    } catch (err) {
      console.error('Error loading tank stocks data:', err);
      Alert.alert('Hata', 'Veriler yüklenirken hata oluştu');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const onRefresh = () => {
    setRefreshing(true);
    loadData(true);
  };

  // ─── Computed: grouped stocks ─────────────────────────────

  const groupedTanks = useMemo<GroupedTankData[]>(() => {
    let filteredStocks = [...tankStocks];

    if (appliedTankId) {
      filteredStocks = filteredStocks.filter(s => s.tankId === appliedTankId);
    }

    if (appliedCategoryId) {
      filteredStocks = filteredStocks.filter(s => {
        const fish = fishes.find(f => f.id === s.fishTypeId);
        return fish?.categoryId === appliedCategoryId;
      });
    }

    // Group by tank
    const tankMap: Record<string, TankStock[]> = {};
    filteredStocks.forEach(stock => {
      if (!tankMap[stock.tankId]) {
        tankMap[stock.tankId] = [];
      }
      tankMap[stock.tankId].push(stock);
    });

    return Object.entries(tankMap)
      .map(([tankId, stocks]) => {
        const tank = tanks.find(t => t.id === tankId);
        const totalFish = stocks.reduce((sum, s) => sum + s.quantity, 0);
        const totalCost = stocks.reduce(
          (sum, s) => sum + (s.totalCost || 0),
          0,
        );
        const totalDeathCount = stocks.reduce(
          (sum, s) => sum + (s.deathCount || 0),
          0,
        );
        const totalDeathLoss = stocks.reduce(
          (sum, s) => sum + (s.totalDeathLoss || 0),
          0,
        );

        return {
          tankId,
          tankName: tank?.name || 'Bilinmeyen Tank',
          tankCode: tank?.code || '',
          stocks,
          totalFish,
          totalTypes: stocks.length,
          totalCost,
          totalDeathCount,
          totalDeathLoss,
        };
      })
      .sort((a, b) => a.tankName.localeCompare(b.tankName));
  }, [tankStocks, tanks, fishes, appliedTankId, appliedCategoryId]);

  // ─── Statistics ───────────────────────────────────────────

  const statistics = useMemo(() => {
    const totalTanks = new Set(groupedTanks.map(g => g.tankId)).size;
    const totalFishCount = groupedTanks.reduce(
      (sum, g) => sum + g.totalFish,
      0,
    );
    const totalTypes = groupedTanks.reduce((sum, g) => sum + g.totalTypes, 0);
    const totalCostValue = groupedTanks.reduce(
      (sum, g) => sum + g.totalCost,
      0,
    );
    const totalDeaths = groupedTanks.reduce(
      (sum, g) => sum + g.totalDeathCount,
      0,
    );
    const totalDeathLoss = groupedTanks.reduce(
      (sum, g) => sum + g.totalDeathLoss,
      0,
    );
    const totalEstimatedValue = groupedTanks.reduce(
      (sum, g) =>
        sum +
        g.stocks.reduce(
          (s, stock) => s + (stock.estimatedPrice || 0) * stock.quantity,
          0,
        ),
      0,
    );

    return {
      totalTanks,
      totalFishCount,
      totalTypes,
      totalCostValue,
      totalDeaths,
      totalDeathLoss,
      totalEstimatedValue,
    };
  }, [groupedTanks]);

  // ─── Filter handlers ─────────────────────────────────────

  const handleApplyFilter = () => {
    setAppliedTankId(draftTankId);
    setAppliedCategoryId(draftCategoryId);
  };

  const handleClearFilter = () => {
    setDraftTankId('');
    setDraftCategoryId('');
    setAppliedTankId('');
    setAppliedCategoryId('');
  };

  const openFilterSheet = () => {
    setDraftTankId(appliedTankId);
    setDraftCategoryId(appliedCategoryId);
    setFilterSheetVisible(true);
  };

  // ─── Add Stock handlers ───────────────────────────────────

  const resetAddForm = () => {
    setFormTankId('');
    setFormCategoryId('');
    setFormFishId('');
    setFormSize('medium');
    setFormQuantity('');
    setFormEstimatedPrice('');
  };

  const handleOpenAddSheet = () => {
    resetAddForm();
    setAddSheetVisible(true);
  };

  const formFilteredFishes = useMemo(() => {
    if (!formCategoryId) {
      return [];
    }
    return fishes.filter(fish => fish.categoryId === formCategoryId);
  }, [formCategoryId, fishes]);

  // Auto-set estimated price when fish is selected
  useEffect(() => {
    if (formFishId) {
      const selectedFish = fishes.find(f => f.id === formFishId);
      if (selectedFish?.unitPrice) {
        setFormEstimatedPrice(String(selectedFish.unitPrice));
      }
    }
  }, [formFishId, fishes]);

  const handleSaveNewStock = async () => {
    if (!formTankId) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Tank seçiniz',
        buttonTitle: 'Tamam',
      });
      return;
    }
    if (!formFishId) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Balık türü seçiniz',
        buttonTitle: 'Tamam',
      });
      return;
    }
    const qty = Number(formQuantity) || 0;
    if (qty < 1) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Miktar en az 1 olmalı',
        buttonTitle: 'Tamam',
      });
      return;
    }

    try {
      setSaving(true);
      const tank = tanks.find(t => t.id === formTankId);
      const fish = fishes.find(f => f.id === formFishId);
      const category = categories.find(c => c.id === formCategoryId);

      if (!tank || !fish) {
        throw new Error('Tank veya balık bulunamadı');
      }

      await tankService.setTankStock(
        tank.id!,
        tank.name,
        fish.id!,
        fish.name,
        category?.name || '',
        qty,
        0,
        0,
        formSize,
        Number(formEstimatedPrice) || 0,
      );

      notice({
        type: 'dialog',
        variant: 'success',
        title: 'Başarılı',
        message: 'Stok eklendi',
        buttonTitle: 'Tamam',
      });

      setAddSheetVisible(false);
      resetAddForm();
      loadData(true);
    } catch (err) {
      console.error('Error adding stock:', err);
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message:
          err instanceof Error ? err.message : 'Stok eklenirken hata oluştu',
        buttonTitle: 'Tamam',
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── Edit Stock handlers ──────────────────────────────────

  const handleOpenEditSheet = (stock: TankStock) => {
    setEditingStock(stock);
    setEditQuantity(String(stock.quantity));
    setEditUnitCost(String(stock.unitCost || 0));
    setEditEstimatedPrice(String(stock.estimatedPrice || 0));
    setEditDeathCount(String(stock.deathCount || 0));
    setEditNewDeaths('0');
    setEditSheetVisible(true);
  };

  const handleSaveEditStock = async () => {
    if (!editingStock) {
      return;
    }

    const newQty = Number(editQuantity) || 0;
    const newDeaths = Number(editNewDeaths) || 0;
    const totalDeaths = (editingStock.deathCount || 0) + newDeaths;
    const finalQuantity = newQty - newDeaths;

    if (finalQuantity < 0) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Ölüm sayısı miktardan fazla olamaz',
        buttonTitle: 'Tamam',
      });
      return;
    }

    try {
      setSavingEdit(true);

      await tankService.setTankStock(
        editingStock.tankId,
        editingStock.tankName || '',
        editingStock.fishTypeId,
        editingStock.fishTypeName || '',
        editingStock.categoryName || '',
        finalQuantity,
        Number(editUnitCost) || 0,
        totalDeaths,
        editingStock.size || 'medium',
        Number(editEstimatedPrice) || 0,
      );

      notice({
        type: 'dialog',
        variant: 'success',
        title: 'Başarılı',
        message: 'Stok güncellendi',
        buttonTitle: 'Tamam',
      });

      setEditSheetVisible(false);
      setEditingStock(null);
      loadData(true);
    } catch (err) {
      console.error('Error updating stock:', err);
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message:
          err instanceof Error
            ? err.message
            : 'Stok güncellenirken hata oluştu',
        buttonTitle: 'Tamam',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  // ─── Delete Stock handler ─────────────────────────────────

  const handleDeleteStock = (stock: TankStock) => {
    notice({
      type: 'confirm',
      variant: 'warning',
      catchOnCancel: true,
      title: 'Stok Kaydını Sil',
      message: `${stock.tankName} - ${stock.fishTypeName} (${
        SIZE_LABELS[stock.size || 'medium']
      }) stok kaydını silmek istediğinize emin misiniz?`,
      buttonTitle: 'Sil',
      cancelTitle: 'İptal',
    })
      .then(async () => {
        try {
          await tankService.deleteTankStock(stock.id!);
          notice({
            type: 'dialog',
            variant: 'success',
            title: 'Başarılı',
            message: 'Stok kaydı silindi',
            buttonTitle: 'Tamam',
          });
          loadData(true);
        } catch (err) {
          console.error('Delete error:', err);
          notice({
            type: 'dialog',
            variant: 'error',
            title: 'Hata',
            message: 'Stok kaydı silinirken hata oluştu',
            buttonTitle: 'Tamam',
          });
        }
      })
      .catch(() => {});
  };

  // ─── Render chip selector ─────────────────────────────────

  const renderChipSelector = (
    items: { id: string; label: string }[],
    selectedId: string,
    onSelect: (id: string) => void,
    allLabel = 'Tümü',
  ) => (
    <View style={styles.selectList}>
      <TouchableOpacity
        style={[styles.selectOption, !selectedId && styles.selectOptionActive]}
        onPress={() => onSelect('')}
      >
        <Text
          style={[
            styles.selectOptionText,
            !selectedId && styles.selectOptionTextActive,
          ]}
        >
          {allLabel}
        </Text>
      </TouchableOpacity>
      {items.map(item => (
        <TouchableOpacity
          key={item.id}
          style={[
            styles.selectOption,
            selectedId === item.id && styles.selectOptionActive,
          ]}
          onPress={() => onSelect(item.id)}
        >
          <Text
            style={[
              styles.selectOptionText,
              selectedId === item.id && styles.selectOptionTextActive,
            ]}
          >
            {item.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  // ─── Render: Tank Card ────────────────────────────────────

  const renderTankItem = ({ item }: { item: GroupedTankData }) => {
    const isExpanded = expandedTankId === item.tankId;

    return (
      <View style={styles.card}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setExpandedTankId(isExpanded ? null : item.tankId)}
        >
          {/* Tank Header */}
          <View style={styles.cardRow}>
            <View style={styles.cardRowLeft}>
              <View style={styles.tankNameRow}>
                <Icon name="package" size={16} color={colors.primary.main} />
                <Text style={styles.cardTankName}>{item.tankName}</Text>
                {item.tankCode ? (
                  <View style={styles.codeChip}>
                    <Text style={styles.codeChipText}>{item.tankCode}</Text>
                  </View>
                ) : null}
              </View>
              <Text style={styles.cardMeta}>
                {item.totalTypes} tür • {item.totalFish} adet balık
              </Text>
            </View>
            <View style={styles.cardRowRight}>
              <Icon
                name={isExpanded ? 'chevron-down' : 'chevron-down'}
                size={18}
                color={colors.neutral[500]}
              />
            </View>
          </View>

          {/* Summary */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Toplam Maliyet</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(item.totalCost)}
              </Text>
            </View>
            {item.totalDeathCount > 0 && (
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Ölüm</Text>
                <Text
                  style={[styles.summaryValue, { color: colors.error[700] }]}
                >
                  {item.totalDeathCount} adet
                </Text>
              </View>
            )}
            {item.totalDeathLoss > 0 && (
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Ölüm Zararı</Text>
                <Text
                  style={[styles.summaryValue, { color: colors.error[700] }]}
                >
                  {formatCurrency(item.totalDeathLoss)}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

        {/* Expanded: Stock details */}
        {isExpanded && (
          <View style={styles.expandedSection}>
            <View style={styles.divider} />
            <Text style={styles.sectionTitle}>
              Stok Detayları ({item.stocks.length}):
            </Text>
            {item.stocks.map(stock => (
              <View key={stock.id} style={styles.stockCard}>
                <View style={styles.stockCardHeader}>
                  <View style={styles.stockCardHeaderLeft}>
                    <Text style={styles.stockFishName}>
                      {stock.fishTypeName || 'Bilinmeyen'}
                    </Text>
                    <View style={styles.stockChipsRow}>
                      {stock.categoryName ? (
                        <View style={styles.categoryChip}>
                          <Text style={styles.categoryChipText}>
                            {stock.categoryName}
                          </Text>
                        </View>
                      ) : null}
                      <View style={styles.sizeChip}>
                        <Text style={styles.sizeChipText}>
                          {SIZE_LABELS[stock.size || 'medium']}
                        </Text>
                      </View>
                    </View>
                  </View>
                  <View style={styles.stockCardActions}>
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.editBtn]}
                      onPress={() => handleOpenEditSheet(stock)}
                      activeOpacity={0.7}
                    >
                      <Icon
                        name="edit-2"
                        size={14}
                        color={colors.primary.main}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.actionBtn, styles.deleteBtn]}
                      onPress={() => handleDeleteStock(stock)}
                      activeOpacity={0.7}
                    >
                      <Icon
                        name="trash-2"
                        size={14}
                        color={colors.error[700]}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={styles.stockDetailGrid}>
                  <View style={styles.stockDetailItem}>
                    <Text style={styles.stockDetailLabel}>Miktar</Text>
                    <Text
                      style={[styles.stockDetailValue, { fontWeight: '700' }]}
                    >
                      {stock.quantity} adet
                    </Text>
                  </View>
                  <View style={styles.stockDetailItem}>
                    <Text style={styles.stockDetailLabel}>Birim Maliyet</Text>
                    <Text style={styles.stockDetailValue}>
                      {(stock.unitCost || 0) === 0
                        ? 'Kendi Üretim'
                        : formatCurrency(stock.unitCost)}
                    </Text>
                  </View>
                  <View style={styles.stockDetailItem}>
                    <Text style={styles.stockDetailLabel}>Toplam Maliyet</Text>
                    <Text style={styles.stockDetailValue}>
                      {formatCurrency(stock.totalCost)}
                    </Text>
                  </View>
                  <View style={styles.stockDetailItem}>
                    <Text style={styles.stockDetailLabel}>Tah. Satış Fiy.</Text>
                    <Text
                      style={[
                        styles.stockDetailValue,
                        { color: colors.success[700] },
                      ]}
                    >
                      {(stock.estimatedPrice || 0) > 0
                        ? formatCurrency(stock.estimatedPrice)
                        : '-'}
                    </Text>
                  </View>
                  {(stock.deathCount || 0) > 0 && (
                    <>
                      <View style={styles.stockDetailItem}>
                        <Text style={styles.stockDetailLabel}>Ölüm</Text>
                        <Text
                          style={[
                            styles.stockDetailValue,
                            { color: colors.error[700] },
                          ]}
                        >
                          {stock.deathCount} adet
                        </Text>
                      </View>
                      <View style={styles.stockDetailItem}>
                        <Text style={styles.stockDetailLabel}>Ölüm Zararı</Text>
                        <Text
                          style={[
                            styles.stockDetailValue,
                            { color: colors.error[700] },
                          ]}
                        >
                          {formatCurrency(stock.totalDeathLoss)}
                        </Text>
                      </View>
                    </>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  // ─── Render ───────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      {/* 1. Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>
          {groupedTanks.length} tank • {statistics.totalFishCount} balık
        </Text>
        <View style={styles.headerActions}>
          <FilterButton
            onPress={openFilterSheet}
            activeCount={activeFilterCount}
          />
          <TouchableOpacity
            style={styles.addButton}
            onPress={handleOpenAddSheet}
            activeOpacity={0.8}
          >
            <Icon name="plus" size={16} color={colors.common.white} />
            <Text style={styles.addButtonText}>Yeni Stok</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. Statistics Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardPrimary]}>
            <Icon name="package" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>{statistics.totalTanks}</Text>
            <Text style={styles.statLabelWhite}>Tank</Text>
          </View>
          <View style={[styles.statCard, styles.statCardInfo]}>
            <Icon name="shopping-cart" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {statistics.totalFishCount}
            </Text>
            <Text style={styles.statLabelWhite}>Toplam Balık</Text>
          </View>
          <View style={[styles.statCard, styles.statCardWarning]}>
            <Icon name="list" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>{statistics.totalTypes}</Text>
            <Text style={styles.statLabelWhite}>Stok Türü</Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardSuccess]}>
            <Icon name="dollar-sign" size={16} color={colors.success[700]} />
            <Text style={styles.statValueDark}>
              {formatCurrency(statistics.totalCostValue)}
            </Text>
            <Text style={styles.statLabel}>Toplam Maliyet</Text>
          </View>
          <View style={[styles.statCard, styles.statCardSuccessAlt]}>
            <Icon name="trending-up" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {formatCurrency(statistics.totalEstimatedValue)}
            </Text>
            <Text style={styles.statLabelWhite}>Tahmini Değer</Text>
          </View>
        </View>
        {(statistics.totalDeaths > 0 || statistics.totalDeathLoss > 0) && (
          <View style={styles.statsRow}>
            <View style={[styles.statCard, styles.statCardError]}>
              <Icon
                name="alert-triangle"
                size={16}
                color={colors.common.white}
              />
              <Text style={styles.statValueWhite}>
                {statistics.totalDeaths} adet
              </Text>
              <Text style={styles.statLabelWhite}>Toplam Ölüm</Text>
            </View>
            <View style={[styles.statCard, styles.statCardErrorAlt]}>
              <Icon
                name="trending-down"
                size={16}
                color={colors.common.white}
              />
              <Text style={styles.statValueWhite}>
                {formatCurrency(statistics.totalDeathLoss)}
              </Text>
              <Text style={styles.statLabelWhite}>Ölüm Zararı</Text>
            </View>
          </View>
        )}
      </View>

      {/* 3. Tank List */}
      {loading ? (
        <SkeletonList count={5} />
      ) : (
        <FlatList
          data={groupedTanks}
          keyExtractor={item => item.tankId}
          renderItem={renderTankItem}
          contentContainerStyle={styles.list}
          ItemSeparatorComponent={Separator}
          keyboardDismissMode="on-drag"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={colors.primary.main}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <Icon name="package" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Filtreye uygun stok bulunamadı'
                  : 'Henüz stok kaydı bulunmuyor'}
              </Text>
            </View>
          }
        />
      )}

      {/* ══════════════════════════════════════════════════════ */}
      {/* 4. Filter Sheet                                        */}
      {/* ══════════════════════════════════════════════════════ */}
      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        onApply={handleApplyFilter}
        onClear={handleClearFilter}
      >
        {/* Tank */}
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Tank</Text>
          {renderChipSelector(
            tanks.map(t => ({
              id: t.id ?? '',
              label: `${t.name} (${t.code})`,
            })),
            draftTankId,
            setDraftTankId,
          )}
        </View>

        {/* Category */}
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Kategori</Text>
          {renderChipSelector(
            categories.map(c => ({ id: c.id ?? '', label: c.name })),
            draftCategoryId,
            setDraftCategoryId,
          )}
        </View>
      </FilterSheet>

      {/* ══════════════════════════════════════════════════════ */}
      {/* 5. Add Stock BottomSheet                               */}
      {/* ══════════════════════════════════════════════════════ */}
      <BottomSheet
        visible={addSheetVisible}
        onClose={() => {
          setAddSheetVisible(false);
          resetAddForm();
        }}
        title="Yeni Stok Ekle"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Tank */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Tank *</Text>
            <View style={styles.selectList}>
              {tanks.map(t => (
                <TouchableOpacity
                  key={t.id}
                  style={[
                    styles.selectOption,
                    formTankId === t.id && styles.selectOptionActive,
                  ]}
                  onPress={() => setFormTankId(t.id ?? '')}
                >
                  <Text
                    style={[
                      styles.selectOptionText,
                      formTankId === t.id && styles.selectOptionTextActive,
                    ]}
                  >
                    {t.name} ({t.code})
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Category */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Kategori *</Text>
            <View style={styles.selectList}>
              {categories.map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.selectOption,
                    formCategoryId === cat.id && styles.selectOptionActive,
                  ]}
                  onPress={() => {
                    setFormCategoryId(cat.id ?? '');
                    setFormFishId('');
                  }}
                >
                  <Text
                    style={[
                      styles.selectOptionText,
                      formCategoryId === cat.id &&
                        styles.selectOptionTextActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Fish Type */}
          {formCategoryId ? (
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Balık Türü *</Text>
              <View style={styles.selectList}>
                {formFilteredFishes.map(fish => (
                  <TouchableOpacity
                    key={fish.id}
                    style={[
                      styles.selectOption,
                      formFishId === fish.id && styles.selectOptionActive,
                    ]}
                    onPress={() => setFormFishId(fish.id ?? '')}
                  >
                    <Text
                      style={[
                        styles.selectOptionText,
                        formFishId === fish.id && styles.selectOptionTextActive,
                      ]}
                    >
                      {fish.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {formFilteredFishes.length === 0 && (
                <Text style={styles.noDataText}>
                  Bu kategoride balık bulunamadı
                </Text>
              )}
            </View>
          ) : null}

          {/* Size */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Balık Boyu *</Text>
            <View style={styles.selectList}>
              {SIZE_OPTIONS.map(opt => (
                <TouchableOpacity
                  key={opt.value}
                  style={[
                    styles.selectOption,
                    formSize === opt.value && styles.selectOptionActive,
                  ]}
                  onPress={() => setFormSize(opt.value)}
                >
                  <Text
                    style={[
                      styles.selectOptionText,
                      formSize === opt.value && styles.selectOptionTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Quantity */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Miktar *</Text>
            <TextInput
              style={styles.formInput}
              value={formQuantity}
              onChangeText={setFormQuantity}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.neutral[500]}
            />
          </View>

          {/* Estimated Price */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Tahmini Satış Fiyatı</Text>
            <TextInput
              style={styles.formInput}
              value={formEstimatedPrice}
              onChangeText={setFormEstimatedPrice}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.neutral[500]}
            />
          </View>

          {/* Save Button */}
          <TouchableOpacity
            style={[
              styles.saveBtn,
              (saving || !formTankId || !formFishId) && styles.saveBtnDisabled,
            ]}
            onPress={handleSaveNewStock}
            activeOpacity={0.8}
            disabled={saving || !formTankId || !formFishId}
          >
            <Text style={styles.saveBtnText}>
              {saving ? 'Kaydediliyor...' : 'Kaydet'}
            </Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </BottomSheet>

      {/* ══════════════════════════════════════════════════════ */}
      {/* 6. Edit Stock BottomSheet                              */}
      {/* ══════════════════════════════════════════════════════ */}
      <BottomSheet
        visible={editSheetVisible}
        onClose={() => {
          setEditSheetVisible(false);
          setEditingStock(null);
        }}
        title="Stok Düzenle"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {editingStock && (
            <>
              {/* Stock Info Summary */}
              <View style={styles.editInfoBox}>
                <View style={styles.editInfoRow}>
                  <Text style={styles.editInfoLabel}>Tank:</Text>
                  <Text style={styles.editInfoValue}>
                    {editingStock.tankName}
                  </Text>
                </View>
                <View style={styles.editInfoRow}>
                  <Text style={styles.editInfoLabel}>Balık:</Text>
                  <Text style={styles.editInfoValue}>
                    {editingStock.fishTypeName}
                  </Text>
                </View>
                <View style={styles.editInfoRow}>
                  <Text style={styles.editInfoLabel}>Kategori:</Text>
                  <Text style={styles.editInfoValue}>
                    {editingStock.categoryName || '-'}
                  </Text>
                </View>
                <View style={styles.editInfoRow}>
                  <Text style={styles.editInfoLabel}>Boy:</Text>
                  <Text style={styles.editInfoValue}>
                    {SIZE_LABELS[editingStock.size || 'medium']}
                  </Text>
                </View>
                <View style={styles.editInfoRow}>
                  <Text style={styles.editInfoLabel}>Mevcut Ölüm:</Text>
                  <Text
                    style={[
                      styles.editInfoValue,
                      (editingStock.deathCount || 0) > 0
                        ? { color: colors.error[700] }
                        : {},
                    ]}
                  >
                    {editingStock.deathCount || 0} adet
                  </Text>
                </View>
              </View>

              {/* Quantity */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Miktar *</Text>
                <TextInput
                  style={styles.formInput}
                  value={editQuantity}
                  onChangeText={setEditQuantity}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.neutral[500]}
                />
              </View>

              {/* Unit Cost */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Birim Maliyet</Text>
                <TextInput
                  style={styles.formInput}
                  value={editUnitCost}
                  onChangeText={setEditUnitCost}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.neutral[500]}
                />
              </View>

              {/* Estimated Price */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Tahmini Satış Fiyatı</Text>
                <TextInput
                  style={styles.formInput}
                  value={editEstimatedPrice}
                  onChangeText={setEditEstimatedPrice}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.neutral[500]}
                />
              </View>

              {/* New Deaths */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Yeni Ölüm Sayısı</Text>
                <TextInput
                  style={styles.formInput}
                  value={editNewDeaths}
                  onChangeText={setEditNewDeaths}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor={colors.neutral[500]}
                />
                {Number(editNewDeaths) > 0 && (
                  <Text style={styles.deathWarning}>
                    Toplam ölüm:{' '}
                    {(editingStock.deathCount || 0) + Number(editNewDeaths)} •
                    Son miktar: {Number(editQuantity) - Number(editNewDeaths)}{' '}
                    adet
                  </Text>
                )}
              </View>

              {/* Preview */}
              {Number(editQuantity) > 0 && (
                <View style={styles.editPreview}>
                  <View style={styles.editPreviewRow}>
                    <Text style={styles.editPreviewLabel}>Son Miktar:</Text>
                    <Text style={styles.editPreviewValue}>
                      {Math.max(
                        0,
                        Number(editQuantity) - Number(editNewDeaths || 0),
                      )}{' '}
                      adet
                    </Text>
                  </View>
                  <View style={styles.editPreviewRow}>
                    <Text style={styles.editPreviewLabel}>Toplam Maliyet:</Text>
                    <Text style={styles.editPreviewValueBold}>
                      {formatCurrency(
                        Math.max(
                          0,
                          Number(editQuantity) - Number(editNewDeaths || 0),
                        ) * Number(editUnitCost || 0),
                      )}
                    </Text>
                  </View>
                </View>
              )}

              {/* Save Button */}
              <TouchableOpacity
                style={[styles.saveBtn, savingEdit && styles.saveBtnDisabled]}
                onPress={handleSaveEditStock}
                activeOpacity={0.8}
                disabled={savingEdit}
              >
                <Text style={styles.saveBtnText}>
                  {savingEdit ? 'Kaydediliyor...' : 'Güncelle'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </KeyboardAvoidingView>
      </BottomSheet>
    </SafeAreaView>
  );
}

// ─── Sub-components ─────────────────────────────────────────

function Separator() {
  return <View style={styles.separator} />;
}

// ─── Styles ─────────────────────────────────────────────────

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.grey[100],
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
    fontSize: 14,
    fontWeight: '600',
    color: colors.dark[800],
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.primary.main,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    ...shadows.button,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.common.white,
  },

  /* Stats */
  statsContainer: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    borderRadius: borderRadius.lg,
    gap: spacing.xs,
  },
  statCardPrimary: { backgroundColor: colors.primary.main },
  statCardInfo: { backgroundColor: colors.info.dark },
  statCardWarning: { backgroundColor: colors.warning[700] },
  statCardSuccess: {
    backgroundColor: colors.success[200],
    borderWidth: 1,
    borderColor: colors.success[300],
  },
  statCardSuccessAlt: { backgroundColor: colors.success[700] },
  statCardError: { backgroundColor: colors.error[700] },
  statCardErrorAlt: { backgroundColor: colors.error[800] },
  statValueWhite: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.common.white,
  },
  statValueDark: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.dark[900],
  },
  statLabelWhite: {
    fontSize: 11,
    fontWeight: '500',
    color: 'rgba(255,255,255,0.85)',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.neutral[700],
  },

  /* List */
  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xxl,
  },
  separator: { height: spacing.sm },

  /* Card */
  card: {
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.lg,
    ...shadows.card,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardRowLeft: {
    flex: 1,
  },
  cardRowRight: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: spacing.sm,
  },
  tankNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  cardTankName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.dark[900],
  },
  codeChip: {
    backgroundColor: colors.primary[300],
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  codeChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary.main,
  },
  cardMeta: {
    fontSize: 13,
    color: colors.neutral[600],
    marginTop: 2,
  },

  /* Summary row */
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.grey[300],
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.neutral[600],
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[900],
  },

  /* Expanded */
  expandedSection: {
    marginTop: spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: colors.grey[300],
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.dark[900],
    marginBottom: spacing.md,
  },

  /* Stock Card (inside expanded) */
  stockCard: {
    backgroundColor: colors.grey[100],
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.grey[300],
  },
  stockCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  stockCardHeaderLeft: {
    flex: 1,
  },
  stockFishName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.dark[900],
    marginBottom: spacing.xs,
  },
  stockChipsRow: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  categoryChip: {
    backgroundColor: colors.primary[300],
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  categoryChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.primary[800],
  },
  sizeChip: {
    backgroundColor: colors.warning[200],
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.sm,
  },
  sizeChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.warning[900],
  },
  stockCardActions: {
    flexDirection: 'row',
    gap: spacing.xs + 2,
  },
  actionBtn: {
    width: 32,
    height: 32,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  editBtn: {
    backgroundColor: colors.primary[200],
    borderColor: colors.primary[300],
  },
  deleteBtn: {
    backgroundColor: colors.error[200],
    borderColor: colors.error[300],
  },
  stockDetailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  stockDetailItem: {
    width: '50%',
    paddingVertical: spacing.xs,
    paddingRight: spacing.sm,
  },
  stockDetailLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: colors.neutral[600],
    marginBottom: 1,
  },
  stockDetailValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[900],
  },

  /* Empty */
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 60,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: 14,
    color: colors.neutral[500],
    textAlign: 'center',
  },

  /* Filter */
  filterField: {
    marginBottom: spacing.lg,
  },
  filterLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.dark[900],
    marginBottom: spacing.sm,
  },

  /* Select List */
  selectList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  selectOption: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.xl,
    borderWidth: 1.5,
    borderColor: colors.grey[300],
    backgroundColor: colors.common.white,
  },
  selectOptionActive: {
    borderColor: colors.primary.main,
    backgroundColor: colors.primary[200],
  },
  selectOptionText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.neutral[700],
  },
  selectOptionTextActive: {
    color: colors.primary.main,
    fontWeight: '600',
  },

  /* Form */
  formField: {
    marginBottom: spacing.lg,
  },
  formLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.dark[900],
    marginBottom: spacing.sm,
  },
  formInput: {
    borderWidth: 1.5,
    borderColor: colors.grey[300],
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: Platform.OS === 'ios' ? spacing.md : spacing.sm,
    fontSize: 14,
    color: colors.dark[900],
    backgroundColor: colors.common.white,
  },
  noDataText: {
    fontSize: 13,
    color: colors.neutral[500],
    fontStyle: 'italic',
    marginTop: spacing.sm,
  },

  /* Save button */
  saveBtn: {
    backgroundColor: colors.primary.main,
    borderRadius: borderRadius.md,
    paddingVertical: spacing.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    ...shadows.button,
  },
  saveBtnDisabled: {
    backgroundColor: colors.neutral[400],
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.common.white,
  },

  /* Edit Info Box */
  editInfoBox: {
    backgroundColor: colors.grey[100],
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.grey[300],
  },
  editInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  editInfoLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.neutral[600],
  },
  editInfoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[900],
  },

  /* Death warning */
  deathWarning: {
    fontSize: 12,
    color: colors.error[700],
    fontWeight: '500',
    marginTop: spacing.xs,
  },

  /* Edit preview */
  editPreview: {
    backgroundColor: colors.primary[200],
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary[300],
  },
  editPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  editPreviewLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.neutral[700],
  },
  editPreviewValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[900],
  },
  editPreviewValueBold: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary.main,
  },
});
