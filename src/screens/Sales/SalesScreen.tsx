import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Timestamp } from 'firebase/firestore';

import BottomSheet from '../../components/BottomSheet';
import FilterSheet, { FilterButton } from '../../components/FilterSheet';
import Icon from '../../components/Icon';
import { SkeletonList } from '../../components/Skeleton';
import { useNotice } from '../../components/Notice';

import { salesService } from '../../services/salesService';
import { collectionService } from '../../services/collectionService';
import { customerService } from '../../services/customerService';
import { fishService } from '../../services/fishService';

import { Sale, SaleItem } from '../../types/sale';
import { Customer } from '../../types/customer';
import { Collection } from '../../types/collection';
import { Fish, FishCategory } from '../../types/fish';

import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

// ─── Helpers ────────────────────────────────────────────────

function toDate(val: unknown): Date | null {
  if (!val) {
    return null;
  }
  if (val instanceof Timestamp) {
    return val.toDate();
  }
  if (val instanceof Date) {
    return val;
  }
  if (typeof val === 'string' || typeof val === 'number') {
    return new Date(val);
  }
  if (typeof val === 'object' && 'toDate' in (val as Record<string, unknown>)) {
    return (val as Timestamp).toDate();
  }
  return null;
}

function formatDate(val: unknown): string {
  const d = toDate(val);
  if (!d || isNaN(d.getTime())) {
    return '-';
  }
  return d.toLocaleDateString('tr-TR');
}

function formatCurrency(n: number | undefined | null): string {
  const v = n ?? 0;
  return `₺${v
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

function todayStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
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

type SaleWithCollection = Sale & {
  totalCollected: number;
  saleRemainingAmount: number;
  hasCollections: boolean;
  isFullyCollected: boolean;
};

type TabKey = 'sales' | 'pending';

interface DraftItem {
  categoryId: string;
  fishId: string;
  size: 'small' | 'medium' | 'large';
  quantity: string;
  gift: string;
  unitPrice: string;
}

// ─── Component ──────────────────────────────────────────────

export default function SalesScreen() {
  const notice = useNotice();

  // ── Data state ────────────────────────────────────────────
  const [sales, setSales] = useState<Sale[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [categories, setCategories] = useState<FishCategory[]>([]);
  const [fishes, setFishes] = useState<Fish[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  // ── UI state ──────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [currentTab, setCurrentTab] = useState<TabKey>('sales');
  const [fishDetailsOpen, setFishDetailsOpen] = useState(false);

  // ── Filter state ──────────────────────────────────────────
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [draftCustomerId, setDraftCustomerId] = useState('');
  const [draftCategoryId, setDraftCategoryId] = useState('');
  const [draftFishId, setDraftFishId] = useState('');
  const [draftStartDate, setDraftStartDate] = useState('');
  const [draftEndDate, setDraftEndDate] = useState('');

  const [appliedCustomerId, setAppliedCustomerId] = useState('');
  const [appliedCategoryId, setAppliedCategoryId] = useState('');
  const [appliedFishId, setAppliedFishId] = useState('');
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [appliedEndDate, setAppliedEndDate] = useState('');

  const activeFilterCount =
    (appliedCustomerId ? 1 : 0) +
    (appliedCategoryId ? 1 : 0) +
    (appliedFishId ? 1 : 0) +
    (appliedStartDate ? 1 : 0) +
    (appliedEndDate ? 1 : 0);

  // ── Add/Edit sale state ───────────────────────────────────
  const [addSheetVisible, setAddSheetVisible] = useState(false);
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [formDate, setFormDate] = useState(todayStr());
  const [formCustomerId, setFormCustomerId] = useState('');
  const [formDiscount, setFormDiscount] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [saleItems, setSaleItems] = useState<SaleItem[]>([]);
  const [saving, setSaving] = useState(false);

  // ── Add item state ────────────────────────────────────────
  const [addItemSheetVisible, setAddItemSheetVisible] = useState(false);
  const [draftItem, setDraftItem] = useState<DraftItem>({
    categoryId: '',
    fishId: '',
    size: 'medium',
    quantity: '1',
    gift: '0',
    unitPrice: '0',
  });

  // ── Tahsilat (collection) state ───────────────────────────
  const [collectionSheetVisible, setCollectionSheetVisible] = useState(false);
  const [collectionSale, setCollectionSale] =
    useState<SaleWithCollection | null>(null);
  const [collectionAmount, setCollectionAmount] = useState('');
  const [collectionDate, setCollectionDate] = useState(todayStr());
  const [collectionNotes, setCollectionNotes] = useState('');
  const [savingCollection, setSavingCollection] = useState(false);

  // ─── Data loading ─────────────────────────────────────────

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    try {
      const results = await Promise.allSettled([
        salesService.getAll(),
        salesService.getAllCollections(),
        fishService.getAllFishes(),
        fishService.getAllCategories(),
        customerService.getAll(),
      ]);

      const [
        salesResult,
        collectionsResult,
        fishesResult,
        categoriesResult,
        customersResult,
      ] = results;

      if (salesResult.status === 'fulfilled') {
        setSales(salesResult.value);
      } else {
        console.error('Sales load error:', salesResult.reason);
      }

      if (collectionsResult.status === 'fulfilled') {
        setCollections(collectionsResult.value);
      } else {
        console.error('Collections load error:', collectionsResult.reason);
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

      if (customersResult.status === 'fulfilled') {
        setCustomers(customersResult.value);
      } else {
        console.error('Customers load error:', customersResult.reason);
      }

      const failedCount = results.filter(r => r.status === 'rejected').length;
      if (failedCount > 0) {
        console.warn(`${failedCount} of 5 data sources failed to load`);
      }
    } catch (err) {
      console.error('Error loading sales data:', err);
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

  // ─── Computed: salesWithCollections ────────────────────────

  const salesWithCollections = useMemo<SaleWithCollection[]>(() => {
    return sales.map(sale => {
      const saleCollections = collections.filter(c => c.saleId === sale.id);
      const totalCollected = saleCollections.reduce(
        (sum, c) => sum + (Number(c.collectedAmount) || 0),
        0,
      );
      const saleRemainingAmount = (sale.total || 0) - totalCollected;
      const hasCollections = saleCollections.length > 0;
      const isFullyCollected = saleRemainingAmount <= 0.01;
      return {
        ...sale,
        totalCollected,
        saleRemainingAmount,
        hasCollections,
        isFullyCollected,
      };
    });
  }, [sales, collections]);

  // ─── Filtering ────────────────────────────────────────────

  const filteredSales = useMemo<SaleWithCollection[]>(() => {
    let list = [...salesWithCollections];

    if (appliedCustomerId) {
      list = list.filter(s => s.customerId === appliedCustomerId);
    }

    if (appliedCategoryId) {
      list = list.filter(s =>
        s.items?.some(item => {
          const fish = fishes.find(f => f.id === item.fishId);
          return fish?.categoryId === appliedCategoryId;
        }),
      );
    }

    if (appliedFishId) {
      list = list.filter(s =>
        s.items?.some(item => item.fishId === appliedFishId),
      );
    }

    if (appliedStartDate) {
      const start = new Date(appliedStartDate);
      if (!isNaN(start.getTime())) {
        list = list.filter(s => {
          const d = toDate(s.date);
          return d ? d >= start : false;
        });
      }
    }

    if (appliedEndDate) {
      const end = new Date(appliedEndDate);
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        list = list.filter(s => {
          const d = toDate(s.date);
          return d ? d <= end : false;
        });
      }
    }

    return list;
  }, [
    salesWithCollections,
    appliedCustomerId,
    appliedCategoryId,
    appliedFishId,
    appliedStartDate,
    appliedEndDate,
    fishes,
  ]);

  // ─── Statistics ───────────────────────────────────────────

  const statistics = useMemo(() => {
    const fishTypeStats: Record<
      string,
      {
        fishName: string;
        totalQty: number;
        totalGift: number;
        totalAmount: number;
        categoryId: string;
        categoryName: string;
      }
    > = {};

    filteredSales.forEach(sale => {
      (sale.items ?? []).forEach(item => {
        const fishId = item.fishId;
        if (!fishTypeStats[fishId]) {
          const fish = fishes.find(f => f.id === fishId);
          const category = categories.find(c => c.id === fish?.categoryId);
          fishTypeStats[fishId] = {
            fishName: item.fishName || fish?.name || 'Bilinmeyen',
            totalQty: 0,
            totalGift: 0,
            totalAmount: 0,
            categoryId: fish?.categoryId || '',
            categoryName: item.categoryName || category?.name || 'Kategori Yok',
          };
        }
        fishTypeStats[fishId].totalQty += item.quantity || 0;
        fishTypeStats[fishId].totalGift += item.gift || 0;
        fishTypeStats[fishId].totalAmount += item.total || 0;
      });
    });

    const fishTypeArray = Object.entries(fishTypeStats)
      .map(([fishId, stats]) => ({ fishId, ...stats }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    // Group by category
    const categorizedFishTypes: Record<string, typeof fishTypeArray> = {};
    fishTypeArray.forEach(fishType => {
      const categoryKey = fishType.categoryId || 'uncategorized';
      if (!categorizedFishTypes[categoryKey]) {
        categorizedFishTypes[categoryKey] = [];
      }
      categorizedFishTypes[categoryKey].push(fishType);
    });

    const totalFishTypes = fishTypeArray.length;
    const totalQuantity = fishTypeArray.reduce(
      (sum, item) => sum + item.totalQty,
      0,
    );
    const totalGift = fishTypeArray.reduce(
      (sum, item) => sum + item.totalGift,
      0,
    );
    const totalAmount = filteredSales.reduce(
      (sum, s) => sum + (s.total || 0),
      0,
    );
    const totalDiscount = filteredSales.reduce(
      (sum, s) => sum + (s.discount || 0),
      0,
    );
    const totalCollected = filteredSales.reduce(
      (sum, s) => sum + s.totalCollected,
      0,
    );
    const totalRemaining = filteredSales.reduce(
      (sum, s) => sum + Math.max(0, s.saleRemainingAmount),
      0,
    );

    return {
      fishTypeArray,
      categorizedFishTypes,
      totalFishTypes,
      totalQuantity,
      totalGift,
      totalAmount,
      totalDiscount,
      totalCollected,
      totalRemaining,
    };
  }, [filteredSales, fishes, categories]);

  const pendingSales = useMemo(
    () => salesWithCollections.filter(s => s.saleRemainingAmount > 0.01),
    [salesWithCollections],
  );

  // ─── Filter handlers ─────────────────────────────────────

  const handleApplyFilter = () => {
    setAppliedCustomerId(draftCustomerId);
    setAppliedCategoryId(draftCategoryId);
    setAppliedFishId(draftFishId);
    setAppliedStartDate(draftStartDate);
    setAppliedEndDate(draftEndDate);
  };

  const handleClearFilter = () => {
    setDraftCustomerId('');
    setDraftCategoryId('');
    setDraftFishId('');
    setDraftStartDate('');
    setDraftEndDate('');
    setAppliedCustomerId('');
    setAppliedCategoryId('');
    setAppliedFishId('');
    setAppliedStartDate('');
    setAppliedEndDate('');
  };

  const openFilterSheet = () => {
    setDraftCustomerId(appliedCustomerId);
    setDraftCategoryId(appliedCategoryId);
    setDraftFishId(appliedFishId);
    setDraftStartDate(appliedStartDate);
    setDraftEndDate(appliedEndDate);
    setFilterSheetVisible(true);
  };

  // ─── Add/Edit Sale handlers ───────────────────────────────

  const resetForm = () => {
    setFormDate(todayStr());
    setFormCustomerId('');
    setFormDiscount('');
    setFormNotes('');
    setSaleItems([]);
    setEditingSaleId(null);
  };

  const handleOpenAddSheet = () => {
    resetForm();
    setAddSheetVisible(true);
  };

  const handleOpenEditSheet = (sale: SaleWithCollection) => {
    if (sale.hasCollections) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'İşlem Yapılamaz',
        message: 'Tahsilatı olan satışlar düzenlenemez.',
        buttonTitle: 'Tamam',
      });
      return;
    }

    const dateObj = toDate(sale.date);
    setFormDate(
      dateObj
        ? `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(
            2,
            '0',
          )}-${String(dateObj.getDate()).padStart(2, '0')}`
        : todayStr(),
    );
    setFormCustomerId(sale.customerId || '');
    setFormDiscount(sale.discount ? String(sale.discount) : '');
    setFormNotes(sale.notes || '');
    setSaleItems(sale.items || []);
    setEditingSaleId(sale.id || null);
    setAddSheetVisible(true);
  };

  const handleSaveSale = async () => {
    if (!formCustomerId) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Müşteri seçiniz',
        buttonTitle: 'Tamam',
      });
      return;
    }
    if (saleItems.length === 0) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'En az bir ürün eklemelisiniz',
        buttonTitle: 'Tamam',
      });
      return;
    }

    try {
      setSaving(true);
      const saleDate = new Date(formDate);
      const selectedCustomer = customers.find(c => c.id === formCustomerId);

      const subtotal = saleItems.reduce(
        (sum, item) => sum + (item.total || 0),
        0,
      );
      const discount = Number(formDiscount) || 0;
      const total = subtotal - discount;

      const saleData: Omit<Sale, 'id' | 'createdAt' | 'updatedAt'> = {
        customerId: formCustomerId,
        customerName: selectedCustomer?.name || '',
        date: Timestamp.fromDate(saleDate),
        items: saleItems,
        subtotal,
        discount,
        total,
        notes: formNotes || '',
      };

      if (editingSaleId) {
        await salesService.update(editingSaleId, saleData);
        notice({
          type: 'dialog',
          variant: 'success',
          title: 'Başarılı',
          message: 'Satış güncellendi',
          buttonTitle: 'Tamam',
        });
      } else {
        await salesService.add(saleData);
        notice({
          type: 'dialog',
          variant: 'success',
          title: 'Başarılı',
          message: 'Satış eklendi',
          buttonTitle: 'Tamam',
        });
      }

      setAddSheetVisible(false);
      resetForm();
      loadData(true);
    } catch (err) {
      console.error('Error saving sale:', err);
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: err instanceof Error ? err.message : 'Satış kaydedilirken hata oluştu',
        buttonTitle: 'Tamam',
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── Add Item handlers ────────────────────────────────────

  const resetDraftItem = () => {
    setDraftItem({
      categoryId: '',
      fishId: '',
      size: 'medium',
      quantity: '1',
      gift: '0',
      unitPrice: '0',
    });
  };

  const handleOpenAddItem = () => {
    resetDraftItem();
    setAddItemSheetVisible(true);
  };

  const handleConfirmAddItem = () => {
    if (!draftItem.categoryId) {
      Alert.alert('Hata', 'Kategori seçiniz');
      return;
    }
    if (!draftItem.fishId) {
      Alert.alert('Hata', 'Balık türü seçiniz');
      return;
    }
    const quantity = Number(draftItem.quantity) || 0;
    const gift = Number(draftItem.gift) || 0;
    const unitPrice = Number(draftItem.unitPrice) || 0;
    if (quantity < 1) {
      Alert.alert('Hata', 'Miktar en az 1 olmalı');
      return;
    }

    const fish = fishes.find(f => f.id === draftItem.fishId);
    const category = categories.find(c => c.id === draftItem.categoryId);
    const soldQuantity = quantity - gift;
    const total = soldQuantity * unitPrice;

    const newItem: SaleItem = {
      fishId: draftItem.fishId,
      fishName: fish?.name || '',
      categoryName: category?.name || '',
      size: draftItem.size,
      quantity,
      gift,
      mortality: 0,
      soldQuantity: soldQuantity > 0 ? soldQuantity : 0,
      unitPrice,
      total: total > 0 ? total : 0,
    };

    setSaleItems(prev => [...prev, newItem]);
    setAddItemSheetVisible(false);
    resetDraftItem();
  };

  const handleRemoveItem = (index: number) => {
    setSaleItems(prev => prev.filter((_, i) => i !== index));
  };

  // ─── Delete handler ───────────────────────────────────────

  const handleDeleteSale = (sale: SaleWithCollection) => {
    if (sale.hasCollections) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'İşlem Yapılamaz',
        message: 'Tahsilatı olan satışlar silinemez.',
        buttonTitle: 'Tamam',
      });
      return;
    }

    notice({
      type: 'confirm',
      variant: 'warning',
      catchOnCancel: true,
      title: 'Satışı Sil',
      message: `${sale.customerName} - ${formatDate(
        sale.date,
      )} tarihli satışı silmek istediğinize emin misiniz?`,
      buttonTitle: 'Sil',
      cancelTitle: 'İptal',
    })
      .then(async () => {
        try {
          await salesService.delete(sale.id!);
          notice({
            type: 'dialog',
            variant: 'success',
            title: 'Başarılı',
            message: 'Satış silindi',
            buttonTitle: 'Tamam',
          });
          loadData(true);
        } catch (err) {
          console.error('Delete error:', err);
          notice({
            type: 'dialog',
            variant: 'error',
            title: 'Hata',
            message: 'Satış silinirken hata oluştu',
            buttonTitle: 'Tamam',
          });
        }
      })
      .catch(() => {});
  };

  // ─── Tahsilat (collection) handlers ───────────────────────

  const handleOpenCollectionSheet = (sale: SaleWithCollection) => {
    setCollectionSale(sale);
    setCollectionAmount('');
    setCollectionDate(todayStr());
    setCollectionNotes('');
    setCollectionSheetVisible(true);
  };

  const handleSaveCollection = async () => {
    if (!collectionSale) {
      return;
    }

    const amount = Number(collectionAmount) || 0;
    if (amount <= 0) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: "Tahsilat tutarı 0'dan büyük olmalıdır",
        buttonTitle: 'Tamam',
      });
      return;
    }

    if (amount > collectionSale.saleRemainingAmount + 0.01) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: `Tahsilat tutarı kalan tutardan (${formatCurrency(
          collectionSale.saleRemainingAmount,
        )}) büyük olamaz`,
        buttonTitle: 'Tamam',
      });
      return;
    }

    try {
      setSavingCollection(true);

      await collectionService.addCollection({
        saleId: collectionSale.id!,
        customerId: collectionSale.customerId,
        customerName: collectionSale.customerName,
        saleTotal: collectionSale.total,
        collectedAmount: amount,
        date: new Date(collectionDate),
        notes: collectionNotes,
      });

      notice({
        type: 'dialog',
        variant: 'success',
        title: 'Başarılı',
        message: `${formatCurrency(amount)} tahsil edildi`,
        buttonTitle: 'Tamam',
      });

      setCollectionSheetVisible(false);
      setCollectionSale(null);
      loadData(true);
    } catch (err) {
      console.error('Collection save error:', err);
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Tahsilat kaydedilirken hata oluştu',
        buttonTitle: 'Tamam',
      });
    } finally {
      setSavingCollection(false);
    }
  };

  // ─── Fish selection auto-price ────────────────────────────

  useEffect(() => {
    if (draftItem.fishId) {
      const selectedFish = fishes.find(f => f.id === draftItem.fishId);
      if (selectedFish && selectedFish.unitPrice) {
        setDraftItem(prev => ({
          ...prev,
          unitPrice: String(selectedFish.unitPrice),
        }));
      }
    }
  }, [draftItem.fishId, fishes]);

  // ─── Filtered fishes based on draft selections ────────────

  const formFilteredFishes = useMemo(() => {
    if (!draftItem.categoryId) {
      return [];
    }
    return fishes.filter(fish => fish.categoryId === draftItem.categoryId);
  }, [draftItem.categoryId, fishes]);

  // ─── Form totals ──────────────────────────────────────────

  const formSubtotal = saleItems.reduce(
    (sum, item) => sum + (item.total || 0),
    0,
  );
  const formDiscountNum = Number(formDiscount) || 0;
  const formTotal = formSubtotal - formDiscountNum;

  // ─── renderItem: Satışlar Tab ─────────────────────────────

  const renderSaleItem = ({ item }: { item: SaleWithCollection }) => {
    const isExpanded = expandedId === item.id;

    return (
      <View style={styles.card}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setExpandedId(isExpanded ? null : item.id ?? null)}
        >
          <View style={styles.cardRow}>
            <View style={styles.cardRowLeft}>
              <Text style={styles.cardCustomer}>
                {item.customerName || 'Bilinmeyen Müşteri'}
              </Text>
              <Text style={styles.cardDate}>
                Tarih: {formatDate(item.date)}
              </Text>
              <Text style={styles.cardMeta}>
                Ürün Sayısı: {item.items?.length || 0}
              </Text>
              {item.hasCollections && (
                <Text style={styles.cardCollectionSummary}>
                  Tahsil Edilen: {formatCurrency(item.totalCollected)} | Kalan:{' '}
                  {formatCurrency(item.saleRemainingAmount)}
                </Text>
              )}
            </View>
            <View style={styles.cardRowRight}>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  styles.editBtn,
                  item.hasCollections && styles.actionBtnDisabled,
                ]}
                onPress={() => handleOpenEditSheet(item)}
                activeOpacity={0.7}
                disabled={item.hasCollections}
              >
                <Icon
                  name="edit-2"
                  size={16}
                  color={
                    item.hasCollections
                      ? colors.neutral[400]
                      : colors.primary.main
                  }
                />
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.actionBtn,
                  styles.deleteBtn,
                  item.hasCollections && styles.actionBtnDisabled,
                ]}
                onPress={() => handleDeleteSale(item)}
                activeOpacity={0.7}
                disabled={item.hasCollections}
              >
                <Icon
                  name="trash-2"
                  size={16}
                  color={
                    item.hasCollections
                      ? colors.neutral[400]
                      : colors.error[700]
                  }
                />
              </TouchableOpacity>
              <Icon
                name={isExpanded ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.neutral[500]}
              />
            </View>
          </View>

          {/* Financial summary */}
          <View style={styles.summaryRow}>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Ara Toplam</Text>
              <Text style={styles.summaryValue}>
                {formatCurrency(item.subtotal)}
              </Text>
            </View>
            {(item.discount ?? 0) > 0 && (
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>İndirim</Text>
                <Text
                  style={[styles.summaryValue, { color: colors.error[700] }]}
                >
                  -{formatCurrency(item.discount)}
                </Text>
              </View>
            )}
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Toplam</Text>
              <Text style={styles.summaryValueBold}>
                {formatCurrency(item.total)}
              </Text>
            </View>
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Toplam Kar</Text>
              <Text
                style={[
                  styles.summaryValue,
                  { color: colors.success[700], fontWeight: '700' },
                ]}
              >
                {(() => {
                  const totalProfit =
                    item.items?.reduce(
                      (sum, fi) => sum + (fi.profit || 0),
                      0,
                    ) || 0;
                  return totalProfit > 0 ? formatCurrency(totalProfit) : '-';
                })()}
              </Text>
            </View>
          </View>

          {/* Collection status */}
          <View style={styles.collectionRow}>
            <View
              style={[
                styles.statusChip,
                item.isFullyCollected
                  ? styles.statusChipPaid
                  : item.hasCollections
                  ? styles.statusChipPartial
                  : styles.statusChipPending,
              ]}
            >
              <Text
                style={[
                  styles.statusChipText,
                  item.isFullyCollected
                    ? styles.statusChipTextPaid
                    : item.hasCollections
                    ? styles.statusChipTextPartial
                    : styles.statusChipTextPending,
                ]}
              >
                {item.isFullyCollected
                  ? '✓ Tam Tahsilat'
                  : item.hasCollections
                  ? 'Kısmi Tahsilat'
                  : 'Tahsilat Bekleniyor'}
              </Text>
            </View>
            {!item.isFullyCollected && item.saleRemainingAmount > 0 && (
              <Text style={styles.remainingText}>
                Kalan: {formatCurrency(item.saleRemainingAmount)}
              </Text>
            )}
          </View>

          {/* Notes - shown without expand like web */}
          {item.notes ? (
            <View style={styles.notesRow}>
              <Icon name="file-text" size={13} color={colors.neutral[500]} />
              <Text style={styles.notesText}>{item.notes}</Text>
            </View>
          ) : null}
        </TouchableOpacity>

        {/* Expanded detail */}
        {isExpanded && (
          <View style={styles.expandedSection}>
            <View style={styles.divider} />

            {/* Collection info */}
            {item.hasCollections && (
              <View style={styles.collectionInfoBox}>
                <View style={styles.collectionInfoRow}>
                  <Text style={styles.collectionInfoLabel}>Tahsil Edilen:</Text>
                  <Text style={styles.collectionInfoValue}>
                    {formatCurrency(item.totalCollected)}
                  </Text>
                </View>
                <View style={styles.collectionInfoRow}>
                  <Text style={styles.collectionInfoLabel}>Kalan:</Text>
                  <Text
                    style={[
                      styles.collectionInfoValue,
                      { color: colors.warning[700] },
                    ]}
                  >
                    {formatCurrency(item.saleRemainingAmount)}
                  </Text>
                </View>
              </View>
            )}

            <Text style={styles.sectionTitle}>
              Satılan Balıklar ({item.items?.length || 0}):
            </Text>
            {(item.items ?? []).map((fi, idx) => (
              <View key={idx} style={styles.fishCard}>
                <View style={styles.fishCardHeader}>
                  <Text style={styles.fishName}>
                    {fi.fishName || 'Bilinmeyen Balık'}
                  </Text>
                  <View style={styles.categoryChip}>
                    <Text style={styles.categoryChipText}>
                      {fi.categoryName || '-'}
                    </Text>
                  </View>
                </View>
                <View style={styles.fishDetailGrid}>
                  <View style={styles.fishDetailItem}>
                    <Text style={styles.fishDetailLabel}>Boy</Text>
                    <Text style={styles.fishDetailValue}>
                      {SIZE_LABELS[fi.size || 'medium'] || 'Medium'}
                    </Text>
                  </View>
                  <View style={styles.fishDetailItem}>
                    <Text style={styles.fishDetailLabel}>Adet</Text>
                    <Text style={styles.fishDetailValue}>{fi.quantity}</Text>
                  </View>
                  <View style={styles.fishDetailItem}>
                    <Text style={styles.fishDetailLabel}>Hediye</Text>
                    <Text style={styles.fishDetailValue}>{fi.gift || 0}</Text>
                  </View>
                  {fi.tankId && fi.tankName ? (
                    <View style={styles.fishDetailItem}>
                      <Text style={styles.fishDetailLabel}>Tank</Text>
                      <Text style={styles.fishDetailValue}>{fi.tankName}</Text>
                    </View>
                  ) : null}
                  <View style={styles.fishDetailItem}>
                    <Text style={styles.fishDetailLabel}>Birim Fiyat</Text>
                    <Text style={styles.fishDetailValue}>
                      {formatCurrency(fi.unitPrice)}
                    </Text>
                  </View>
                  <View style={styles.fishDetailItem}>
                    <Text style={styles.fishDetailLabel}>Birim Maliyet</Text>
                    <Text
                      style={[
                        styles.fishDetailValue,
                        (fi.unitCost || 0) === 0
                          ? { color: colors.success[700] }
                          : {},
                      ]}
                    >
                      {(fi.unitCost || 0) === 0
                        ? 'Kendi Üretim'
                        : formatCurrency(fi.unitCost)}
                    </Text>
                  </View>
                  <View style={styles.fishDetailItem}>
                    <Text style={styles.fishDetailLabel}>Toplam</Text>
                    <Text
                      style={[styles.fishDetailValue, { fontWeight: '700' }]}
                    >
                      {formatCurrency(fi.total)}
                    </Text>
                  </View>
                  <View style={styles.fishDetailItem}>
                    <Text style={styles.fishDetailLabel}>Kar</Text>
                    <Text
                      style={[
                        styles.fishDetailValue,
                        (fi.unitCost || 0) === 0
                          ? { color: colors.neutral[500] }
                          : { color: colors.success[700] },
                      ]}
                    >
                      {(fi.unitCost || 0) === 0
                        ? '-'
                        : `${formatCurrency(fi.profit || 0)} (%${(
                            fi.profitMargin || 0
                          ).toFixed(1)})`}
                    </Text>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}
      </View>
    );
  };

  // ─── renderItem: Tahsilat Bekleyenler Tab ─────────────────

  const renderPendingItem = ({ item }: { item: SaleWithCollection }) => {
    return (
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <View style={styles.cardRowLeft}>
            <Text style={styles.cardCustomer}>
              {item.customerName || 'Bilinmeyen Müşteri'}
            </Text>
            <Text style={styles.cardDate}>
              Satış Tarihi: {formatDate(item.date)}
            </Text>
          </View>
        </View>

        <View style={styles.pendingAmountRow}>
          <View style={styles.pendingAmountItem}>
            <Text style={styles.pendingAmountLabel}>Toplam Tutar</Text>
            <Text style={styles.pendingAmountValue}>
              {formatCurrency(item.total)}
            </Text>
          </View>
          <View style={styles.pendingAmountItem}>
            <Text style={styles.pendingAmountLabel}>Tahsil Edilen</Text>
            <View style={styles.chipInfo}>
              <Text style={styles.chipInfoText}>
                {formatCurrency(item.totalCollected)}
              </Text>
            </View>
          </View>
          <View style={styles.pendingAmountItem}>
            <Text style={styles.pendingAmountLabel}>Kalan</Text>
            <View style={styles.chipWarning}>
              <Text style={styles.chipWarningText}>
                {formatCurrency(item.saleRemainingAmount)}
              </Text>
            </View>
          </View>
        </View>

        {/* Items summary + Tahsil Et button */}
        <View style={styles.pendingItemsSummary}>
          <Text style={styles.pendingItemsSummaryText}>
            {item.items?.length || 0} ürün •{' '}
            {item.items?.reduce((s, i) => s + (i.quantity || 0), 0) || 0} adet
          </Text>
          <TouchableOpacity
            style={styles.collectBtn}
            onPress={() => handleOpenCollectionSheet(item)}
            activeOpacity={0.8}
          >
            <Icon name="banknote" size={15} color={colors.common.white} />
            <Text style={styles.collectBtnText}>Tahsil Et</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  // ─── Render: Chip selector helper ─────────────────────────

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

  // ─── Render ───────────────────────────────────────────────

  return (
    <SafeAreaView style={styles.container}>
      {/* 1. Header bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerCount}>
          {currentTab === 'sales'
            ? `${filteredSales.length} satış`
            : `${pendingSales.length} bekleyen`}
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
            <Text style={styles.addButtonText}>Yeni Satış</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. Statistics Cards */}
      <View style={styles.statsContainer}>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardPrimary]}>
            <Icon name="layers" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {statistics.totalFishTypes}
            </Text>
            <Text style={styles.statLabelWhite}>Balık Türü</Text>
          </View>
          <View style={[styles.statCard, styles.statCardInfo]}>
            <Icon name="shopping-cart" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {statistics.totalQuantity}
            </Text>
            <Text style={styles.statLabelWhite}>Toplam Adet</Text>
          </View>
          {statistics.totalGift > 0 && (
            <View style={[styles.statCard, styles.statCardGift]}>
              <Icon name="gift" size={16} color={colors.common.white} />
              <Text style={styles.statValueWhite}>{statistics.totalGift}</Text>
              <Text style={styles.statLabelWhite}>Hediye</Text>
            </View>
          )}
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardWarning]}>
            <Icon name="dollar-sign" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {formatCurrency(statistics.totalAmount)}
            </Text>
            <Text style={styles.statLabelWhite}>Toplam Tutar</Text>
          </View>
          {statistics.totalDiscount > 0 && (
            <View style={[styles.statCard, styles.statCardError]}>
              <Icon name="percent" size={16} color={colors.common.white} />
              <Text style={styles.statValueWhite}>
                {formatCurrency(statistics.totalDiscount)}
              </Text>
              <Text style={styles.statLabelWhite}>İndirim</Text>
            </View>
          )}
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardSuccess]}>
            <Icon name="check-circle" size={16} color={colors.success[700]} />
            <Text style={styles.statValueDark}>
              {formatCurrency(statistics.totalCollected)}
            </Text>
            <Text style={styles.statLabel}>Tahsil Edilen</Text>
          </View>
          <View style={[styles.statCard, styles.statCardRemaining]}>
            <Icon name="credit-card" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {formatCurrency(statistics.totalRemaining)}
            </Text>
            <Text style={styles.statLabelWhite}>Bekleyen</Text>
          </View>
        </View>
      </View>

      {/* 3. Fish Category Details (Collapsible) */}
      {statistics.fishTypeArray.length > 0 && (
        <TouchableOpacity
          style={styles.fishDetailsToggle}
          onPress={() => setFishDetailsOpen(!fishDetailsOpen)}
          activeOpacity={0.8}
        >
          <View style={styles.fishDetailsHeader}>
            <Icon name="bar-chart-2" size={16} color={colors.primary.main} />
            <Text style={styles.fishDetailsTitle}>
              Balık Kategorilerine Göre Detaylar
            </Text>
          </View>
          <Icon
            name={fishDetailsOpen ? 'chevron-up' : 'chevron-down'}
            size={18}
            color={colors.neutral[500]}
          />
        </TouchableOpacity>
      )}

      {fishDetailsOpen && statistics.fishTypeArray.length > 0 && (
        <ScrollView
          style={styles.fishDetailsContainer}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
        >
          {Object.entries(statistics.categorizedFishTypes).map(
            ([categoryId, fishTypes]) => {
              const categoryName =
                categoryId === 'uncategorized'
                  ? 'Kategori Yok'
                  : fishTypes[0]?.categoryName || 'Bilinmeyen';
              const categoryTotal = fishTypes.reduce(
                (sum, fish) => sum + fish.totalAmount,
                0,
              );
              const categoryQty = fishTypes.reduce(
                (sum, fish) => sum + fish.totalQty,
                0,
              );

              return (
                <View key={categoryId} style={styles.categorySection}>
                  <View style={styles.categoryHeader}>
                    <View style={styles.categoryHeaderLeft}>
                      <Icon
                        name="folder"
                        size={14}
                        color={colors.primary.main}
                      />
                      <Text style={styles.categoryName}>{categoryName}</Text>
                    </View>
                    <View style={styles.categoryHeaderRight}>
                      <Text style={styles.categoryMeta}>
                        {categoryQty} adet
                      </Text>
                      <Text style={styles.categoryAmount}>
                        {formatCurrency(categoryTotal)}
                      </Text>
                    </View>
                  </View>
                  {fishTypes.map(fishType => (
                    <View key={fishType.fishId} style={styles.fishTypeCard}>
                      <Text style={styles.fishTypeName}>
                        {fishType.fishName}
                      </Text>
                      <View style={styles.fishTypeRow}>
                        <Text style={styles.fishTypeMeta}>
                          Miktar: {fishType.totalQty} adet
                          {fishType.totalGift > 0
                            ? ` (+${fishType.totalGift} hediye)`
                            : ''}
                        </Text>
                        <Text style={styles.fishTypeAmount}>
                          {formatCurrency(fishType.totalAmount)}
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              );
            },
          )}
        </ScrollView>
      )}

      {/* 4. Tabs */}
      <View style={styles.tabsRow}>
        <TouchableOpacity
          style={[styles.tab, currentTab === 'sales' && styles.tabActive]}
          onPress={() => setCurrentTab('sales')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              currentTab === 'sales' && styles.tabTextActive,
            ]}
          >
            Satışlar
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tab, currentTab === 'pending' && styles.tabActive]}
          onPress={() => setCurrentTab('pending')}
          activeOpacity={0.8}
        >
          <View style={styles.tabWithBadge}>
            <Text
              style={[
                styles.tabText,
                currentTab === 'pending' && styles.tabTextActive,
              ]}
            >
              Tahsilat Bekleyenler
            </Text>
            {pendingSales.length > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>{pendingSales.length}</Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* 5. List */}
      {loading ? (
        <SkeletonList count={5} />
      ) : currentTab === 'sales' ? (
        <FlatList
          data={filteredSales}
          keyExtractor={item => item.id!}
          renderItem={renderSaleItem}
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
              <Icon
                name="shopping-cart"
                size={48}
                color={colors.neutral[400]}
              />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Filtreye uygun satış bulunamadı'
                  : 'Henüz satış kaydı bulunmuyor'}
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={pendingSales}
          keyExtractor={item => item.id!}
          renderItem={renderPendingItem}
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
              <Icon name="check-circle" size={48} color={colors.success[500]} />
              <Text style={styles.emptyText}>
                Tahsilat bekleyen satış bulunmamaktadır
              </Text>
            </View>
          }
        />
      )}

      {/* ══════════════════════════════════════════════════════ */}
      {/* 6. Filter Sheet                                        */}
      {/* ══════════════════════════════════════════════════════ */}
      <FilterSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        onApply={handleApplyFilter}
        onClear={handleClearFilter}
      >
        {/* Customer */}
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Müşteri</Text>
          {renderChipSelector(
            customers.map(c => ({ id: c.id ?? '', label: c.name })),
            draftCustomerId,
            setDraftCustomerId,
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

        {/* Fish Type */}
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Balık Türü</Text>
          {renderChipSelector(
            fishes.map(f => ({ id: f.id ?? '', label: f.name })),
            draftFishId,
            setDraftFishId,
          )}
        </View>

        {/* Start date */}
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Başlangıç Tarihi</Text>
          <TextInput
            style={styles.filterInput}
            value={draftStartDate}
            onChangeText={setDraftStartDate}
            placeholder="YYYY-AA-GG (Örn: 2025-01-01)"
            placeholderTextColor={colors.neutral[500]}
            returnKeyType="done"
          />
        </View>

        {/* End date */}
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Bitiş Tarihi</Text>
          <TextInput
            style={styles.filterInput}
            value={draftEndDate}
            onChangeText={setDraftEndDate}
            placeholder="YYYY-AA-GG (Örn: 2025-12-31)"
            placeholderTextColor={colors.neutral[500]}
            returnKeyType="done"
          />
        </View>
      </FilterSheet>

      {/* ══════════════════════════════════════════════════════ */}
      {/* 7. Add/Edit Sale BottomSheet                           */}
      {/* ══════════════════════════════════════════════════════ */}
      <BottomSheet
        visible={addSheetVisible}
        onClose={() => {
          setAddSheetVisible(false);
          resetForm();
        }}
        title={editingSaleId ? 'Satışı Düzenle' : 'Yeni Satış Ekle'}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Date */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Tarih *</Text>
            <TextInput
              style={styles.formInput}
              value={formDate}
              onChangeText={setFormDate}
              placeholder="YYYY-AA-GG"
              placeholderTextColor={colors.neutral[500]}
            />
          </View>

          {/* Customer */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Müşteri *</Text>
            <View style={styles.selectList}>
              {customers.map(c => (
                <TouchableOpacity
                  key={c.id}
                  style={[
                    styles.selectOption,
                    formCustomerId === c.id && styles.selectOptionActive,
                  ]}
                  onPress={() => setFormCustomerId(c.id ?? '')}
                >
                  <Text
                    style={[
                      styles.selectOptionText,
                      formCustomerId === c.id && styles.selectOptionTextActive,
                    ]}
                  >
                    {c.name} - {c.type}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Discount */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>İndirim</Text>
            <TextInput
              style={styles.formInput}
              value={formDiscount}
              onChangeText={setFormDiscount}
              placeholder="0"
              placeholderTextColor={colors.neutral[500]}
              keyboardType="numeric"
            />
          </View>

          {/* Notes */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Notlar</Text>
            <TextInput
              style={[styles.formInput, styles.formInputMultiline]}
              value={formNotes}
              onChangeText={setFormNotes}
              placeholder="Not ekle..."
              placeholderTextColor={colors.neutral[500]}
              multiline
              numberOfLines={2}
            />
          </View>

          {/* Items Section */}
          <View style={styles.itemsSection}>
            <View style={styles.itemsSectionHeader}>
              <Text style={styles.itemsSectionTitle}>
                Ürünler ({saleItems.length})
              </Text>
              <TouchableOpacity
                style={styles.addItemBtn}
                onPress={handleOpenAddItem}
                activeOpacity={0.8}
              >
                <Icon name="plus" size={14} color={colors.primary.main} />
                <Text style={styles.addItemBtnText}>Ürün Ekle</Text>
              </TouchableOpacity>
            </View>

            {saleItems.map((item, index) => (
              <View key={index} style={styles.itemCard}>
                <View style={styles.itemCardContent}>
                  <Text style={styles.itemCardName}>
                    {item.fishName || 'Bilinmeyen'}
                  </Text>
                  <Text style={styles.itemCardDetail}>
                    {item.categoryName || '-'} |{' '}
                    {SIZE_LABELS[item.size || 'medium']} | {item.quantity} adet
                    {(item.gift ?? 0) > 0
                      ? ` (+${item.gift} hediye)`
                      : ''} | {formatCurrency(item.unitPrice)} | Toplam:{' '}
                    {formatCurrency(item.total)}
                  </Text>
                </View>
                <TouchableOpacity
                  style={styles.itemRemoveBtn}
                  onPress={() => handleRemoveItem(index)}
                  activeOpacity={0.7}
                >
                  <Icon name="x" size={16} color={colors.error[700]} />
                </TouchableOpacity>
              </View>
            ))}
          </View>

          {/* Financial Summary */}
          {saleItems.length > 0 && (
            <View style={styles.formSummary}>
              <View style={styles.formSummaryRow}>
                <Text style={styles.formSummaryLabel}>Ara Toplam:</Text>
                <Text style={styles.formSummaryValue}>
                  {formatCurrency(formSubtotal)}
                </Text>
              </View>
              {formDiscountNum > 0 && (
                <View style={styles.formSummaryRow}>
                  <Text style={styles.formSummaryLabel}>İndirim:</Text>
                  <Text
                    style={[
                      styles.formSummaryValue,
                      { color: colors.error[700] },
                    ]}
                  >
                    -{formatCurrency(formDiscountNum)}
                  </Text>
                </View>
              )}
              <View style={styles.formSummaryRow}>
                <Text style={styles.formSummaryLabel}>Toplam Kar:</Text>
                <Text
                  style={[
                    styles.formSummaryValue,
                    { color: colors.success[700] },
                  ]}
                >
                  {(() => {
                    const totalProfit = saleItems.reduce(
                      (sum, it) => sum + (it.profit || 0),
                      0,
                    );
                    return totalProfit > 0 ? formatCurrency(totalProfit) : '-';
                  })()}
                </Text>
              </View>
              <View style={[styles.formSummaryRow, styles.formSummaryTotal]}>
                <Text style={styles.formSummaryTotalLabel}>Toplam Tutar:</Text>
                <Text style={styles.formSummaryTotalValue}>
                  {formatCurrency(formTotal)}
                </Text>
              </View>
            </View>
          )}

          {/* Save Button */}
          <TouchableOpacity
            style={[
              styles.saveBtn,
              (saving || saleItems.length === 0) && styles.saveBtnDisabled,
            ]}
            onPress={handleSaveSale}
            activeOpacity={0.8}
            disabled={saving || saleItems.length === 0}
          >
            <Text style={styles.saveBtnText}>
              {saving
                ? 'Kaydediliyor...'
                : editingSaleId
                ? 'Güncelle'
                : 'Kaydet'}
            </Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </BottomSheet>

      {/* ══════════════════════════════════════════════════════ */}
      {/* 8. Add Item BottomSheet                                */}
      {/* ══════════════════════════════════════════════════════ */}
      <BottomSheet
        visible={addItemSheetVisible}
        onClose={() => {
          setAddItemSheetVisible(false);
          resetDraftItem();
        }}
        title="Ürün Ekle"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {/* Category */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Kategori *</Text>
            <View style={styles.selectList}>
              {categories.map(cat => (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.selectOption,
                    draftItem.categoryId === cat.id &&
                      styles.selectOptionActive,
                  ]}
                  onPress={() =>
                    setDraftItem(prev => ({
                      ...prev,
                      categoryId: cat.id ?? '',
                      fishId: '',
                    }))
                  }
                >
                  <Text
                    style={[
                      styles.selectOptionText,
                      draftItem.categoryId === cat.id &&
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
          {draftItem.categoryId ? (
            <View style={styles.formField}>
              <Text style={styles.formLabel}>Balık Türü *</Text>
              <View style={styles.selectList}>
                {formFilteredFishes.map(fish => (
                  <TouchableOpacity
                    key={fish.id}
                    style={[
                      styles.selectOption,
                      draftItem.fishId === fish.id && styles.selectOptionActive,
                    ]}
                    onPress={() =>
                      setDraftItem(prev => ({
                        ...prev,
                        fishId: fish.id ?? '',
                      }))
                    }
                  >
                    <Text
                      style={[
                        styles.selectOptionText,
                        draftItem.fishId === fish.id &&
                          styles.selectOptionTextActive,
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
                    draftItem.size === opt.value && styles.selectOptionActive,
                  ]}
                  onPress={() =>
                    setDraftItem(prev => ({ ...prev, size: opt.value }))
                  }
                >
                  <Text
                    style={[
                      styles.selectOptionText,
                      draftItem.size === opt.value &&
                        styles.selectOptionTextActive,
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
            <Text style={styles.formLabel}>Adet *</Text>
            <TextInput
              style={styles.formInput}
              value={draftItem.quantity}
              onChangeText={v =>
                setDraftItem(prev => ({ ...prev, quantity: v }))
              }
              keyboardType="numeric"
              placeholder="1"
              placeholderTextColor={colors.neutral[500]}
            />
          </View>

          {/* Gift */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Hediye</Text>
            <TextInput
              style={styles.formInput}
              value={draftItem.gift}
              onChangeText={v => setDraftItem(prev => ({ ...prev, gift: v }))}
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.neutral[500]}
            />
          </View>

          {/* Unit Price */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Birim Fiyat *</Text>
            <TextInput
              style={styles.formInput}
              value={draftItem.unitPrice}
              onChangeText={v =>
                setDraftItem(prev => ({ ...prev, unitPrice: v }))
              }
              keyboardType="numeric"
              placeholder="0"
              placeholderTextColor={colors.neutral[500]}
            />
          </View>

          {/* Line total preview */}
          {Number(draftItem.quantity) > 0 &&
            Number(draftItem.unitPrice) > 0 && (
              <View style={styles.linePreview}>
                <View style={styles.linePreviewRow}>
                  <Text style={styles.linePreviewLabel}>Satılan Adet:</Text>
                  <Text style={styles.linePreviewValue}>
                    {Math.max(
                      0,
                      Number(draftItem.quantity) - Number(draftItem.gift || 0),
                    )}
                  </Text>
                </View>
                <View style={styles.linePreviewRow}>
                  <Text style={styles.linePreviewLabel}>Satır Toplamı:</Text>
                  <Text style={styles.linePreviewValueBold}>
                    {formatCurrency(
                      Math.max(
                        0,
                        Number(draftItem.quantity) -
                          Number(draftItem.gift || 0),
                      ) * Number(draftItem.unitPrice),
                    )}
                  </Text>
                </View>
              </View>
            )}

          <TouchableOpacity
            style={styles.confirmItemBtn}
            onPress={handleConfirmAddItem}
            activeOpacity={0.8}
          >
            <Icon name="plus" size={16} color={colors.common.white} />
            <Text style={styles.confirmItemBtnText}>Ürün Ekle</Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </BottomSheet>

      {/* ══════════════════════════════════════════════════════ */}
      {/* 9. Tahsilat BottomSheet                                 */}
      {/* ══════════════════════════════════════════════════════ */}
      <BottomSheet
        visible={collectionSheetVisible}
        onClose={() => {
          setCollectionSheetVisible(false);
          setCollectionSale(null);
        }}
        title="Tahsilat Ekle"
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {collectionSale && (
            <>
              {/* Sale info summary */}
              <View style={styles.collectionSaleInfo}>
                <View style={styles.collectionSaleInfoRow}>
                  <Text style={styles.collectionSaleInfoLabel}>Müşteri:</Text>
                  <Text style={styles.collectionSaleInfoValue}>
                    {collectionSale.customerName}
                  </Text>
                </View>
                <View style={styles.collectionSaleInfoRow}>
                  <Text style={styles.collectionSaleInfoLabel}>
                    Satış Tarihi:
                  </Text>
                  <Text style={styles.collectionSaleInfoValue}>
                    {formatDate(collectionSale.date)}
                  </Text>
                </View>
                <View style={styles.collectionSaleInfoRow}>
                  <Text style={styles.collectionSaleInfoLabel}>
                    Satış Tutarı:
                  </Text>
                  <Text style={styles.collectionSaleInfoValue}>
                    {formatCurrency(collectionSale.total)}
                  </Text>
                </View>
                <View style={styles.collectionSaleInfoRow}>
                  <Text style={styles.collectionSaleInfoLabel}>
                    Tahsil Edilen:
                  </Text>
                  <Text
                    style={[
                      styles.collectionSaleInfoValue,
                      { color: colors.info.dark },
                    ]}
                  >
                    {formatCurrency(collectionSale.totalCollected)}
                  </Text>
                </View>
                <View style={styles.collectionSaleInfoRow}>
                  <Text style={styles.collectionSaleInfoLabel}>Kalan:</Text>
                  <Text
                    style={[
                      styles.collectionSaleInfoValue,
                      { color: colors.warning[700], fontWeight: '700' },
                    ]}
                  >
                    {formatCurrency(collectionSale.saleRemainingAmount)}
                  </Text>
                </View>
              </View>

              {/* Amount */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Tahsilat Tutarı *</Text>
                <TextInput
                  style={styles.formInput}
                  value={collectionAmount}
                  onChangeText={setCollectionAmount}
                  placeholder="0"
                  placeholderTextColor={colors.neutral[500]}
                  keyboardType="numeric"
                />
                {/* Quick amount buttons */}
                <View style={styles.quickAmountRow}>
                  <TouchableOpacity
                    style={styles.quickAmountBtn}
                    onPress={() =>
                      setCollectionAmount(
                        String(collectionSale.saleRemainingAmount),
                      )
                    }
                    activeOpacity={0.7}
                  >
                    <Text style={styles.quickAmountBtnText}>
                      Tamamını Tahsil Et
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.quickAmountBtn}
                    onPress={() =>
                      setCollectionAmount(
                        String(
                          Math.round(collectionSale.saleRemainingAmount / 2),
                        ),
                      )
                    }
                    activeOpacity={0.7}
                  >
                    <Text style={styles.quickAmountBtnText}>Yarısı</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Date */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Tahsilat Tarihi *</Text>
                <TextInput
                  style={styles.formInput}
                  value={collectionDate}
                  onChangeText={setCollectionDate}
                  placeholder="YYYY-AA-GG"
                  placeholderTextColor={colors.neutral[500]}
                />
              </View>

              {/* Notes */}
              <View style={styles.formField}>
                <Text style={styles.formLabel}>Notlar</Text>
                <TextInput
                  style={[styles.formInput, styles.formInputMultiline]}
                  value={collectionNotes}
                  onChangeText={setCollectionNotes}
                  placeholder="Not ekle..."
                  placeholderTextColor={colors.neutral[500]}
                  multiline
                  numberOfLines={2}
                />
              </View>

              {/* Amount preview */}
              {Number(collectionAmount) > 0 && (
                <View style={styles.collectionPreview}>
                  <View style={styles.collectionPreviewRow}>
                    <Text style={styles.collectionPreviewLabel}>
                      Tahsil Edilecek:
                    </Text>
                    <Text style={styles.collectionPreviewValue}>
                      {formatCurrency(Number(collectionAmount))}
                    </Text>
                  </View>
                  <View style={styles.collectionPreviewRow}>
                    <Text style={styles.collectionPreviewLabel}>
                      Tahsilat Sonrası Kalan:
                    </Text>
                    <Text
                      style={[
                        styles.collectionPreviewValue,
                        {
                          color:
                            collectionSale.saleRemainingAmount -
                              Number(collectionAmount) <=
                            0.01
                              ? colors.success[700]
                              : colors.warning[700],
                        },
                      ]}
                    >
                      {formatCurrency(
                        Math.max(
                          0,
                          collectionSale.saleRemainingAmount -
                            Number(collectionAmount),
                        ),
                      )}
                    </Text>
                  </View>
                </View>
              )}

              {/* Save Button */}
              <TouchableOpacity
                style={[
                  styles.saveBtn,
                  (savingCollection || !Number(collectionAmount)) &&
                    styles.saveBtnDisabled,
                ]}
                onPress={handleSaveCollection}
                activeOpacity={0.8}
                disabled={savingCollection || !Number(collectionAmount)}
              >
                <Text style={styles.saveBtnText}>
                  {savingCollection ? 'Kaydediliyor...' : 'Tahsilatı Kaydet'}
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

  // Header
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.primary.main,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  addButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.common.white,
  },

  // Stats
  statsContainer: {
    padding: spacing.md,
    backgroundColor: colors.common.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[200],
    gap: spacing.sm,
  },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    gap: 3,
  },
  statCardPrimary: { backgroundColor: colors.primary.main },
  statCardInfo: { backgroundColor: colors.info.main },
  statCardGift: { backgroundColor: '#9b59b6' },
  statCardWarning: { backgroundColor: colors.warning[700] },
  statCardSuccess: { backgroundColor: colors.success[200] },
  statCardError: { backgroundColor: colors.error[700] },
  statCardRemaining: { backgroundColor: colors.error[700] },
  statValueWhite: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.common.white,
    textAlign: 'center',
  },
  statValueDark: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.dark[800],
    textAlign: 'center',
  },
  statLabelWhite: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '500',
    textAlign: 'center',
  },
  statLabel: {
    fontSize: 10,
    color: colors.neutral[600],
    fontWeight: '500',
    textAlign: 'center',
  },

  // Fish Category Details
  fishDetailsToggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.common.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[200],
  },
  fishDetailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  fishDetailsTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.dark[800],
  },
  fishDetailsContainer: {
    maxHeight: 300,
    backgroundColor: colors.common.white,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[200],
  },
  categorySection: {
    marginBottom: spacing.lg,
  },
  categoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: spacing.sm,
    borderBottomWidth: 2,
    borderBottomColor: colors.primary.main,
    marginBottom: spacing.sm,
  },
  categoryHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  categoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.dark[800],
  },
  categoryHeaderRight: {
    alignItems: 'flex-end',
  },
  categoryMeta: {
    fontSize: 11,
    color: colors.neutral[500],
  },
  categoryAmount: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success[700],
  },
  fishTypeCard: {
    backgroundColor: colors.grey[50],
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  fishTypeName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[800],
    marginBottom: 2,
  },
  fishTypeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fishTypeMeta: {
    fontSize: 11,
    color: colors.neutral[500],
  },
  fishTypeAmount: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success[700],
  },

  // Tabs
  tabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.common.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.grey[200],
  },
  tab: {
    flex: 1,
    paddingVertical: spacing.md,
    alignItems: 'center',
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: colors.primary.main },
  tabText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.neutral[500],
  },
  tabTextActive: {
    color: colors.primary.main,
    fontWeight: '700',
  },
  tabWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  tabBadge: {
    backgroundColor: colors.error[700],
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  tabBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.common.white,
  },

  // List
  list: { padding: spacing.md },
  separator: { height: spacing.sm },

  // Card
  card: {
    backgroundColor: colors.common.white,
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    ...shadows.card,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  cardRowLeft: { flex: 1 },
  cardRowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardCustomer: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.dark[900],
  },
  cardDate: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 2,
  },
  cardMeta: {
    fontSize: 12,
    color: colors.neutral[500],
    marginTop: 1,
  },
  cardCollectionSummary: {
    fontSize: 11,
    color: colors.neutral[600],
    marginTop: 3,
    fontWeight: '500',
  },
  notesRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.grey[200],
  },
  notesText: {
    flex: 1,
    fontSize: 12,
    color: colors.neutral[600],
    fontStyle: 'italic',
  },

  // Summary row
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  summaryItem: {
    flex: 1,
    minWidth: 80,
    backgroundColor: colors.grey[50],
    borderRadius: borderRadius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
  },
  summaryLabel: {
    fontSize: 10,
    color: colors.neutral[500],
    fontWeight: '500',
    marginBottom: 2,
  },
  summaryValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.dark[800],
  },
  summaryValueBold: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.dark[900],
  },

  // Collection status
  collectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  statusChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.xxl,
  },
  statusChipPaid: { backgroundColor: colors.success[200] },
  statusChipPartial: { backgroundColor: colors.warning[200] },
  statusChipPending: { backgroundColor: colors.grey[200] },
  statusChipText: { fontSize: 11, fontWeight: '600' },
  statusChipTextPaid: { color: colors.success[700] },
  statusChipTextPartial: { color: colors.warning[700] },
  statusChipTextPending: { color: colors.neutral[500] },
  remainingText: {
    fontSize: 12,
    color: colors.warning[700],
    fontWeight: '600',
  },

  // Expanded detail
  expandedSection: { marginTop: spacing.md },
  divider: {
    height: 1,
    backgroundColor: colors.grey[200],
    marginBottom: spacing.md,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  infoText: {
    flex: 1,
    fontSize: 12,
    color: colors.neutral[600],
  },
  collectionInfoBox: {
    backgroundColor: colors.primary[200],
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  collectionInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  collectionInfoLabel: {
    fontSize: 12,
    color: colors.neutral[700],
    fontWeight: '500',
  },
  collectionInfoValue: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.dark[800],
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.dark[800],
    marginBottom: spacing.sm,
  },
  fishCard: {
    backgroundColor: colors.grey[50],
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.sm,
  },
  fishCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  fishName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[800],
  },
  categoryChip: {
    backgroundColor: colors.primary[300],
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: borderRadius.xxl,
  },
  categoryChipText: {
    fontSize: 10,
    fontWeight: '600',
    color: colors.primary.main,
  },
  fishDetailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  fishDetailItem: {
    minWidth: '30%',
  },
  fishDetailLabel: {
    fontSize: 10,
    color: colors.neutral[500],
    fontWeight: '500',
  },
  fishDetailValue: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.dark[800],
    marginTop: 1,
  },

  // Pending tab
  pendingAmountRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  pendingAmountItem: { flex: 1, gap: 4 },
  pendingAmountLabel: {
    fontSize: 10,
    color: colors.neutral[500],
    fontWeight: '500',
  },
  pendingAmountValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.dark[800],
  },
  chipInfo: {
    backgroundColor: colors.info.light,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.xxl,
    alignSelf: 'flex-start',
  },
  chipInfoText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.info.dark,
  },
  chipWarning: {
    backgroundColor: colors.warning[200],
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.xxl,
    alignSelf: 'flex-start',
  },
  chipWarningText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.warning[700],
  },
  pendingItemsSummary: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.grey[200],
  },
  pendingItemsSummaryText: {
    fontSize: 12,
    color: colors.neutral[500],
    fontWeight: '500',
    flex: 1,
  },
  collectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.success[700],
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
  },
  collectBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.common.white,
  },
  collectionSaleInfo: {
    backgroundColor: colors.grey[50],
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  collectionSaleInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  collectionSaleInfoLabel: {
    fontSize: 13,
    color: colors.neutral[600],
    fontWeight: '500',
  },
  collectionSaleInfoValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[800],
  },
  quickAmountRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  quickAmountBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.success[700],
    backgroundColor: colors.success[200],
  },
  quickAmountBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.success[700],
  },
  collectionPreview: {
    backgroundColor: colors.success[200],
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  collectionPreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  collectionPreviewLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success[700],
  },
  collectionPreviewValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.success[900],
  },

  // Action buttons
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnDisabled: {
    opacity: 0.4,
  },
  editBtn: { backgroundColor: colors.primary[200] },
  deleteBtn: { backgroundColor: colors.error[200] },

  // Empty state
  empty: {
    alignItems: 'center',
    marginTop: 80,
    gap: spacing.md,
  },
  emptyText: {
    fontSize: 15,
    color: colors.neutral[500],
    textAlign: 'center',
  },

  // Filter Sheet fields
  filterField: { marginBottom: spacing.md },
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
  selectOptionTextActive: { color: colors.common.white },

  // Form fields (BottomSheet forms)
  formField: { marginBottom: spacing.md },
  formLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.neutral[700],
    marginBottom: spacing.xs,
  },
  formInput: {
    borderWidth: 1,
    borderColor: colors.grey[300],
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    fontSize: 14,
    color: colors.dark[900],
    backgroundColor: colors.common.white,
  },
  formInputMultiline: {
    minHeight: 60,
    textAlignVertical: 'top',
  },
  noDataText: {
    fontSize: 12,
    color: colors.neutral[500],
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },

  // Items section in add/edit form
  itemsSection: {
    marginBottom: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.grey[200],
    paddingTop: spacing.md,
  },
  itemsSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  itemsSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.dark[800],
  },
  addItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderColor: colors.primary.main,
    borderRadius: borderRadius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 1,
  },
  addItemBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary.main,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.grey[50],
    borderRadius: borderRadius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  itemCardContent: { flex: 1 },
  itemCardName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[800],
  },
  itemCardDetail: {
    fontSize: 11,
    color: colors.neutral[500],
    marginTop: 2,
  },
  itemRemoveBtn: {
    width: 30,
    height: 30,
    borderRadius: borderRadius.md,
    backgroundColor: colors.error[200],
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },

  // Form summary (totals)
  formSummary: {
    backgroundColor: colors.primary[200],
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  formSummaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  formSummaryLabel: {
    fontSize: 13,
    color: colors.neutral[700],
  },
  formSummaryValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[800],
  },
  formSummaryTotal: {
    borderTopWidth: 1,
    borderTopColor: colors.primary[400],
    paddingTop: spacing.sm,
    marginTop: spacing.xs,
  },
  formSummaryTotalLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.dark[900],
  },
  formSummaryTotalValue: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.primary.main,
  },

  // Save button
  saveBtn: {
    backgroundColor: colors.primary.main,
    borderRadius: borderRadius.lg,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.common.white,
  },

  // Line total preview (add item)
  linePreview: {
    backgroundColor: colors.success[200],
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  linePreviewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  linePreviewLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success[700],
  },
  linePreviewValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success[900],
  },
  linePreviewValueBold: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.success[900],
  },

  // Confirm item button
  confirmItemBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primary.main,
    borderRadius: borderRadius.lg,
    paddingVertical: 14,
    marginBottom: spacing.md,
  },
  confirmItemBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.common.white,
  },
});
