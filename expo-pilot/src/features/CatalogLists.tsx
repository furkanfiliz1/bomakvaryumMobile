import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { useDataV2 } from '../../../src/v2/mobile/data';
import { CategoryForm } from '../../../src/v2/mobile/ManagementScreens';
import { useRowRemoval } from '../components/RemoveAction';
import { deleteRecords } from '../../../src/v2/services/deleteService';
import { fishService } from '../../../src/services/fishService';
import { grades, gradeLabel } from '../../../src/v2/utils/partitions';
import { parseNumber, errorMessage } from '../../../src/v2/mobile/model';
import { Dialog, Choice, Field } from '../components/BusinessFormUI';
import { RecordList } from '../components/RecordList';
import { Button, Notice, money, styles } from '../components/ui';
import { db } from './firebase';

export type CatalogKind =
  | 'customers'
  | 'suppliers'
  | 'fish'
  | 'fish-categories'
  | 'expense-categories'
  | 'operators';
type Editable = Exclude<CatalogKind, 'operators' | 'expense-categories'>;
type Row = {
  id: string;
  name: string;
  type?: string;
  phone?: string;
  city?: string;
  address?: string;
  notes?: string;
  fishIds?: string[];
  description?: string;
  categoryId?: string;
  categoryName?: string;
  unitPrice?: number;
  gradePrices?: Record<string, number>;
  availableSizes?: ('small' | 'medium' | 'large')[];
};
const types = [
  { id: 'bireysel', name: 'Bireysel' },
  { id: 'petshop', name: 'Petshop' },
  { id: 'arabacı', name: 'Arabacı' },
];
const config = {
  customers: {
    title: 'Müşteriler',
    name: 'Müşteri',
    collection: 'customers',
    deleteKind: 'customer',
  },
  suppliers: {
    title: 'Tedarikçiler',
    name: 'Tedarikçi',
    collection: 'suppliers',
    deleteKind: 'supplier',
  },
  fish: {
    title: 'Balık türleri',
    name: 'Balık türü',
    collection: 'fishes',
    deleteKind: 'fish',
  },
  'fish-categories': {
    title: 'Balık kategorileri',
    name: 'Kategori',
    collection: 'fishCategories',
    deleteKind: 'fishCategory',
  },
} as const;

export function CatalogLists({ kind }: { kind: CatalogKind }) {
  const d = useDataV2();
  if (kind === 'operators')
    return (
      <RecordList
        title="İşletme kullanıcıları"
        searchLabel="Kullanıcı ara"
        rows={d.operators.rows.map((row) => ({
          id: row.id,
          title: row.username || 'Kullanıcı',
        }))}
        loading={!d.operators.ready}
        error={d.operators.error}
      />
    );
  if (kind === 'expense-categories') return <ExpenseCategories />;
  return <EditableCatalog kind={kind} />;
}

function ExpenseCategories() {
  const d = useDataV2();
  const removal = useRowRemoval();
  const [selected, setSelected] = useState<
    (typeof d.categories.rows)[number] | null
  >();
  return (
    <>
      <RecordList
        title="Gider kategorileri"
        searchLabel="Kategori ara"
        rows={d.categories.rows.map((row) => ({
          id: row.id,
          title: row.name,
          subtitle: row.description,
          value: row.isActive === false ? 'Pasif' : 'Aktif',
          status: row.isActive === false ? 'inactive' : 'active',
        }))}
        primary={{
          label: 'Durum',
          options: [
            { id: 'active', name: 'Aktif' },
            { id: 'inactive', name: 'Pasif' },
          ],
        }}
        loading={!d.categories.ready}
        error={d.categories.error}
        onAdd={d.categories.ready ? () => setSelected(null) : undefined}
        addLabel="Gider kategorisi ekle"
        rowActions={(id) => {
          const row = d.categories.rows.find((item) => item.id === id);
          return row
            ? [
                {
                  label: 'Düzenle',
                  icon: 'edit-2',
                  onPress: () => setSelected(row),
                },
                {
                  label: 'Sil',
                  icon: 'trash-2',
                  destructive: true,
                  onPress: () =>
                    removal.open({
                      title: row.name,
                      message:
                        'Gider kategorisi silinecek. Kullanılan kategoriler korunur.',
                      remove: async () => {
                        const failed = await deleteRecords('expenseCategory', [
                          id,
                        ]);
                        if (failed.has(id)) throw Error(failed.get(id));
                      },
                    }),
                },
              ]
            : [];
        }}
        open={(id) =>
          setSelected(d.categories.rows.find((row) => row.id === id))
        }
      />
      {removal.dialog}
      {selected !== undefined && (
        <CategoryForm item={selected} onClose={() => setSelected(undefined)} />
      )}
    </>
  );
}

function EditableCatalog({ kind }: { kind: Editable }) {
  const d = useDataV2();
  const removal = useRowRemoval();
  const categories = d.fishCategories;
  const [selected, setSelected] = useState<Row | null>();
  const meta = config[kind];
  const source =
    kind === 'customers'
      ? d.customers
      : kind === 'suppliers'
        ? d.suppliers
        : kind === 'fish'
          ? d.fish
          : categories;
  const rows = source.rows
    .filter((r) => r.id)
    .map((row) => ({ ...row, id: row.id! }) as Row);
  const hasCategory = kind === 'fish';
  return (
    <>
      <RecordList
        title={meta.title}
        searchLabel={meta.name + ' ara'}
        rows={rows
          .sort((a, b) => a.name.localeCompare(b.name, 'tr'))
          .map((row) => ({
            id: row.id,
            title: row.name,
            subtitle: [row.categoryName, row.city, row.phone, row.description]
              .filter(Boolean)
              .join(' · '),
            search: [row.address, row.notes].filter(Boolean).join(' '),
            value:
              kind === 'fish' && typeof row.unitPrice === 'number'
                ? money(row.unitPrice)
                : kind === 'customers'
                  ? types.find((t) => t.id === row.type)?.name
                  : undefined,
            status: row.type,
            tags: { city: row.city || '', category: row.categoryId || '' },
          }))}
        primary={
          kind === 'customers'
            ? { label: 'Müşteri tipi', options: types }
            : undefined
        }
        filters={
          hasCategory
            ? [
                {
                  key: 'category',
                  label: 'Kategori',
                  options: categories.rows.map(({ id, name }) => ({
                    id,
                    name,
                  })),
                },
              ]
            : kind === 'customers'
              ? [
                  {
                    key: 'city',
                    label: 'Şehir',
                    options: [
                      ...new Set(
                        rows.map((row) => row.city || '').filter(Boolean),
                      ),
                    ]
                      .sort()
                      .map((name) => ({ id: name, name })),
                  },
                ]
              : []
        }
        loading={!source.ready}
        error={source.error || (hasCategory ? categories.error : '')}
        onAdd={
          source.ready && (!hasCategory || categories.ready)
            ? () => setSelected(null)
            : undefined
        }
        addLabel={meta.name + ' ekle'}
        rowActions={(id) => {
          const row = rows.find((item) => item.id === id);
          return row
            ? [
                {
                  label: 'Düzenle',
                  icon: 'edit-2',
                  onPress: () => setSelected(row),
                },
                {
                  label: 'Sil',
                  icon: 'trash-2',
                  destructive: true,
                  onPress: () =>
                    removal.open({
                      title: row.name,
                      message:
                        'Kayıt silinecek. Başka işlemlere bağlı kayıtlar korunur.',
                      remove: async () => {
                        const failed = await deleteRecords(meta.deleteKind, [
                          id,
                        ]);
                        if (failed.has(id)) throw Error(failed.get(id));
                      },
                    }),
                },
              ]
            : [];
        }}
        open={(id) => setSelected(rows.find((row) => row.id === id))}
      />
      {removal.dialog}
      {selected !== undefined && (
        <CatalogForm
          kind={kind}
          row={selected}
          categories={categories.rows}
          fishes={d.fish.rows
            .filter((item) => item.id)
            .map((item) => ({ id: item.id!, name: item.name }))}
          onClose={() => setSelected(undefined)}
        />
      )}
    </>
  );
}

function CatalogForm({
  kind,
  row,
  categories,
  fishes,
  onClose,
}: {
  kind: Editable;
  row: Row | null;
  categories: Row[];
  fishes: { id: string; name: string }[];
  onClose: () => void;
}) {
  const meta = config[kind];
  const [value, setValue] = useState<Row>(
    row || { id: '', name: '', type: 'bireysel' },
  );
  const [price, setPrice] = useState(String(row?.unitPrice ?? ''));
  const [prices, setPrices] = useState<Record<string, string>>(
    Object.fromEntries(
      Object.entries(row?.gradePrices || {}).map(([grade, amount]) => [
        grade,
        String(amount),
      ]),
    ),
  );
  const [showPrices, setShowPrices] = useState(false);
  const [linked, setLinked] = useState('');
  const [busy, setBusy] = useState(false);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const operation = useRef('');
  const field = (
    key: 'name' | 'phone' | 'city' | 'address' | 'notes' | 'description',
    text: string,
  ) => setValue((previous) => ({ ...previous, [key]: text }));
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (remove && row) {
        const failed = await deleteRecords(meta.deleteKind, [row.id]);
        if (failed.has(row.id)) throw Error(failed.get(row.id));
      } else {
        const name = value.name.trim();
        if (kind === 'suppliers' && !value.fishIds?.length)
          throw Error('En az bir balık türü seçin.');
        if (!name) throw Error(meta.name + ' adı gerekli.');
        if (kind === 'fish') {
          const category = categories.find(
            (item) => item.id === value.categoryId,
          );
          if (!category) throw Error('Balık kategorisi seçin.');
          const input = {
            name,
            categoryId: category.id,
            categoryName: category.name,
            unitPrice: parseNumber(price || '0'),
            availableSizes: value.availableSizes || [],
            gradePrices: Object.fromEntries(
              Object.entries(prices)
                .filter(([, amount]) => amount.trim())
                .map(([grade, amount]) => [grade, parseNumber(amount)]),
            ),
          };
          if (row) await fishService.updateFish(row.id, input);
          else await saveRecord(meta.collection, operation, input);
        } else if (kind === 'fish-categories') {
          const input = { name, description: value.description?.trim() || '' };
          if (row) await fishService.updateCategory(row.id, input);
          else await saveRecord(meta.collection, operation, input);
        } else {
          const common = {
            name,
            phone: value.phone?.trim() || '',
            notes: value.notes?.trim() || '',
          };
          const payload =
            kind === 'customers'
              ? {
                  ...common,
                  type: value.type || 'bireysel',
                  city: value.city?.trim() || '',
                }
              : {
                  ...common,
                  address: value.address?.trim() || '',
                  fishIds: value.fishIds || [],
                };
          await saveRecord(meta.collection, operation, payload, row?.id);
        }
      }
      onClose();
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={row ? meta.name + ' düzenle' : meta.name + ' ekle'}
      onClose={onClose}
      busy={busy}
    >
      <Field
        label="Ad"
        value={value.name}
        onChangeText={(text) => field('name', text)}
        editable={!busy}
      />
      {kind === 'customers' && (
        <>
          <Choice
            label="Müşteri tipi"
            value={value.type || ''}
            options={types}
            onChange={(type) => setValue({ ...value, type })}
          />
          <Field
            label="Şehir"
            value={value.city || ''}
            onChangeText={(text) => field('city', text)}
            editable={!busy}
          />
        </>
      )}
      {(kind === 'customers' || kind === 'suppliers') && (
        <>
          <Field
            label="Telefon"
            value={value.phone || ''}
            onChangeText={(text) => field('phone', text)}
            keyboardType="phone-pad"
            editable={!busy}
          />
          <Field
            label="Not"
            value={value.notes || ''}
            onChangeText={(text) => field('notes', text)}
            editable={!busy}
          />
        </>
      )}
      {kind === 'suppliers' && (
        <>
          <Field
            label="Adres"
            value={value.address || ''}
            onChangeText={(text) => field('address', text)}
            editable={!busy}
          />
          <Choice
            label="Balık türü ekle"
            options={fishes.filter(
              (item) => !(value.fishIds || []).includes(item.id),
            )}
            value={linked}
            onChange={(id) => {
              setLinked('');
              setValue({ ...value, fishIds: [...(value.fishIds || []), id] });
            }}
          />
          {(value.fishIds || []).map((id) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={
                (fishes.find((item) => item.id === id)?.name || id) +
                ' bağlantısını kaldır'
              }
              onPress={() =>
                setValue({
                  ...value,
                  fishIds: value.fishIds?.filter((item) => item !== id),
                })
              }
            >
              <View style={{ minHeight: 44, justifyContent: 'center' }}>
                <Text style={styles.label}>
                  {fishes.find((item) => item.id === id)?.name || 'Tür'} ·
                  Kaldır
                </Text>
              </View>
            </Pressable>
          ))}
        </>
      )}
      {kind === 'fish-categories' && (
        <Field
          label="Açıklama"
          value={value.description || ''}
          onChangeText={(text) => field('description', text)}
          editable={!busy}
        />
      )}
      {kind === 'fish' && (
        <>
          <Choice
            label="Kategori"
            options={categories}
            value={value.categoryId || ''}
            onChange={(categoryId) => setValue({ ...value, categoryId })}
          />
          <Field
            label="Varsayılan birim fiyat"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
            editable={!busy}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {(
              [
                { id: 'small', name: 'Küçük' },
                { id: 'medium', name: 'Orta' },
                { id: 'large', name: 'Büyük' },
              ] as const
            ).map(({ id, name }) => {
              const sizes = value.availableSizes || [];
              const selected = sizes.includes(id);
              return (
                <Button
                  key={id}
                  outline={!selected}
                  disabled={busy}
                  onPress={() =>
                    setValue({
                      ...value,
                      availableSizes: selected
                        ? sizes.filter((size) => size !== id)
                        : [...sizes, id],
                    })
                  }
                >
                  {name}
                </Button>
              );
            })}
          </View>
          <Button outline onPress={() => setShowPrices(!showPrices)}>
            {showPrices ? 'Boy fiyatlarını kapat' : 'Boy fiyatları'}
          </Button>
          {showPrices &&
            [...new Set([...grades, ...Object.keys(prices)])].map((grade) => (
              <Field
                key={grade}
                label={gradeLabel(grade)}
                value={prices[grade] || ''}
                onChangeText={(amount) =>
                  setPrices({ ...prices, [grade]: amount })
                }
                keyboardType="decimal-pad"
                editable={!busy}
              />
            ))}
        </>
      )}
      {!!error && <Notice warning>{error}</Notice>}
      {remove && (
        <Notice warning>
          Bu kayıt silinecek. Bağlı kayıt varsa işlem durdurulur.
        </Notice>
      )}
      <Button disabled={busy} onPress={save}>
        {remove ? 'Silmeyi onayla' : 'Kaydet'}
      </Button>
      {row && (
        <Button
          disabled={busy}
          outline
          onPress={() => {
            setRemove(!remove);
            setError('');
          }}
        >
          {remove ? 'Silmekten vazgeç' : 'Sil'}
        </Button>
      )}
    </Dialog>
  );
}

async function saveRecord(
  name: string,
  operation: { current: string },
  values: Record<string, unknown>,
  id?: string,
) {
  const records = collection(db, name);
  operation.current ||= doc(records).id;
  const ref = doc(records, id || operation.current);
  await runTransaction(db, async (tx) => {
    const old = await tx.get(ref);
    if (id) {
      if (!old.exists()) throw Error('Kayıt bulunamadı.');
      tx.update(ref, { ...values, updatedAt: serverTimestamp() });
    } else if (!old.exists()) {
      tx.set(ref, {
        ...values,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  });
}
