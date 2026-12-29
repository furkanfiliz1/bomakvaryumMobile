import { confirmAction } from './confirm';
import { FryForm } from './BusinessScreens';
import { locationName } from '../utils/partitions';
import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useDataV2, operationId } from './data';
import { Btn, Card, Dialog, Field, Choice, Page, ui } from './ui';
import { expenseCategoryService } from '../services/expenseCategoryService';
import { productionTaskService } from '../services/productionTaskService';
import { productionTasks, visibleProductionTasks } from '../utils/breeding';
import { calendarDay } from '../utils/reportPeriod';
import { errorMessage } from './model';
import { deleteRecords } from '../services/deleteService';

type Category = {
  id: string;
  name: string;
  description?: string;
  isActive?: boolean;
};
export function ExpenseCategoriesScreen() {
  const d = useDataV2();
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Category | null>();
  return (
    <Page>
      <View style={ui.between}>
        <Text style={ui.label}>{d.categories.rows.length} kategori</Text>
        <Btn
          label="+ Yeni kategori"
          onPress={() => setEditing(null)}
          disabled={!d.categories.ready}
        />
      </View>
      <Field label="Ara" value={search} onChangeText={setSearch} />
      {!d.categories.ready && (
        <Text style={ui.muted}>{d.categories.error || 'Yükleniyor...'}</Text>
      )}
      {d.categories.rows
        .filter((c) =>
          c.name
            .toLocaleLowerCase('tr')
            .includes(search.toLocaleLowerCase('tr')),
        )
        .map((c) => (
          <Card key={c.id}>
            <View style={ui.between}>
              <View style={{ flex: 1 }}>
                <Text style={ui.label}>{c.name}</Text>
                <Text style={ui.muted}>
                  {c.isActive === false ? 'Pasif' : 'Aktif'}
                  {c.description ? ' · ' + c.description : ''}
                </Text>
              </View>
              <Btn alt label="Düzenle" onPress={() => setEditing(c)} />
            </View>
          </Card>
        ))}
      {editing !== undefined && (
        <CategoryForm item={editing} onClose={() => setEditing(undefined)} />
      )}
    </Page>
  );
}
export function CategoryForm({
  item,
  onClose,
}: {
  item: Category | null;
  onClose: () => void;
}) {
  const [name, setName] = useState(item?.name || '');
  const [description, setDescription] = useState(item?.description || '');
  const [active, setActive] = useState(item?.isActive !== false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const save = async (remove = false) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (remove && item?.id) {
        const failures = await deleteRecords('expenseCategory', [item.id]);
        if (failures.has(item.id)) throw Error(failures.get(item.id));
      } else
        await expenseCategoryService.save(
          { name, description, isActive: active },
          item?.id,
        );
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return (
    <Dialog
      title={item ? 'Kategori düzenle' : 'Yeni kategori'}
      onClose={onClose}
      busy={busy}
    >
      <Field label="Kategori" value={name} onChangeText={setName} />
      <Field
        label="Açıklama"
        value={description}
        onChangeText={setDescription}
      />
      <Choice
        label="Durum"
        value={active ? 'active' : 'inactive'}
        options={[
          { id: 'active', name: 'Aktif' },
          { id: 'inactive', name: 'Pasif' },
        ]}
        onChange={(v) => setActive(v === 'active')}
      />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn label="Kaydet" disabled={busy} onPress={() => save()} />
      {item && (
        <Btn
          label="Sil"
          alt
          disabled={busy}
          onPress={() =>
            confirmAction('Kategori sil', 'Kullanılan kategoriler silinemez.', [
              { text: 'Vazgeç' },
              { text: 'Sil', style: 'destructive', onPress: () => save(true) },
            ])
          }
        />
      )}
    </Dialog>
  );
}
export function OperatorsScreen() {
  const d = useDataV2();
  return (
    <Page>
      <Card>
        <Text style={ui.label}>İşletme kullanıcıları</Text>
        <Text style={ui.muted}>
          Giriş hesabı Firebase Authentication ile yönetilir. Eski kullanıcı
          parolaları gösterilmez.
        </Text>
      </Card>
      {!d.operators.ready && (
        <Text style={ui.muted}>{d.operators.error || 'Yükleniyor...'}</Text>
      )}
      {d.operators.rows.map((o) => (
        <Card key={o.id}>
          <Text style={ui.label}>{o.username}</Text>
        </Card>
      ))}
    </Page>
  );
}
export function TasksScreen({
  openPair,
  openFry,
}: {
  openPair: () => void;
  openFry: () => void;
}) {
  const d = useDataV2();
  const today = calendarDay(new Date());
  const tasks = visibleProductionTasks(
    productionTasks(d.batches.rows, d.pairs.rows, today),
    d.taskStates.rows,
    today,
  );
  const [checkId, setCheckId] = useState('');
  const check = d.batches.rows.find((b) => b.id === checkId);
  const [selected, setSelected] = useState<(typeof tasks)[number]>();
  const [note, setNote] = useState('');
  const [until, setUntil] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const op = useRef('');
  const ready = d.ready && d.taskStates.ready;
  const apply = async (status: 'done' | 'snoozed') => {
    if (!selected || lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await productionTaskService.update(
        selected,
        status,
        status === 'snoozed' ? until : null,
        note,
        op.current,
      );
      setSelected(undefined);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      lock.current = false;
    }
  };
  return (
    <Page>
      {!ready && (
        <Text style={ui.muted}>
          {d.error || d.taskStates.error || 'Yükleniyor...'}
        </Text>
      )}
      {check && (
        <FryForm initial="check" batch={check} onClose={() => setCheckId('')} />
      )}
      {ready && !tasks.length && <Text style={ui.muted}>Bekleyen iş yok.</Text>}
      {ready &&
        tasks.map((t) => (
          <Card key={t.id}>
            <Text style={ui.label}>
              {(() => {
                const b = d.batches.rows.find((x) => x.id === t.batchId);
                return b
                  ? (b.sourceTankLabel || b.pairCode) +
                      ' → ' +
                      locationName(
                        d.current.tanks.find((x) => x.id === b.tankId),
                        b.sectionId,
                      )
                  : t.pairCode;
              })()}{' '}
              · {t.label}
            </Text>
            <Text style={ui.muted}>
              {t.age == null ? '' : t.age + ' gün'}
              {t.overdue ? ' · Gecikmiş' : ''}
            </Text>
            <View style={ui.row}>
              <Btn
                label={t.kind === 'check' ? 'Çıktı / çıkmadı' : 'Çiftlere git'}
                onPress={
                  t.kind === 'check'
                    ? () => (t.batchId ? setCheckId(t.batchId) : openFry())
                    : openPair
                }
              />
              {t.trialDay !== 40 && (
                <Btn
                  label="Durum"
                  alt
                  onPress={() => {
                    setSelected(t);
                    setNote('');
                    setUntil('');
                    setError('');
                    op.current = operationId();
                  }}
                />
              )}
            </View>
          </Card>
        ))}
      {selected && (
        <Dialog
          title={selected.label}
          onClose={() => setSelected(undefined)}
          busy={busy}
        >
          <Field label="Not" value={note} onChangeText={setNote} />
          <Field
            label="Erteleme tarihi (YYYY-AA-GG)"
            value={until}
            onChangeText={setUntil}
          />
          {!!error && <Text style={ui.error}>{error}</Text>}
          <Btn
            label="Ertele"
            disabled={busy}
            onPress={() => apply('snoozed')}
          />
          {selected.kind === 'review' && (
            <Btn
              label="Kontrol tamamlandı"
              alt
              disabled={busy}
              onPress={() => apply('done')}
            />
          )}
        </Dialog>
      )}
    </Page>
  );
}
