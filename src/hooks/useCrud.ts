import { useState, useCallback, useRef, useMemo } from 'react';
import { useNotice } from '../components/Notice';

/* ─── Types ─── */

export interface UseCrudConfig<TItem, TValues = Record<string, unknown>> {
  /** Primary data fetch */
  fetchFn: () => Promise<TItem[]>;
  /** Create new item */
  addFn: (values: TValues) => Promise<unknown>;
  /** Update existing item */
  updateFn: (id: string, values: TValues) => Promise<unknown>;
  /** Delete item */
  deleteFn: (id: string) => Promise<void>;
  /** Entity display name for notice messages (e.g. "Kategori", "Balık türü") */
  entityName: string;
  /** Key to extract id from item. Default: 'id' */
  idField?: string;
  /** Keys to search/filter on (client-side) */
  searchKeys?: (keyof TItem)[];
  /** Optional secondary data fetch (e.g. categories for a species screen) */
  auxiliaryFetchFn?: () => Promise<unknown>;
  /** External filter function applied after searchKeys filter */
  filterFn?: (item: TItem) => boolean;
  /** Number of active filters (for badge display) */
  activeFilterCount?: number;
}

export interface UseCrudReturn<TItem> {
  /** Original data list */
  data: TItem[];
  /** Filtered data by search term */
  filteredData: TItem[];
  /** Auxiliary data from secondary fetch */
  auxiliaryData: unknown;
  /** Initial loading */
  loading: boolean;
  /** Pull-to-refresh state */
  refreshing: boolean;
  /** Save in progress */
  saving: boolean;
  /** Is the bottom sheet open */
  modalVisible: boolean;
  /** The item being edited (null = add mode) */
  editingItem: TItem | null;
  /** Current search text */
  searchTerm: string;
  /** Set search text */
  setSearchTerm: (text: string) => void;
  /** Load/reload data */
  load: (silent?: boolean) => Promise<void>;
  /** Pull-to-refresh handler */
  onRefresh: () => void;
  /** Open sheet in add mode */
  openAdd: () => void;
  /** Open sheet in edit mode */
  openEdit: (item: TItem) => void;
  /** Close the sheet */
  closeModal: () => void;
  /** Save (add or update) */
  handleSave: (values: Record<string, unknown>, transformFn?: (values: Record<string, unknown>) => Record<string, unknown>) => Promise<void>;
  /** Confirm + delete */
  handleDelete: (item: TItem, messageBuilder?: (item: TItem) => string) => void;
  /** Number of active filters passed to config */
  activeFilterCount: number;
}

/* ─── Hook ─── */

export function useCrud<TItem>(
  config: UseCrudConfig<TItem>,
): UseCrudReturn<TItem> {
  const {
    fetchFn,
    addFn,
    updateFn,
    deleteFn,
    entityName,
    idField = 'id',
    searchKeys = [],
    auxiliaryFetchFn,
    filterFn,
    activeFilterCount = 0,
  } = config;

  const notice = useNotice();

  const [data, setData] = useState<TItem[]>([]);
  const [auxiliaryData, setAuxiliaryData] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<TItem | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  // Prevent stale notice ref in callbacks
  const noticeRef = useRef(notice);
  noticeRef.current = notice;

  /* ─── Load ─── */

  const load = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      try {
        const promises: [Promise<TItem[]>, Promise<unknown>?] = [fetchFn()];
        if (auxiliaryFetchFn) {
          promises.push(auxiliaryFetchFn());
        }
        const results = await Promise.all(promises);
        setData(results[0]);
        if (results.length > 1) {
          setAuxiliaryData(results[1]);
        }
      } catch {
        noticeRef.current({
          variant: 'error',
          title: 'Hata',
          message: `${entityName} verileri yüklenemedi`,
          icon: 'alert-circle',
        });
      } finally {
        if (!silent) {
          setLoading(false);
        }
        setRefreshing(false);
      }
    },
    [fetchFn, auxiliaryFetchFn, entityName],
  );

  /* ─── Refresh ─── */

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load(true);
  }, [load]);

  /* ─── Search / Filter ─── */

  const filteredData = useMemo(() => {
    let result = data;
    if (searchTerm.trim() && searchKeys.length > 0) {
      const term = searchTerm.toLowerCase().trim();
      result = result.filter(item =>
        searchKeys.some(key => {
          const val = (item as Record<string, unknown>)[key as string];
          return typeof val === 'string' && val.toLowerCase().includes(term);
        }),
      );
    }
    if (filterFn) {
      result = result.filter(filterFn);
    }
    return result;
  }, [data, searchTerm, searchKeys, filterFn]);

  /* ─── Modal Controls ─── */

  const openAdd = useCallback(() => {
    setEditingItem(null);
    setModalVisible(true);
  }, []);

  const openEdit = useCallback((item: TItem) => {
    setEditingItem(item);
    setModalVisible(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalVisible(false);
  }, []);

  /* ─── Save (Add / Update) ─── */

  const handleSave = useCallback(
    async (
      values: Record<string, unknown>,
      transformFn?: (values: Record<string, unknown>) => Record<string, unknown>,
    ) => {
      setSaving(true);
      try {
        const payload = transformFn ? transformFn(values) : values;
        const isEdit = !!editingItem;
        if (isEdit) {
          const id = (editingItem as Record<string, unknown>)[idField] as string | undefined;
          if (!id) {
            throw new Error(`${entityName} id bulunamadı`);
          }
          await updateFn(id, payload);
        } else {
          await addFn(payload);
        }
        await load(true);
        const msg = isEdit
          ? `${entityName} başarıyla güncellendi`
          : `${entityName} başarıyla eklendi`;
        setModalVisible(false);
        setTimeout(
          () =>
            noticeRef.current({
              variant: 'success',
              title: 'Başarılı',
              message: msg,
              icon: 'check-circle',
            }),
          0,
        );
      } catch {
        noticeRef.current({
          variant: 'error',
          title: 'Hata',
          message: 'İşlem gerçekleştirilemedi',
          icon: 'alert-circle',
        });
      } finally {
        setSaving(false);
      }
    },
    [editingItem, idField, entityName, addFn, updateFn, load],
  );

  /* ─── Delete ─── */

  const handleDelete = useCallback(
    (item: TItem, messageBuilder?: (item: TItem) => string) => {
      const itemName = messageBuilder
        ? messageBuilder(item)
        : `Bu ${entityName.toLowerCase()}`;

      noticeRef.current({
        type: 'confirm',
        variant: 'warning',
        catchOnCancel: true,
        title: `${entityName} Sil`,
        message: `"${itemName}" silmek istediğinize emin misiniz?\nBu işlem geri alınamaz.`,
        buttonTitle: 'Sil',
        cancelTitle: 'İptal',
        icon: 'alert-triangle',
      })
        .then(async () => {
          try {
            const id = (item as Record<string, unknown>)[idField] as string | undefined;
            if (!id) {
              throw new Error(`${entityName} id bulunamadı`);
            }
            await deleteFn(id);
            await load(true);
            noticeRef.current({
              variant: 'success',
              title: 'Başarılı',
              message: `${entityName} başarıyla silindi`,
              icon: 'check-circle',
            });
          } catch {
            noticeRef.current({
              variant: 'error',
              title: 'Hata',
              message: `${entityName} silinemedi`,
              icon: 'alert-circle',
            });
          }
        })
        .catch(() => {});
    },
    [entityName, idField, deleteFn, load],
  );

  return {
    data,
    filteredData,
    auxiliaryData,
    loading,
    refreshing,
    saving,
    modalVisible,
    editingItem,
    searchTerm,
    setSearchTerm,
    load,
    onRefresh,
    openAdd,
    openEdit,
    closeModal,
    handleSave,
    handleDelete,
    activeFilterCount,
  };
}
