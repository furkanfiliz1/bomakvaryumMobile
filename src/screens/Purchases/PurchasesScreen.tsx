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

import { fishService } from '../../services/fishService';
import { purchaseService } from '../../services/purchaseService';
import { supplierService } from '../../services/supplierService';

import { Fish, FishCategory } from '../../types/fish';
import { Purchase, PurchaseItem, PurchasePayment } from '../../types/purchase';
import { Supplier } from '../../types';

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

type PurchaseWithPayment = Purchase & {
  totalPaid: number;
  remainingAmount: number;
};

type TabKey = 'purchases' | 'pending';

interface DraftItem {
  categoryId: string;
  fishTypeId: string;
  size: 'small' | 'medium' | 'large';
  qty: string;
  unitPrice: string;
  note: string;
}

// ─── Component ──────────────────────────────────────────────

export default function PurchasesScreen() {
  const notice = useNotice();

  // ── Data state ────────────────────────────────────────────
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [payments, setPayments] = useState<PurchasePayment[]>([]);
  const [categories, setCategories] = useState<FishCategory[]>([]);
  const [fishes, setFishes] = useState<Fish[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);

  // ── UI state ──────────────────────────────────────────────
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [currentTab, setCurrentTab] = useState<TabKey>('purchases');
  const [fishDetailsOpen, setFishDetailsOpen] = useState(false);

  // ── Filter state ──────────────────────────────────────────
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);
  const [draftSupplierId, setDraftSupplierId] = useState('');
  const [draftCategoryId, setDraftCategoryId] = useState('');
  const [draftFishTypeId, setDraftFishTypeId] = useState('');
  const [draftStartDate, setDraftStartDate] = useState('');
  const [draftEndDate, setDraftEndDate] = useState('');

  const [appliedSupplierId, setAppliedSupplierId] = useState('');
  const [appliedCategoryId, setAppliedCategoryId] = useState('');
  const [appliedFishTypeId, setAppliedFishTypeId] = useState('');
  const [appliedStartDate, setAppliedStartDate] = useState('');
  const [appliedEndDate, setAppliedEndDate] = useState('');

  const activeFilterCount =
    (appliedSupplierId ? 1 : 0) +
    (appliedCategoryId ? 1 : 0) +
    (appliedFishTypeId ? 1 : 0) +
    (appliedStartDate ? 1 : 0) +
    (appliedEndDate ? 1 : 0);

  // ── Add/Edit purchase state ───────────────────────────────
  const [addSheetVisible, setAddSheetVisible] = useState(false);
  const [editingPurchaseId, setEditingPurchaseId] = useState<string | null>(
    null,
  );
  const [formDate, setFormDate] = useState(todayStr());
  const [formSupplierId, setFormSupplierId] = useState('');
  const [formTravelCost, setFormTravelCost] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [purchaseItems, setPurchaseItems] = useState<PurchaseItem[]>([]);
  const [saving, setSaving] = useState(false);

  // ── Add item state ────────────────────────────────────────
  const [addItemSheetVisible, setAddItemSheetVisible] = useState(false);
  const [draftItem, setDraftItem] = useState<DraftItem>({
    categoryId: '',
    fishTypeId: '',
    size: 'medium',
    qty: '1',
    unitPrice: '0',
    note: '',
  });

  // ── Payment state ─────────────────────────────────────────
  const [paymentSheetVisible, setPaymentSheetVisible] = useState(false);
  const [selectedPurchase, setSelectedPurchase] =
    useState<PurchaseWithPayment | null>(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');

  // ─── Data loading ─────────────────────────────────────────

  const loadData = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
    }
    try {
      // Her servisi bağımsız olarak çağır — biri fail ederse diğerleri etkilenmesin
      const results = await Promise.allSettled([
        purchaseService.getAll(),
        purchaseService.getAllPayments(),
        fishService.getAllFishes(),
        fishService.getAllCategories(),
        supplierService.getAll(),
      ]);

      const [
        purchasesResult,
        paymentsResult,
        fishesResult,
        categoriesResult,
        suppliersResult,
      ] = results;

      if (purchasesResult.status === 'fulfilled') {
        setPurchases(purchasesResult.value);
      } else {
        console.error('Purchases load error:', purchasesResult.reason);
      }

      if (paymentsResult.status === 'fulfilled') {
        setPayments(paymentsResult.value);
      } else {
        console.error('Payments load error:', paymentsResult.reason);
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

      if (suppliersResult.status === 'fulfilled') {
        setSuppliers(suppliersResult.value);
      } else {
        console.error('Suppliers load error:', suppliersResult.reason);
      }

      // Eğer en az biri başarısız olduysa hata mesajı göster
      const failedCount = results.filter(r => r.status === 'rejected').length;
      if (failedCount > 0) {
        console.warn(`${failedCount} of 5 data sources failed to load`);
      }
    } catch (err) {
      console.error('Error loading purchases data:', err);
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

  // ─── Computed: purchasesWithPayments ──────────────────────

  const purchasesWithPayments = useMemo<PurchaseWithPayment[]>(() => {
    return purchases.map(purchase => {
      const pPayments = payments.filter(p => p.purchaseId === purchase.id);
      const totalPaid = pPayments.reduce(
        (sum, p) => sum + (p.paidAmount || 0),
        0,
      );
      const remainingAmount = (purchase.totalCostWithShipping || 0) - totalPaid;
      return { ...purchase, totalPaid, remainingAmount };
    });
  }, [purchases, payments]);

  // ─── Filtering ────────────────────────────────────────────

  const filteredPurchases = useMemo<PurchaseWithPayment[]>(() => {
    let list = [...purchasesWithPayments];

    if (appliedSupplierId) {
      list = list.filter(p => p.supplierId === appliedSupplierId);
    }

    if (appliedCategoryId) {
      list = list.filter(p =>
        p.items?.some(item => {
          const fish = fishes.find(f => f.id === item.fishTypeId);
          return fish?.categoryId === appliedCategoryId;
        }),
      );
    }

    if (appliedFishTypeId) {
      list = list.filter(p =>
        p.items?.some(item => item.fishTypeId === appliedFishTypeId),
      );
    }

    if (appliedStartDate) {
      const start = new Date(appliedStartDate);
      if (!isNaN(start.getTime())) {
        list = list.filter(p => {
          const d = toDate(p.date);
          return d ? d >= start : false;
        });
      }
    }

    if (appliedEndDate) {
      const end = new Date(appliedEndDate);
      if (!isNaN(end.getTime())) {
        end.setHours(23, 59, 59, 999);
        list = list.filter(p => {
          const d = toDate(p.date);
          return d ? d <= end : false;
        });
      }
    }

    return list;
  }, [
    purchasesWithPayments,
    appliedSupplierId,
    appliedCategoryId,
    appliedFishTypeId,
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
        totalAmount: number;
        categoryId: string;
        categoryName: string;
      }
    > = {};

    filteredPurchases.forEach(purchase => {
      (purchase.items ?? []).forEach(item => {
        const fishId = item.fishTypeId;
        if (!fishTypeStats[fishId]) {
          const fish = fishes.find(f => f.id === fishId);
          const category = categories.find(c => c.id === fish?.categoryId);
          fishTypeStats[fishId] = {
            fishName: fish?.name || 'Bilinmeyen',
            totalQty: 0,
            totalAmount: 0,
            categoryId: fish?.categoryId || '',
            categoryName: category?.name || 'Kategori Yok',
          };
        }
        fishTypeStats[fishId].totalQty += item.qty;
        fishTypeStats[fishId].totalAmount += item.lineTotal;
      });
    });

    const fishTypeArray = Object.entries(fishTypeStats)
      .map(([fishId, stats]) => ({ fishId, ...stats }))
      .sort((a, b) => b.totalAmount - a.totalAmount);

    // Group by category (same as web)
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
    const totalAmount = filteredPurchases.reduce(
      (sum, p) => sum + (p.totalCostWithShipping || 0),
      0,
    );
    const totalPaid = filteredPurchases.reduce(
      (sum, p) => sum + p.totalPaid,
      0,
    );
    const totalPayable = filteredPurchases.reduce(
      (sum, p) => sum + Math.max(0, p.remainingAmount),
      0,
    );

    return {
      fishTypeArray,
      categorizedFishTypes,
      totalFishTypes,
      totalQuantity,
      totalAmount,
      totalPaid,
      totalPayable,
    };
  }, [filteredPurchases, fishes, categories]);

  const pendingPurchases = useMemo(
    () => purchasesWithPayments.filter(p => p.remainingAmount > 0),
    [purchasesWithPayments],
  );

  // ─── Filtered fishes based on form selections ─────────────

  const formFilteredCategories = useMemo(() => {
    if (!formSupplierId) {
      return categories;
    }
    const selectedSupplier = suppliers.find(s => s.id === formSupplierId);
    if (!selectedSupplier) {
      return categories;
    }
    const supplierFish = fishes.filter(fish =>
      selectedSupplier.fishIds.includes(fish.id || ''),
    );
    const uniqueCategoryIds = [
      ...new Set(supplierFish.map(fish => fish.categoryId)),
    ];
    return categories.filter(cat => uniqueCategoryIds.includes(cat.id || ''));
  }, [formSupplierId, suppliers, categories, fishes]);

  const formFilteredFishes = useMemo(() => {
    if (!draftItem.categoryId) {
      return [];
    }
    let filtered = fishes.filter(
      fish => fish.categoryId === draftItem.categoryId,
    );
    if (formSupplierId) {
      const selectedSupplier = suppliers.find(s => s.id === formSupplierId);
      if (selectedSupplier) {
        filtered = filtered.filter(fish =>
          selectedSupplier.fishIds.includes(fish.id || ''),
        );
      }
    }
    return filtered;
  }, [draftItem.categoryId, fishes, formSupplierId, suppliers]);

  // ─── Filter handlers ─────────────────────────────────────

  const handleApplyFilter = () => {
    setAppliedSupplierId(draftSupplierId);
    setAppliedCategoryId(draftCategoryId);
    setAppliedFishTypeId(draftFishTypeId);
    setAppliedStartDate(draftStartDate);
    setAppliedEndDate(draftEndDate);
  };

  const handleClearFilter = () => {
    setDraftSupplierId('');
    setDraftCategoryId('');
    setDraftFishTypeId('');
    setDraftStartDate('');
    setDraftEndDate('');
    setAppliedSupplierId('');
    setAppliedCategoryId('');
    setAppliedFishTypeId('');
    setAppliedStartDate('');
    setAppliedEndDate('');
  };

  const openFilterSheet = () => {
    setDraftSupplierId(appliedSupplierId);
    setDraftCategoryId(appliedCategoryId);
    setDraftFishTypeId(appliedFishTypeId);
    setDraftStartDate(appliedStartDate);
    setDraftEndDate(appliedEndDate);
    setFilterSheetVisible(true);
  };

  // ─── Add/Edit Purchase handlers ───────────────────────────

  const resetForm = () => {
    setFormDate(todayStr());
    setFormSupplierId('');
    setFormTravelCost('');
    setFormNotes('');
    setPurchaseItems([]);
    setEditingPurchaseId(null);
  };

  const handleOpenAddSheet = () => {
    resetForm();
    setAddSheetVisible(true);
  };

  const handleOpenEditSheet = (purchase: PurchaseWithPayment) => {
    const dateObj = toDate(purchase.date);
    setFormDate(
      dateObj
        ? `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(
            2,
            '0',
          )}-${String(dateObj.getDate()).padStart(2, '0')}`
        : todayStr(),
    );
    setFormSupplierId(purchase.supplierId || '');
    setFormTravelCost(purchase.travelCost ? String(purchase.travelCost) : '');
    setFormNotes(purchase.notes || '');
    setPurchaseItems(purchase.items || []);
    setEditingPurchaseId(purchase.id || null);
    setAddSheetVisible(true);
  };

  const handleSavePurchase = async () => {
    if (!formSupplierId) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Tedarikçi seçiniz',
        buttonTitle: 'Tamam',
      });
      return;
    }
    if (purchaseItems.length === 0) {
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
      const purchaseDate = new Date(formDate);
      const year = purchaseDate.getFullYear();
      const month = String(purchaseDate.getMonth() + 1).padStart(2, '0');
      const monthKey = `${year}-${month}`;

      const grossTotal = purchaseItems.reduce(
        (sum, item) => sum + item.lineTotal,
        0,
      );
      const travelCost = Number(formTravelCost) || 0;
      const totalCostWithShipping = grossTotal + travelCost;

      const purchaseData: Omit<Purchase, 'id' | 'createdAt'> = {
        date: Timestamp.fromDate(purchaseDate),
        monthKey,
        year,
        items: purchaseItems,
        grossTotal,
        totalCostWithShipping,
        createdBy: '',
      };

      if (formSupplierId) {
        purchaseData.supplierId = formSupplierId;
      }
      if (travelCost > 0) {
        purchaseData.travelCost = travelCost;
      }
      if (formNotes) {
        purchaseData.notes = formNotes;
      }

      if (editingPurchaseId) {
        await purchaseService.update(editingPurchaseId, purchaseData);
        notice({
          type: 'dialog',
          variant: 'success',
          title: 'Başarılı',
          message: 'Alış güncellendi',
          buttonTitle: 'Tamam',
        });
      } else {
        await purchaseService.add(purchaseData);
        notice({
          type: 'dialog',
          variant: 'success',
          title: 'Başarılı',
          message: 'Alış eklendi',
          buttonTitle: 'Tamam',
        });
      }

      setAddSheetVisible(false);
      resetForm();
      loadData(true);
    } catch (err) {
      console.error('Error saving purchase:', err);
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: err instanceof Error ? err.message : 'Alış kaydedilirken hata oluştu',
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
      fishTypeId: '',
      size: 'medium',
      qty: '1',
      unitPrice: '0',
      note: '',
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
    if (!draftItem.fishTypeId) {
      Alert.alert('Hata', 'Balık türü seçiniz');
      return;
    }
    const qty = Number(draftItem.qty) || 0;
    const unitPrice = Number(draftItem.unitPrice) || 0;
    if (qty < 1) {
      Alert.alert('Hata', 'Miktar en az 1 olmalı');
      return;
    }

    const newItem: PurchaseItem = {
      fishTypeId: draftItem.fishTypeId,
      size: draftItem.size,
      qty,
      unitPrice,
      lineTotal: qty * unitPrice,
      note: draftItem.note || undefined,
    };

    setPurchaseItems(prev => [...prev, newItem]);
    setAddItemSheetVisible(false);
    resetDraftItem();
  };

  const handleRemoveItem = (index: number) => {
    setPurchaseItems(prev => prev.filter((_, i) => i !== index));
  };

  // ─── Payment handlers ────────────────────────────────────

  const handleOpenPaymentSheet = (
    purchase: PurchaseWithPayment,
    amount?: number,
  ) => {
    setSelectedPurchase(purchase);
    setPaymentAmount(amount ? String(amount) : '');
    setPaymentNotes(
      amount && amount >= purchase.remainingAmount ? 'Tam Ödeme' : '',
    );
    setPaymentSheetVisible(true);
  };

  const handleConfirmPayment = async () => {
    if (!selectedPurchase) {
      return;
    }
    const amount = Number(paymentAmount) || 0;
    if (amount <= 0) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Lütfen geçerli bir tutar giriniz',
        buttonTitle: 'Tamam',
      });
      return;
    }
    if (amount > selectedPurchase.remainingAmount + 0.01) {
      notice({
        type: 'dialog',
        variant: 'error',
        title: 'Hata',
        message: 'Ödeme tutarı kalan tutardan fazla olamaz',
        buttonTitle: 'Tamam',
      });
      return;
    }

    const supplier = suppliers.find(s => s.id === selectedPurchase.supplierId);

    notice({
      type: 'confirm',
      variant: 'warning',
      catchOnCancel: true,
      title: 'Ödeme Onayla',
      message: `${supplier?.name || 'Tedarikçi'} - ${formatCurrency(
        amount,
      )} ödeme yapılacak. Onaylıyor musunuz?`,
      buttonTitle: 'Öde',
      cancelTitle: 'İptal',
    })
      .then(async () => {
        try {
          await purchaseService.addPayment({
            purchaseId: selectedPurchase.id || '',
            supplierId: selectedPurchase.supplierId,
            supplierName: supplier?.name || 'Bilinmeyen Tedarikçi',
            purchaseTotal: selectedPurchase.totalCostWithShipping,
            paidAmount: amount,
            date: Timestamp.now(),
            notes:
              paymentNotes ||
              (amount >= selectedPurchase.remainingAmount
                ? 'Tam Ödeme'
                : 'Kısmi Ödeme'),
          });
          notice({
            type: 'dialog',
            variant: 'success',
            title: 'Başarılı',
            message: 'Ödeme başarıyla kaydedildi',
            buttonTitle: 'Tamam',
          });
          setPaymentSheetVisible(false);
          setSelectedPurchase(null);
          loadData(true);
        } catch (err) {
          console.error('Payment error:', err);
          notice({
            type: 'dialog',
            variant: 'error',
            title: 'Hata',
            message: 'Ödeme eklenirken hata oluştu',
            buttonTitle: 'Tamam',
          });
        }
      })
      .catch(() => {});
  };

  // ─── Delete handler ───────────────────────────────────────

  const handleDeletePurchase = (purchase: PurchaseWithPayment) => {
    const supplier = suppliers.find(s => s.id === purchase.supplierId);
    notice({
      type: 'confirm',
      variant: 'warning',
      catchOnCancel: true,
      title: 'Alışı Sil',
      message: `${supplier?.name || 'Tedarikçi'} - ${formatDate(
        purchase.date,
      )} tarihli alışı silmek istediğinize emin misiniz?`,
      buttonTitle: 'Sil',
      cancelTitle: 'İptal',
    })
      .then(async () => {
        try {
          await purchaseService.delete(purchase.id!);
          notice({
            type: 'dialog',
            variant: 'success',
            title: 'Başarılı',
            message: 'Alış silindi',
            buttonTitle: 'Tamam',
          });
          loadData(true);
        } catch (err) {
          console.error('Delete error:', err);
          notice({
            type: 'dialog',
            variant: 'error',
            title: 'Hata',
            message: 'Alış silinirken hata oluştu',
            buttonTitle: 'Tamam',
          });
        }
      })
      .catch(() => {});
  };

  // ─── Fish selection auto-price ────────────────────────────

  useEffect(() => {
    if (draftItem.fishTypeId) {
      const selectedFish = fishes.find(f => f.id === draftItem.fishTypeId);
      if (selectedFish && selectedFish.unitPrice) {
        setDraftItem(prev => ({
          ...prev,
          unitPrice: String(selectedFish.unitPrice),
        }));
      }
    }
  }, [draftItem.fishTypeId, fishes]);

  // ─── Payment history ──────────────────────────────────────

  const paymentHistory = useMemo(() => {
    return payments.map(p => ({
      ...p,
      dateStr: formatDate(p.date),
    }));
  }, [payments]);

  // ─── Form totals ──────────────────────────────────────────

  const formGrossTotal = purchaseItems.reduce(
    (sum, item) => sum + item.lineTotal,
    0,
  );
  const formTravelCostNum = Number(formTravelCost) || 0;
  const formTotalCost = formGrossTotal + formTravelCostNum;

  // ─── renderItem: Alışlar Tab ──────────────────────────────

  const renderPurchaseItem = ({ item }: { item: PurchaseWithPayment }) => {
    const isExpanded = expandedId === item.id;
    const supplier = suppliers.find(s => s.id === item.supplierId);
    const isFullyPaid = item.remainingAmount <= 0.01;

    return (
      <View style={styles.card}>
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => setExpandedId(isExpanded ? null : item.id ?? null)}
        >
          <View style={styles.cardRow}>
            <View style={styles.cardRowLeft}>
              <Text style={styles.cardSupplier}>
                {supplier?.name || 'Bilinmeyen Tedarikçi'}
              </Text>
              <Text style={styles.cardDate}>
                Tarih: {formatDate(item.date)}
              </Text>
              <Text style={styles.cardMeta}>
                Ürün Sayısı: {item.items?.length || 0}
              </Text>
            </View>
            <View style={styles.cardRowRight}>
              <TouchableOpacity
                style={[styles.actionBtn, styles.editBtn]}
                onPress={() => handleOpenEditSheet(item)}
                activeOpacity={0.7}
              >
                <Icon name="edit-2" size={16} color={colors.primary.main} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.deleteBtn]}
                onPress={() => handleDeletePurchase(item)}
                activeOpacity={0.7}
              >
                <Icon name="trash-2" size={16} color={colors.error[700]} />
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
                {formatCurrency(item.grossTotal)}
              </Text>
            </View>
            {(item.travelCost ?? 0) > 0 && (
              <View style={styles.summaryItem}>
                <Text style={styles.summaryLabel}>Yol Parası</Text>
                <Text style={styles.summaryValue}>
                  {formatCurrency(item.travelCost)}
                </Text>
              </View>
            )}
            <View style={styles.summaryItem}>
              <Text style={styles.summaryLabel}>Toplam Maliyet</Text>
              <Text style={styles.summaryValueBold}>
                {formatCurrency(item.totalCostWithShipping)}
              </Text>
            </View>
          </View>

          {/* Payment status */}
          <View style={styles.paymentRow}>
            <View
              style={[
                styles.statusChip,
                isFullyPaid ? styles.statusChipPaid : styles.statusChipPending,
              ]}
            >
              <Text
                style={[
                  styles.statusChipText,
                  isFullyPaid
                    ? styles.statusChipTextPaid
                    : styles.statusChipTextPending,
                ]}
              >
                {isFullyPaid ? '✓ Ödendi' : 'Bekliyor'}
              </Text>
            </View>
            {!isFullyPaid && (
              <Text style={styles.remainingText}>
                Kalan: {formatCurrency(item.remainingAmount)}
              </Text>
            )}
          </View>
        </TouchableOpacity>

        {/* Expanded detail */}
        {isExpanded && (
          <View style={styles.expandedSection}>
            <View style={styles.divider} />

            {item.notes ? (
              <View style={styles.infoRow}>
                <Icon name="file-text" size={13} color={colors.neutral[500]} />
                <Text style={styles.infoText}>Not: {item.notes}</Text>
              </View>
            ) : null}

            <Text style={styles.sectionTitle}>Alınan Balıklar:</Text>
            {(item.items ?? []).map((fi, idx) => {
              const fish = fishes.find(f => f.id === fi.fishTypeId);
              const category = categories.find(c => c.id === fish?.categoryId);

              return (
                <View key={idx} style={styles.fishCard}>
                  <Text style={styles.fishName}>
                    {fish?.name || 'Bilinmeyen Balık'}
                  </Text>
                  <Text style={styles.fishDetail}>
                    {category?.name || '-'} | Boy:{' '}
                    {SIZE_LABELS[fi.size || 'medium'] || 'Medium'} | Miktar:{' '}
                    {fi.qty} | Birim: {formatCurrency(fi.unitPrice)} | Toplam:{' '}
                    {formatCurrency(fi.lineTotal)}
                  </Text>
                  {fi.note ? (
                    <Text style={styles.fishNote}>Not: {fi.note}</Text>
                  ) : null}
                </View>
              );
            })}

            {/* Quick payment actions in expanded section */}
            {!isFullyPaid && (
              <View style={styles.expandedPayActions}>
                <TouchableOpacity
                  style={styles.partialPayBtnSmall}
                  onPress={() => handleOpenPaymentSheet(item)}
                  activeOpacity={0.8}
                >
                  <Icon
                    name="credit-card"
                    size={13}
                    color={colors.primary.main}
                  />
                  <Text style={styles.partialPayTextSmall}>Kısmi Ödeme</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.fullPayBtnSmall}
                  onPress={() =>
                    handleOpenPaymentSheet(item, item.remainingAmount)
                  }
                  activeOpacity={0.8}
                >
                  <Icon
                    name="check-circle"
                    size={13}
                    color={colors.common.white}
                  />
                  <Text style={styles.fullPayTextSmall}>Tümünü Öde</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        )}
      </View>
    );
  };

  // ─── renderItem: Ödenecekler Tab ──────────────────────────

  const renderPendingItem = ({ item }: { item: PurchaseWithPayment }) => {
    const supplier = suppliers.find(s => s.id === item.supplierId);

    return (
      <View style={styles.card}>
        <View style={styles.cardRow}>
          <View style={styles.cardRowLeft}>
            <Text style={styles.cardSupplier}>
              {supplier?.name || 'Bilinmeyen Tedarikçi'}
            </Text>
            <Text style={styles.cardDate}>
              Alış Tarihi: {formatDate(item.date)}
            </Text>
          </View>
        </View>

        <View style={styles.pendingAmountRow}>
          <View style={styles.pendingAmountItem}>
            <Text style={styles.pendingAmountLabel}>Toplam Tutar</Text>
            <Text style={styles.pendingAmountValue}>
              {formatCurrency(item.totalCostWithShipping)}
            </Text>
          </View>
          <View style={styles.pendingAmountItem}>
            <Text style={styles.pendingAmountLabel}>Ödenen</Text>
            <View style={styles.chipInfo}>
              <Text style={styles.chipInfoText}>
                {formatCurrency(item.totalPaid)}
              </Text>
            </View>
          </View>
          <View style={styles.pendingAmountItem}>
            <Text style={styles.pendingAmountLabel}>Kalan</Text>
            <View style={styles.chipWarning}>
              <Text style={styles.chipWarningText}>
                {formatCurrency(item.remainingAmount)}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.pendingActions}>
          <TouchableOpacity
            style={styles.partialPayBtn}
            onPress={() => handleOpenPaymentSheet(item)}
            activeOpacity={0.8}
          >
            <Icon name="credit-card" size={14} color={colors.primary.main} />
            <Text style={styles.partialPayText}>Kısmi Ödeme</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.fullPayBtn}
            onPress={() => handleOpenPaymentSheet(item, item.remainingAmount)}
            activeOpacity={0.8}
          >
            <Icon name="check-circle" size={14} color={colors.common.white} />
            <Text style={styles.fullPayText}>Tümünü Öde</Text>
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
          {currentTab === 'purchases'
            ? `${filteredPurchases.length} alış`
            : `${pendingPurchases.length} ödenecek`}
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
            <Text style={styles.addButtonText}>Yeni Alış</Text>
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
          <View style={[styles.statCard, styles.statCardWarning]}>
            <Icon name="dollar-sign" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {formatCurrency(statistics.totalAmount)}
            </Text>
            <Text style={styles.statLabelWhite}>Toplam Tutar</Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <View style={[styles.statCard, styles.statCardSuccess]}>
            <Icon name="check-circle" size={16} color={colors.success[700]} />
            <Text style={styles.statValueDark}>
              {formatCurrency(statistics.totalPaid)}
            </Text>
            <Text style={styles.statLabel}>Toplam Ödenen</Text>
          </View>
          <View style={[styles.statCard, styles.statCardError]}>
            <Icon name="credit-card" size={16} color={colors.common.white} />
            <Text style={styles.statValueWhite}>
              {formatCurrency(statistics.totalPayable)}
            </Text>
            <Text style={styles.statLabelWhite}>Toplam Ödenecek</Text>
          </View>
        </View>
      </View>

      {/* 3. Fish Category Details (Collapsible - same as web) */}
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
          style={[styles.tab, currentTab === 'purchases' && styles.tabActive]}
          onPress={() => setCurrentTab('purchases')}
          activeOpacity={0.8}
        >
          <Text
            style={[
              styles.tabText,
              currentTab === 'purchases' && styles.tabTextActive,
            ]}
          >
            Alışlar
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
              Ödenecekler
            </Text>
            {pendingPurchases.length > 0 && (
              <View style={styles.tabBadge}>
                <Text style={styles.tabBadgeText}>
                  {pendingPurchases.length}
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>
      </View>

      {/* 5. List */}
      {loading ? (
        <SkeletonList count={5} />
      ) : currentTab === 'purchases' ? (
        <FlatList
          data={filteredPurchases}
          keyExtractor={item => item.id!}
          renderItem={renderPurchaseItem}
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
              <Icon name="shopping-bag" size={48} color={colors.neutral[400]} />
              <Text style={styles.emptyText}>
                {activeFilterCount > 0
                  ? 'Filtreye uygun alış bulunamadı'
                  : 'Henüz alış kaydı bulunmuyor'}
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={pendingPurchases}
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
                Ödenecek alış bulunmamaktadır
              </Text>
            </View>
          }
          ListFooterComponent={
            paymentHistory.length > 0 ? (
              <View style={styles.paymentHistorySection}>
                <Text style={styles.paymentHistoryTitle}>Ödeme Geçmişi</Text>
                {paymentHistory.map(payment => (
                  <View key={payment.id} style={styles.paymentHistoryCard}>
                    <View style={styles.paymentHistoryRow}>
                      <View style={styles.paymentHistoryLeft}>
                        <Text style={styles.paymentHistoryName}>
                          {payment.supplierName}
                        </Text>
                        <Text style={styles.paymentHistoryDate}>
                          {payment.dateStr}
                        </Text>
                      </View>
                      <View style={styles.chipSuccess}>
                        <Text style={styles.chipSuccessText}>
                          {formatCurrency(payment.paidAmount)}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.paymentHistoryDetails}>
                      <Text style={styles.paymentHistoryMeta}>
                        Alış Toplamı: {formatCurrency(payment.purchaseTotal)}
                      </Text>
                      {payment.notes ? (
                        <Text style={styles.paymentHistoryMeta}>
                          Not: {payment.notes}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                ))}
              </View>
            ) : null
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
        {/* Supplier */}
        <View style={styles.filterField}>
          <Text style={styles.filterLabel}>Tedarikçi</Text>
          {renderChipSelector(
            suppliers.map(s => ({ id: s.id ?? '', label: s.name })),
            draftSupplierId,
            setDraftSupplierId,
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
            draftFishTypeId,
            setDraftFishTypeId,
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
      {/* 7. Add/Edit Purchase BottomSheet                       */}
      {/* ══════════════════════════════════════════════════════ */}
      <BottomSheet
        visible={addSheetVisible}
        onClose={() => {
          setAddSheetVisible(false);
          resetForm();
        }}
        title={editingPurchaseId ? 'Alışı Düzenle' : 'Yeni Alış Ekle'}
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

          {/* Supplier */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Tedarikçi *</Text>
            <View style={styles.selectList}>
              {suppliers.map(s => (
                <TouchableOpacity
                  key={s.id}
                  style={[
                    styles.selectOption,
                    formSupplierId === s.id && styles.selectOptionActive,
                  ]}
                  onPress={() => setFormSupplierId(s.id ?? '')}
                >
                  <Text
                    style={[
                      styles.selectOptionText,
                      formSupplierId === s.id && styles.selectOptionTextActive,
                    ]}
                  >
                    {s.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Travel Cost */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Yol Parası</Text>
            <TextInput
              style={styles.formInput}
              value={formTravelCost}
              onChangeText={setFormTravelCost}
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
                Ürünler ({purchaseItems.length})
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

            {purchaseItems.map((item, index) => {
              const fish = fishes.find(f => f.id === item.fishTypeId);
              const category = categories.find(c => c.id === fish?.categoryId);
              return (
                <View key={index} style={styles.itemCard}>
                  <View style={styles.itemCardContent}>
                    <Text style={styles.itemCardName}>
                      {fish?.name || 'Bilinmeyen'}
                    </Text>
                    <Text style={styles.itemCardDetail}>
                      {category?.name || '-'} |{' '}
                      {SIZE_LABELS[item.size || 'medium']} | {item.qty} adet |{' '}
                      {formatCurrency(item.unitPrice)} | Toplam:{' '}
                      {formatCurrency(item.lineTotal)}
                    </Text>
                    {item.note ? (
                      <Text style={styles.itemCardNote}>Not: {item.note}</Text>
                    ) : null}
                  </View>
                  <TouchableOpacity
                    style={styles.itemRemoveBtn}
                    onPress={() => handleRemoveItem(index)}
                    activeOpacity={0.7}
                  >
                    <Icon name="x" size={16} color={colors.error[700]} />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          {/* Financial Summary */}
          {purchaseItems.length > 0 && (
            <View style={styles.formSummary}>
              <View style={styles.formSummaryRow}>
                <Text style={styles.formSummaryLabel}>Ara Toplam:</Text>
                <Text style={styles.formSummaryValue}>
                  {formatCurrency(formGrossTotal)}
                </Text>
              </View>
              {formTravelCostNum > 0 && (
                <View style={styles.formSummaryRow}>
                  <Text style={styles.formSummaryLabel}>Yol Parası:</Text>
                  <Text style={styles.formSummaryValue}>
                    {formatCurrency(formTravelCostNum)}
                  </Text>
                </View>
              )}
              <View style={[styles.formSummaryRow, styles.formSummaryTotal]}>
                <Text style={styles.formSummaryTotalLabel}>
                  Toplam Maliyet:
                </Text>
                <Text style={styles.formSummaryTotalValue}>
                  {formatCurrency(formTotalCost)}
                </Text>
              </View>
            </View>
          )}

          {/* Save Button */}
          <TouchableOpacity
            style={[
              styles.saveBtn,
              (saving || purchaseItems.length === 0) && styles.saveBtnDisabled,
            ]}
            onPress={handleSavePurchase}
            activeOpacity={0.8}
            disabled={saving || purchaseItems.length === 0}
          >
            <Text style={styles.saveBtnText}>
              {saving
                ? 'Kaydediliyor...'
                : editingPurchaseId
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
              {formFilteredCategories.map(cat => (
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
                      fishTypeId: '',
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
                      draftItem.fishTypeId === fish.id &&
                        styles.selectOptionActive,
                    ]}
                    onPress={() =>
                      setDraftItem(prev => ({
                        ...prev,
                        fishTypeId: fish.id ?? '',
                      }))
                    }
                  >
                    <Text
                      style={[
                        styles.selectOptionText,
                        draftItem.fishTypeId === fish.id &&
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

          {/* Qty */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Miktar *</Text>
            <TextInput
              style={styles.formInput}
              value={draftItem.qty}
              onChangeText={v => setDraftItem(prev => ({ ...prev, qty: v }))}
              keyboardType="numeric"
              placeholder="1"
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

          {/* Note */}
          <View style={styles.formField}>
            <Text style={styles.formLabel}>Not</Text>
            <TextInput
              style={styles.formInput}
              value={draftItem.note}
              onChangeText={v => setDraftItem(prev => ({ ...prev, note: v }))}
              placeholder="Not ekle..."
              placeholderTextColor={colors.neutral[500]}
            />
          </View>

          {/* Line total preview */}
          {Number(draftItem.qty) > 0 && Number(draftItem.unitPrice) > 0 && (
            <View style={styles.linePreview}>
              <Text style={styles.linePreviewLabel}>Satır Toplamı:</Text>
              <Text style={styles.linePreviewValue}>
                {formatCurrency(
                  Number(draftItem.qty) * Number(draftItem.unitPrice),
                )}
              </Text>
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
      {/* 9. Payment BottomSheet                                 */}
      {/* ══════════════════════════════════════════════════════ */}
      <BottomSheet
        visible={paymentSheetVisible}
        onClose={() => {
          setPaymentSheetVisible(false);
          setSelectedPurchase(null);
        }}
        title="Ödeme Ekle"
      >
        {selectedPurchase && (
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.paymentInfo}>
              <Text style={styles.paymentInfoLabel}>Tedarikçi</Text>
              <Text style={styles.paymentInfoValue}>
                {suppliers.find(s => s.id === selectedPurchase.supplierId)
                  ?.name || 'Bilinmeyen'}
              </Text>
            </View>
            <View style={styles.paymentInfoRow}>
              <View style={styles.paymentInfoCol}>
                <Text style={styles.paymentInfoLabel}>Alış Toplamı</Text>
                <Text style={styles.paymentInfoValue}>
                  {formatCurrency(selectedPurchase.totalCostWithShipping)}
                </Text>
              </View>
              <View style={styles.paymentInfoCol}>
                <Text style={styles.paymentInfoLabel}>Ödenen</Text>
                <Text style={styles.paymentInfoValue}>
                  {formatCurrency(selectedPurchase.totalPaid)}
                </Text>
              </View>
            </View>
            <View style={styles.paymentRemainingBox}>
              <Text style={styles.paymentRemainingLabel}>Kalan Tutar</Text>
              <Text style={styles.paymentRemainingValue}>
                {formatCurrency(selectedPurchase.remainingAmount)}
              </Text>
            </View>

            {/* Quick amount buttons */}
            <View style={styles.quickAmountRow}>
              <TouchableOpacity
                style={styles.quickAmountBtn}
                onPress={() =>
                  setPaymentAmount(
                    String(
                      Math.round((selectedPurchase.remainingAmount / 4) * 100) /
                        100,
                    ),
                  )
                }
              >
                <Text style={styles.quickAmountText}>%25</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickAmountBtn}
                onPress={() =>
                  setPaymentAmount(
                    String(
                      Math.round((selectedPurchase.remainingAmount / 2) * 100) /
                        100,
                    ),
                  )
                }
              >
                <Text style={styles.quickAmountText}>%50</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.quickAmountBtn}
                onPress={() =>
                  setPaymentAmount(
                    String(
                      Math.round(
                        selectedPurchase.remainingAmount * 0.75 * 100,
                      ) / 100,
                    ),
                  )
                }
              >
                <Text style={styles.quickAmountText}>%75</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.quickAmountBtn, styles.quickAmountBtnFull]}
                onPress={() =>
                  setPaymentAmount(String(selectedPurchase.remainingAmount))
                }
              >
                <Text
                  style={[styles.quickAmountText, styles.quickAmountTextFull]}
                >
                  Tümü
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>Ödeme Tutarı *</Text>
              <TextInput
                style={styles.formInput}
                value={paymentAmount}
                onChangeText={setPaymentAmount}
                keyboardType="numeric"
                placeholder="0.00"
                placeholderTextColor={colors.neutral[500]}
              />
            </View>

            <View style={styles.formField}>
              <Text style={styles.formLabel}>Not</Text>
              <TextInput
                style={[styles.formInput, styles.formInputMultiline]}
                value={paymentNotes}
                onChangeText={setPaymentNotes}
                placeholder="Ödeme notu..."
                placeholderTextColor={colors.neutral[500]}
                multiline
                numberOfLines={2}
              />
            </View>

            <TouchableOpacity
              style={styles.payConfirmBtn}
              onPress={handleConfirmPayment}
              activeOpacity={0.8}
            >
              <Icon name="check-circle" size={16} color={colors.common.white} />
              <Text style={styles.payConfirmBtnText}>Ödeme Yap</Text>
            </TouchableOpacity>
          </KeyboardAvoidingView>
        )}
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
  statCardWarning: { backgroundColor: colors.warning[700] },
  statCardSuccess: { backgroundColor: colors.success[200] },
  statCardError: { backgroundColor: colors.error[700] },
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

  // Card (Alışlar tab)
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
  cardSupplier: {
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

  // Payment status
  paymentRow: {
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
  statusChipPending: { backgroundColor: colors.warning[200] },
  statusChipText: { fontSize: 11, fontWeight: '600' },
  statusChipTextPaid: { color: colors.success[700] },
  statusChipTextPending: { color: colors.warning[700] },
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
  fishName: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.dark[800],
  },
  fishDetail: {
    fontSize: 11,
    color: colors.neutral[500],
    marginTop: 2,
  },
  fishNote: {
    fontSize: 11,
    color: colors.neutral[400],
    fontStyle: 'italic',
    marginTop: 2,
  },
  expandedPayActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  partialPayBtnSmall: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.primary.main,
  },
  partialPayTextSmall: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.primary.main,
  },
  fullPayBtnSmall: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    backgroundColor: colors.success[700],
  },
  fullPayTextSmall: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.common.white,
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
  chipSuccess: {
    backgroundColor: colors.success[200],
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: borderRadius.xxl,
  },
  chipSuccessText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.success[700],
  },
  pendingActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  partialPayBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.primary.main,
  },
  partialPayText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary.main,
  },
  fullPayBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    backgroundColor: colors.success[700],
  },
  fullPayText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.common.white,
  },

  // Action buttons
  actionBtn: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtn: { backgroundColor: colors.primary[200] },
  deleteBtn: { backgroundColor: colors.error[200] },

  // Payment history
  paymentHistorySection: { marginTop: spacing.xl },
  paymentHistoryTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.dark[800],
    marginBottom: spacing.md,
  },
  paymentHistoryCard: {
    backgroundColor: colors.grey[50],
    borderRadius: borderRadius.xl,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.grey[200],
  },
  paymentHistoryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  paymentHistoryLeft: { flex: 1 },
  paymentHistoryName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.dark[800],
  },
  paymentHistoryDate: {
    fontSize: 11,
    color: colors.neutral[500],
    marginTop: 2,
  },
  paymentHistoryDetails: { gap: 2 },
  paymentHistoryMeta: {
    fontSize: 12,
    color: colors.neutral[600],
  },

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
  itemCardNote: {
    fontSize: 11,
    color: colors.neutral[400],
    fontStyle: 'italic',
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
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.success[200],
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  linePreviewLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.success[700],
  },
  linePreviewValue: {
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

  // Payment BottomSheet
  paymentInfo: { marginBottom: spacing.md },
  paymentInfoLabel: {
    fontSize: 11,
    color: colors.neutral[500],
    fontWeight: '500',
    marginBottom: 2,
  },
  paymentInfoValue: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.dark[800],
  },
  paymentInfoRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.md,
  },
  paymentInfoCol: { flex: 1 },
  paymentRemainingBox: {
    backgroundColor: colors.warning[200],
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    alignItems: 'center',
  },
  paymentRemainingLabel: {
    fontSize: 11,
    color: colors.warning[700],
    fontWeight: '500',
    marginBottom: 2,
  },
  paymentRemainingValue: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.warning[900],
  },
  quickAmountRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  quickAmountBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.grey[300],
    backgroundColor: colors.common.white,
  },
  quickAmountBtnFull: {
    backgroundColor: colors.success[200],
    borderColor: colors.success[700],
  },
  quickAmountText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.neutral[700],
  },
  quickAmountTextFull: {
    color: colors.success[700],
  },
  payConfirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: colors.success[700],
    borderRadius: borderRadius.lg,
    paddingVertical: 14,
    marginBottom: spacing.md,
  },
  payConfirmBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.common.white,
  },
});
