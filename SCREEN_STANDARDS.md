# Mobil Ekran Geliştirme Standartları

Bu dokümandaki kurallar, projedeki tüm CRUD ekranlarında uygulanacak standartları tanımlar.
Yeni bir ekran oluştururken her maddeye harfiyen uyulmalıdır.

---

## 1. Dosya & Klasör Yapısı

```
src/screens/<ScreenName>/
  <ScreenName>Screen.tsx   ← Ekran bileşeni
  <entity>.schema.ts       ← Yup şeması + form tip tanımları
```

- Her ekran kendi klasöründe bulunur.
- Şema dosyası ekrana özel olup başka dosyalardan şema **kopyalanmaz**, import edilir.
- Ekran bileşeni `export default function` ile dışa aktarılır.

---

## 2. Import Sırası

```tsx
// 1. React + React Native
import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, FlatList, ... } from 'react-native';

// 2. Form
import { useForm } from 'react-hook-form';
import { yupResolver } from '@hookform/resolvers/yup';

// 3. Shared bileşenler (alfabetik)
import BottomSheet from '../../components/BottomSheet';
import FilterSheet, { FilterButton } from '../../components/FilterSheet';
import { Form } from '../../components/Form';
import Icon from '../../components/Icon';
import { SkeletonList } from '../../components/Skeleton';

// 4. Hook'lar
import { useCrud } from '../../hooks/useCrud';

// 5. Servisler
import { xyzService } from '../../services/xyzService';

// 6. Tipler
import { XYZ } from '../../types/xyz';

// 7. Tema token'ları (alfabetik)
import { borderRadius } from '../../theme/borderRadius';
import { colors } from '../../theme/colors';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

// 8. Lokal şema
import { xyzSchema, XYZFormValues } from './xyz.schema';
```

---

## 3. State Yapısı

### Sıralama (her zaman bu sıraya uy)

```tsx
// 1. Filter sheet görünürlüğü
const [filterSheetVisible, setFilterSheetVisible] = useState(false);

// 2. Draft filterler (sheet açıkken, henüz uygulanmamış)
const [draftXxx, setDraftXxx] = useState('');
const [draftYyy, setDraftYyy] = useState('');

// 3. Applied filterler (filteredData'yı etkileyen)
const [appliedXxx, setAppliedXxx] = useState('');
const [appliedYyy, setAppliedYyy] = useState('');

// 4. Aktif filtre sayısı
const activeFilterCount =
  (appliedXxx.trim() ? 1 : 0) + (appliedYyy ? 1 : 0);

// 5. useCrud çağrısı
const { ... } = useCrud<TItem>({ ... });

// 6. Yardımcı veriler (useMemo)
const categories = useMemo(...);

// 7. Dinamik şema (useMemo, kategoriye bağlıysa)
const schema = useMemo(...);

// 8. useForm
const form = useForm<TFormValues>({ resolver: yupResolver(schema), defaultValues: {...} });

// 9. useEffect (load)
useEffect(() => { load(); }, [load]);

// 10. Filter handlers
const handleApplyFilter = () => { ... };
const handleClearFilter = () => { ... };
const openFilterSheet = () => { ...; setFilterSheetVisible(true); };

// 11. Modal handlers
const onOpenAdd = () => { form.reset(...); openAdd(); };
const onOpenEdit = (item: TItem) => { form.reset(...); openEdit(item); };
const onSave = form.handleSubmit(async (values) => { await handleSave(...); });
```

### Kural
- `filterSheetVisible` için ayrı state açılır; hiçbir zaman `modalVisible` ile karıştırılmaz.
- Draft ve applied state'ler **her zaman çiftler hâlinde** tanımlanır.
- `activeFilterCount` satırı `useCrud` çağrısından **önce** gelir; çünkü hook'a parametre olarak geçilir.

---

## 4. `useCrud` Kullanımı

```tsx
const { filteredData, loading, refreshing, saving, modalVisible, editingItem,
        load, onRefresh, openAdd, openEdit, closeModal, handleSave, handleDelete,
        auxiliaryData } = useCrud<TItem>({
  fetchFn: xyzService.getAll,
  auxiliaryFetchFn: xyzService.getAllRelated, // varsa
  addFn:    values => xyzService.add(values as unknown as TItem),
  updateFn: (id, values) => xyzService.update(id, values as unknown as Partial<TItem>),
  deleteFn: xyzService.delete,
  entityName: 'Varlık Adı',          // Notice mesajlarında kullanılır
  filterFn: item => {                 // applied state'lere göre
    const nameMatch = !appliedName.trim() ||
      item.name.toLowerCase().includes(appliedName.trim().toLowerCase());
    const relMatch = !appliedRelId || item.relId === appliedRelId;
    return nameMatch && relMatch;
  },
  activeFilterCount,                  // badge için
});
```

### Kurallar
- `searchKeys` **kullanılmaz**; filtreleme her zaman `filterFn` ile yapılır.
- `filterFn` içinde sadece `applied*` state'lere bakılır, draft'lara **kesinlikle bakılmaz**.
- `auxiliaryFetchFn` yalnızca başka bir koleksiyona ihtiyaç duyulduğunda eklenir.
- `entityName` Türkçe ve baş harfi büyük yazılır (ör. `'Balık türü'`, `'Kategori'`).

---

## 5. Filter Handler Şablonu

```tsx
const handleApplyFilter = () => {
  setAppliedXxx(draftXxx);
  setAppliedYyy(draftYyy);
  // ... diğer applied state'ler
};

const handleClearFilter = () => {
  setDraftXxx('');
  setDraftYyy('');
  setAppliedXxx('');
  setAppliedYyy('');
};

const openFilterSheet = () => {
  // Sheet açılırken draft'lar applied değerlerle senkronize edilir
  setDraftXxx(appliedXxx);
  setDraftYyy(appliedYyy);
  setFilterSheetVisible(true);
};
```

### Kural
- `handleApplyFilter` yalnızca `applied*` state'leri günceller; sheet'i **kapatmaz** (kapanma `FilterSheet.onApply` callback'inde `onClose` ile sağlanır).
- `handleClearFilter` draft ve applied state'lerin **tamamını** sıfırlar.
- Sheet her açıldığında draft, applied ile eşitlenir — kullanıcı her seferinde temiz bir başlangıç noktasından düzenler.

---

## 6. JSX Yapısı (Render Sırası)

```tsx
return (
  <SafeAreaView style={styles.container}>

    {/* 1. Header bar */}
    <View style={styles.headerBar}>
      <Text style={styles.headerCount}>{filteredData.length} varlık</Text>
      <View style={styles.headerActions}>
        <FilterButton onPress={openFilterSheet} activeCount={activeFilterCount} />
        <TouchableOpacity style={styles.addButton} onPress={onOpenAdd}>
          <View style={styles.addButtonInner}>
            <Icon name="plus" size={16} color={colors.common.white} />
            <Text style={styles.addButtonText}>Ekle</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>

    {/* 2. Liste (Skeleton veya FlatList) */}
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
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh}
            tintColor={colors.primary.main} />
        }
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="folder" size={48} color={colors.neutral[400]} />
            <Text style={styles.emptyText}>
              {activeFilterCount > 0 ? 'Sonuç bulunamadı' : 'Henüz varlık yok'}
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
      {/* Filter alanları buraya */}
    </FilterSheet>

    {/* 4. Add / Edit Bottom Sheet */}
    <BottomSheet
      visible={modalVisible}
      onClose={closeModal}
      title={editingItem ? 'Varlık Düzenle' : 'Yeni Varlık'}
    >
      <Form form={form} schema={schema} />
      <View style={styles.modalButtons}>
        <TouchableOpacity style={[styles.modalBtn, styles.cancelBtn]} onPress={closeModal}>
          <Text style={styles.cancelBtnText}>İptal</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.modalBtn, styles.saveBtn]} onPress={onSave} disabled={saving}>
          {saving
            ? <ActivityIndicator size="small" color={colors.common.white} />
            : <Text style={styles.saveBtnText}>{editingItem ? 'Güncelle' : 'Kaydet'}</Text>}
        </TouchableOpacity>
      </View>
    </BottomSheet>

  </SafeAreaView>
);
```

### Kurallar
- Header'da **SearchBar kullanılmaz**; arama filtre sheet'i içine taşınmış durumdadır.
- `FilterSheet` her zaman `BottomSheet`'ten önce gelir (z-order + okunabilirlik).
- `ListEmptyComponent` metni `activeFilterCount > 0` ile ayrıştırılır, `searchTerm` kontrolü yapılmaz.

---

## 7. Filter Sheet Alanları

### Text (yazı) filtresi
```tsx
<View style={styles.filterField}>
  <Text style={styles.filterLabel}>Alan Adı</Text>
  <TextInput
    style={styles.filterInput}
    value={draftXxx}
    onChangeText={setDraftXxx}
    placeholder="... ile filtrele"
    placeholderTextColor={colors.neutral[500]}
    returnKeyType="done"
  />
</View>
```

### İlişkili kayıt (chip/pill) filtresi
```tsx
<View style={styles.filterField}>
  <Text style={styles.filterLabel}>İlişki Adı</Text>
  <View style={styles.selectList}>
    {/* "Tümü" seçeneği her zaman başta */}
    <TouchableOpacity
      style={[styles.selectOption, !draftRelId && styles.selectOptionActive]}
      onPress={() => setDraftRelId('')}
    >
      <Text style={[styles.selectOptionText, !draftRelId && styles.selectOptionTextActive]}>
        Tümü
      </Text>
    </TouchableOpacity>
    {relatedItems.map(item => (
      <TouchableOpacity
        key={item.id}
        style={[styles.selectOption, draftRelId === item.id && styles.selectOptionActive]}
        onPress={() => setDraftRelId(item.id ?? '')}
      >
        <Text style={[styles.selectOptionText, draftRelId === item.id && styles.selectOptionTextActive]}>
          {item.name}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
</View>
```

### Kurallar
- Her filtre alanı `filterField` container'ına sarılır.
- İlişkili kayıt filtreleri dropdown **değil**, yatay wrap'lanan chip listesi olarak gösterilir.
- Chip listesinde "Tümü" seçeneği her zaman ilk sıradadır; seçili olduğunda `draftRelId === ''`.

---

## 8. Stil Sistemi

### Tema token'larının kullanımı
```tsx
// ✅ Doğru
paddingHorizontal: spacing.lg       // 16
borderRadius: borderRadius.md       // 8
color: colors.primary.main
...shadows.card

// ❌ Yanlış
paddingHorizontal: 16               // magic number
borderRadius: 8
color: '#0c54ee'
```

### Stil token referansı

| Token | Değerler |
|---|---|
| `spacing.xs` | 4 |
| `spacing.sm` | 8 |
| `spacing.md` | 12 |
| `spacing.lg` | 16 |
| `spacing.xl` | 24 |
| `spacing.xxl` | 32 |
| `borderRadius.sm` | 6 |
| `borderRadius.md` | 8 |
| `borderRadius.lg` | 10 |
| `borderRadius.xl` | 12 |
| `borderRadius.xxl` | 20 |
| `shadows.card` | Kart gölgesi |
| `shadows.sheet` | Sheet gölgesi |

### StyleSheet kuralları
- Tüm stiller `StyleSheet.create({})` içinde tanımlanır.
- **Inline style yasaktır** (`style={{ color: '...' }}` kullanılmaz).
- Ortak stiller (`modalBtn`, `cancelBtn`, `saveBtn`, `filterField`, `filterLabel`, `filterInput`, `selectList`, `selectOption`, `selectOptionActive`, `selectOptionText`, `selectOptionTextActive`) her ekranda aynı isimle ve aynı değerlerle tanımlanır.

---

## 9. Card (`renderItem`) Yapısı

```tsx
const renderItem = ({ item }: { item: TItem }) => (
  <View style={styles.card}>
    <View style={styles.cardContent}>
      <Text style={styles.cardName}>{item.name}</Text>
      {/* varsa ikincil bilgi */}
      <Text style={styles.cardMeta}>{item.subInfo}</Text>
    </View>
    <View style={styles.cardActions}>
      <TouchableOpacity style={[styles.actionBtn, styles.editBtn]}
        onPress={() => onOpenEdit(item)} activeOpacity={0.7}>
        <Icon name="edit-2" size={16} color={colors.primary.main} />
      </TouchableOpacity>
      <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]}
        onPress={() => handleDelete(item, i => i.name)} activeOpacity={0.7}>
        <Icon name="trash-2" size={16} color={colors.error[700]} />
      </TouchableOpacity>
    </View>
  </View>
);
```

### Kurallar
- Kart içinde ikon **kullanılmaz**.
- Silme onayı her zaman `handleDelete(item, labelFn)` ile sağlanır; özel `Alert` yazılmaz.
- Edit ve delete butonları `cardActions` içinde yan yana, boyutu 34×34.

---

## 10. Şema Dosyası (`entity.schema.ts`)

```ts
import * as yup from 'yup';
import { InferType } from 'yup';

export const entitySchema = yup.object({
  name: yup.string().required('Ad zorunludur').min(2, 'En az 2 karakter'),
  // ... diğer alanlar
});

export type EntityFormValues = InferType<typeof entitySchema>;
```

- İlişkili koleksiyon gerektiren şemalar `create<Entity>Schema(relatedItems)` fabrika fonksiyonu şeklinde yazılır:
  ```ts
  export function createEntitySchema(related: RelatedType[]) {
    const ids = related.map(r => r.id as string);
    return yup.object({
      relId: yup.string().oneOf(ids, 'Geçersiz seçim').required('Zorunludur'),
      ...
    });
  }
  export type EntityFormValues = { name: string; relId: string };
  ```
- Başka ekranın şeması bu dosyaya kopyalanmaz; ihtiyaç varsa orijinal dosyadan import edilir.

---

## 11. Genel Yasaklar

| Yasak | Neden |
|---|---|
| `setImmediate()` | Deprecated; yerine `setTimeout(..., 0)` kullanılır |
| `SearchBar` ekran header'ında | Arama, FilterSheet içine taşınmıştır |
| Inline `style={{}}` | StyleSheet dışında stil tanımlanamaz |
| `Alert.alert()` doğrudan çağrısı | Tüm onaylar `useNotice` / `handleDelete` üzerinden gider |
| Magic number (ör. `16`, `8`, `'#0c54ee'`) | Tema token'ları kullanılır |
| Aynı şemanın farklı dosyada kopyası | Tek kaynak; import edilir |
| `searchTerm` veya `searchKeys` kullanımı | `filterFn` tercih edilir |
