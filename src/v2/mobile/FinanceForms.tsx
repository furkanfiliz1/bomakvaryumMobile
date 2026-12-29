import { confirmAction } from './confirm';
import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { Timestamp } from 'firebase/firestore';
import { useDataV2, operationId } from './data';
import { Btn, Card, Choice, Dialog, Field, ui, money, Page } from './ui';
import { calendarDay, calendarMonth, displayDate } from '../utils/reportPeriod';
import { validDay } from '../utils/breeding';
import { categoryKey } from '../utils/expenseCategories';
import { destination, grades, gradeLabel } from '../utils/partitions';
import { errorMessage, parseNumber } from './model';
import { expenseService } from '../services/expenseService';
import { purchaseService } from '../services/purchaseService';
import { purchasePaymentService } from '../services/purchasePaymentService';
import type { Expense } from '../types/expense';
import { cashService } from '../services/cashService';
import type { Purchase, PurchaseItem } from '../types/purchase';

function useSubmit(onClose: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const op = useRef(operationId());
  const submit = async (fn: (id: string) => Promise<unknown>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn(op.current);
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  return { busy, error, submit };
}
const dateToday = () => calendarDay(new Date());
export function ExpenseForm({
  onClose,
  expense,
}: {
  onClose: () => void;
  expense?: Expense;
}) {
  const d = useDataV2();
  const [date, setDate] = useState(
    expense ? calendarDay(expense.date) : dateToday(),
  );
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  const [category, setCategory] = useState(
    categoryKey(expense?.category || ''),
  );
  const [operator, setOperator] = useState(expense?.userId || '');
  const [payment, setPayment] = useState<string>(
    expense?.paymentType || 'nakit',
  );
  const [note, setNote] = useState(expense?.description || '');
  const [related, setRelated] = useState(expense?.relatedPartyId || '');
  const { busy, error, submit } = useSubmit(onClose);
  const categories = d.categories.rows
    .filter((c) => c.isActive !== false && c.name)
    .map((c) => ({ id: categoryKey(c.name), name: c.name }));
  return (
    <Dialog
      title={expense ? 'Gider düzenle' : 'Gider ekle'}
      onClose={onClose}
      busy={busy}
    >
      <Choice
        label="Kategori"
        value={category}
        options={categories}
        onChange={setCategory}
      />
      <Choice
        label="İşlem kullanıcısı"
        value={operator}
        options={d.operators.rows
          .filter((o) => o.username)
          .map((o) => ({ id: o.id, name: o.username }))}
        onChange={setOperator}
      />
      <Field label="Tarih (YYYY-AA-GG)" value={date} onChangeText={setDate} />
      <Field
        label="Tutar"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Choice
        label="Ödeme"
        value={payment}
        options={[
          { id: 'nakit', name: 'Nakit' },
          { id: 'kart', name: 'Kart' },
          { id: 'havale', name: 'Havale' },
        ]}
        onChange={setPayment}
      />
      <Choice
        label="İlgili müşteri / tedarikçi"
        value={related}
        options={[
          { id: '', name: 'Yok' },
          ...d.customers.rows
            .filter((c) => c.id)
            .map((c) => ({ id: c.id!, name: c.name + ' · Müşteri' })),
          ...d.suppliers.rows.map((s) => ({
            id: s.id,
            name: s.name + ' · Tedarikçi',
          })),
        ]}
        onChange={setRelated}
      />
      <Field label="Açıklama" value={note} onChangeText={setNote} />
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Kaydet"
        disabled={busy || !d.categories.ready || !d.operators.ready}
        onPress={() =>
          submit(async (id) => {
            const user = d.operators.rows.find((o) => o.id === operator);
            if (
              !validDay(date) ||
              !user ||
              !categories.some((c) => c.id === category)
            )
              throw Error('Tarih, kategori ve kullanıcı seçin.');
            const input = {
              date: new Date(date),
              amount: parseNumber(amount),
              category,
              userId: user.id,
              userName: user.username,
              paymentType: payment,
              description: note,
              relatedPartyId: related,
            };
            if (expense?.id)
              await expenseService.updateExpense(expense.id, input);
            else await expenseService.addExpense(input, undefined, id);
          })
        }
      />
    </Dialog>
  );
}
export function PurchasesScreen() {
  const d = useDataV2();
  const [add, setAdd] = useState(false);
  const [editing, setEditing] = useState<Purchase>();
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('');
  const [payment, setPayment] = useState<Purchase>();
  const [limit, setLimit] = useState(30);
  const paid = (id?: string) =>
    d.purchasePayments.rows
      .filter((p) => p.purchaseId === id)
      .reduce((n, p) => n + Number(p.paidAmount || 0), 0);
  const name = (p: Purchase) =>
    d.suppliers.rows.find((s) => s.id === p.supplierId)?.name ||
    'Tedarikçi belirtilmemiş';
  return (
    <Page>
      <Btn
        label="+ Balık alış"
        onPress={() => setAdd(true)}
        disabled={!d.ready || !d.suppliers.ready || !d.fish.ready}
      />
      <Field
        label="Tedarikçi / tür ara"
        value={query}
        onChangeText={setQuery}
      />
      <Field
        label="Dönem (YYYY veya YYYY-AA)"
        value={period}
        onChangeText={setPeriod}
      />
      {!d.purchases.ready && (
        <Text style={ui.muted}>
          {d.purchases.error || 'Alışlar yükleniyor…'}
        </Text>
      )}
      {[...d.purchases.rows]
        .filter(
          (p) =>
            (!period || calendarMonth(p.date).startsWith(period)) &&
            (name(p) + ' ' + (p.items || []).map((i) => i.fishName).join(' '))
              .toLocaleLowerCase('tr')
              .includes(query.toLocaleLowerCase('tr')),
        )
        .sort((a, b) => calendarDay(b.date).localeCompare(calendarDay(a.date)))
        .slice(0, limit)
        .map((p) => (
          <Card key={p.id}>
            <View style={ui.between}>
              <Text style={ui.label}>{name(p)}</Text>
              <Text style={ui.label}>{money(p.totalCostWithShipping)}</Text>
            </View>
            <Text style={ui.muted}>
              {displayDate(p.date)} · {p.items?.length || 0} grup
            </Text>
            {p.items?.map((i, index) => (
              <Text key={index} style={ui.text}>
                {i.fishName} · {i.qty} adet · {money(i.unitPrice)}
              </Text>
            ))}
            {d.purchasePayments.ready && paid(p.id) <= 0.005 && p.id && (
              <Btn label="Düzenle / iptal" alt onPress={() => setEditing(p)} />
            )}
            {d.purchasePayments.ready &&
              p.totalCostWithShipping - paid(p.id) > 0.005 && (
                <Btn
                  label={'Öde · ' + money(p.totalCostWithShipping - paid(p.id))}
                  alt
                  onPress={() => setPayment(p)}
                />
              )}
          </Card>
        ))}
      {d.purchases.rows.length > limit && (
        <Btn label="Daha fazla" alt onPress={() => setLimit((x) => x + 30)} />
      )}
      {add && <PurchaseForm onClose={() => setAdd(false)} />}
      {editing && (
        <PurchaseEdit
          purchase={editing}
          onClose={() => setEditing(undefined)}
        />
      )}
      {payment && (
        <PurchasePayForm
          purchase={payment}
          supplierName={name(payment)}
          remaining={payment.totalCostWithShipping - paid(payment.id)}
          onClose={() => setPayment(undefined)}
        />
      )}
    </Page>
  );
}
export function PurchaseForm({ onClose }: { onClose: () => void }) {
  const d = useDataV2();
  const [supplier, setSupplier] = useState('');
  const [date, setDate] = useState(dateToday);
  const [fish, setFish] = useState('');
  const [target, setTarget] = useState('');
  const [grade, setGrade] = useState('Satış');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [travel, setTravel] = useState('0');
  const [items, setItems] = useState<PurchaseItem[]>([]);
  const [localError, setLocalError] = useState('');
  const { busy, error, submit } = useSubmit(onClose);
  const targets = d.current.rows
    .filter((r) => r.isActive && r.slot)
    .map((r) => ({
      id: r.tankId + '|' + r.slot,
      name: r.code + ' · ' + r.roomName,
    }));
  const append = () => {
    try {
      const f = d.fish.rows.find((x) => x.id === fish);
      const row = d.current.rows.find(
        (r) => r.tankId + '|' + r.slot === target && r.isActive,
      );
      if (!f?.id || !row?.slot) throw Error('Tür ve hedef tank seçin.');
      const qty = parseNumber(quantity, true),
        unitPrice = parseNumber(price);
      if (!qty) throw Error('Pozitif adet girin.');
      if (items.length >= 20) throw Error('En fazla 20 kalem.');
      setItems((old) => [
        ...old,
        {
          ...destination(target),
          tankName: row.code,
          fishTypeId: f.id!,
          fishName: f.name,
          categoryName: f.categoryName || '',
          grade,
          size: 'medium',
          qty,
          unitPrice,
          unitCost: unitPrice,
          lineTotal: Math.round(qty * unitPrice * 100) / 100,
        },
      ]);
      setQuantity('');
      setLocalError('');
    } catch (e) {
      setLocalError(errorMessage(e));
    }
  };
  const gross = items.reduce((n, i) => n + i.lineTotal, 0);
  return (
    <Dialog title="Balık alış" onClose={onClose} busy={busy}>
      <Choice
        label="Tedarikçi"
        value={supplier}
        options={d.suppliers.rows.map((s) => ({ id: s.id, name: s.name }))}
        onChange={setSupplier}
      />
      <Field label="Tarih" value={date} onChangeText={setDate} />
      {items.map((i, index) => (
        <Card key={index}>
          <View style={ui.between}>
            <Text style={ui.label}>
              {i.tankName} · {i.fishName}
            </Text>
            <Btn
              label="Kaldır"
              alt
              disabled={busy}
              onPress={() =>
                setItems((old) => old.filter((_, n) => n !== index))
              }
            />
          </View>
          <Text style={ui.text}>
            {i.qty} adet · {money(i.lineTotal)}
          </Text>
        </Card>
      ))}
      <Choice
        label="Balık türü"
        value={fish}
        options={d.fish.rows
          .filter((f) => f.id)
          .map((f) => ({ id: f.id!, name: f.name }))}
        onChange={setFish}
      />
      <Choice
        label="Hedef tank / bölüm"
        value={target}
        options={targets}
        onChange={setTarget}
      />
      <Choice
        label="Boy"
        value={grade}
        options={grades.map((g) => ({ id: g, name: gradeLabel(g) }))}
        onChange={setGrade}
      />
      <Field
        label="Adet"
        value={quantity}
        onChangeText={setQuantity}
        keyboardType="number-pad"
      />
      <Field
        label="Birim alış fiyatı"
        value={price}
        onChangeText={setPrice}
        keyboardType="decimal-pad"
      />
      <Btn label="+ Kalem ekle" alt disabled={busy} onPress={append} />
      <Field
        label="Nakliye maliyeti"
        value={travel}
        onChangeText={setTravel}
        keyboardType="decimal-pad"
      />
      <Text style={ui.label}>Balık toplamı {money(gross)}</Text>
      {(localError || error) !== '' && (
        <Text style={ui.error}>{localError || error}</Text>
      )}
      <Btn
        label="Alışı kaydet"
        disabled={busy || !d.ready}
        onPress={() =>
          submit(async (id) => {
            if (
              !items.length ||
              !validDay(date) ||
              !d.suppliers.rows.some((s) => s.id === supplier)
            )
              throw Error('Tedarikçi, tarih ve alış kalemleri gerekli.');
            const travelCost = parseNumber(travel);
            const monthKey = calendarMonth(date);
            await purchaseService.addPurchase(
              {
                supplierId: supplier,
                date: Timestamp.fromDate(new Date(date)),
                monthKey,
                year: Number(monthKey.slice(0, 4)),
                items,
                grossTotal: gross,
                travelCost,
                totalCostWithShipping:
                  Math.round((gross + travelCost) * 100) / 100,
              },
              id,
            );
          })
        }
      />
    </Dialog>
  );
}
export function PurchasePayForm({
  purchase,
  supplierName,
  remaining,
  onClose,
}: {
  purchase: Purchase;
  supplierName: string;
  remaining: number;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [date, setDate] = useState(dateToday);
  const { busy, error, submit } = useSubmit(onClose);
  return (
    <Dialog title={supplierName} onClose={onClose} busy={busy}>
      <Text style={ui.label}>Kalan {money(remaining)}</Text>
      <Field
        label="Ödeme tutarı"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Field label="Tarih" value={date} onChangeText={setDate} />
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Ödemeyi kaydet"
        disabled={busy}
        onPress={() =>
          submit(async (id) => {
            const paidAmount = parseNumber(amount);
            if (
              !purchase.id ||
              !validDay(date) ||
              paidAmount <= 0 ||
              paidAmount > remaining
            )
              throw Error('Tutar veya tarih geçersiz.');
            await purchasePaymentService.addPayment(
              {
                purchaseId: purchase.id,
                supplierId: purchase.supplierId || '',
                supplierName,
                purchaseTotal: purchase.totalCostWithShipping,
                paidAmount,
                date: new Date(date),
              },
              id,
            );
          })
        }
      />
    </Dialog>
  );
}
export function CashScreen() {
  const d = useDataV2();
  const [add, setAdd] = useState(false);
  const [error, setError] = useState('');
  const sums = new Map<string, { name: string; balance: number }>();
  for (const t of d.cash.rows) {
    const row = sums.get(t.userId) || { name: t.username, balance: 0 };
    row.balance += (t.type === 'income' ? 1 : -1) * Number(t.amount || 0);
    sums.set(t.userId, row);
  }
  return (
    <Page>
      <Btn
        label="+ Kasa hareketi"
        disabled={!d.operators.ready}
        onPress={() => setAdd(true)}
      />
      {!!error && <Text style={ui.error}>{error}</Text>}
      {!d.cash.ready && (
        <Text style={ui.muted}>{d.cash.error || 'Kasa yükleniyor…'}</Text>
      )}
      {Array.from(sums).map(([id, row]) => (
        <Card key={id}>
          <View style={ui.between}>
            <Text style={ui.label}>{row.name}</Text>
            <Text style={ui.label}>{money(row.balance)}</Text>
          </View>
        </Card>
      ))}
      <Text style={ui.label}>Son hareketler</Text>
      {[...d.cash.rows]
        .sort((a, b) =>
          calendarDay(b.createdAt).localeCompare(calendarDay(a.createdAt)),
        )
        .slice(0, 40)
        .map((t) => (
          <Card key={t.id}>
            <Text style={ui.text}>{t.description}</Text>
            <Text style={ui.label}>
              {t.type === 'expense' ? '−' : '+'}
              {money(t.amount)}
            </Text>
            {!t.expenseId && !t.paymentId && t.id && (
              <Btn
                label="Sil"
                alt
                onPress={() =>
                  confirmAction(
                    'Kasa hareketini sil',
                    'Bu manuel hareket kaldırılsın mı?',
                    [
                      { text: 'Vazgeç' },
                      {
                        text: 'Sil',
                        style: 'destructive',
                        onPress: () =>
                          cashService
                            .deleteTransaction(t.id!)
                            .catch((e) => setError(errorMessage(e))),
                      },
                    ],
                  )
                }
              />
            )}
          </Card>
        ))}
      {add && <CashForm onClose={() => setAdd(false)} />}
    </Page>
  );
}

export function PurchaseEdit({
  purchase,
  onClose,
}: {
  purchase: Purchase;
  onClose: () => void;
}) {
  const d = useDataV2();
  const [supplier, setSupplier] = useState(purchase.supplierId || '');
  const [date, setDate] = useState(calendarDay(purchase.date));
  const [shipping, setShipping] = useState(String(purchase.travelCost || 0));
  const [notes, setNotes] = useState(purchase.notes || '');
  const [items, setItems] = useState(
    (purchase.items || []).map((i) => ({
      ...i,
      qtyText: String(i.qty),
      priceText: String(i.unitPrice),
    })),
  );
  const { busy, error, submit } = useSubmit(onClose);
  return (
    <Dialog title="Alış düzenle" onClose={onClose} busy={busy}>
      <Choice
        label="Tedarikçi"
        value={supplier}
        options={d.suppliers.rows.map((s) => ({ id: s.id, name: s.name }))}
        onChange={setSupplier}
      />
      <Field label="Tarih" value={date} onChangeText={setDate} />
      {items.map((i, index) => (
        <Card key={index}>
          <Text style={ui.label}>
            {i.fishName} · {i.tankName || ''}
          </Text>
          <Field
            label="Adet"
            value={i.qtyText}
            onChangeText={(v) =>
              setItems((old) =>
                old.map((x, j) => (j === index ? { ...x, qtyText: v } : x)),
              )
            }
            keyboardType="number-pad"
          />
          <Field
            label="Birim fiyat"
            value={i.priceText}
            onChangeText={(v) =>
              setItems((old) =>
                old.map((x, j) => (j === index ? { ...x, priceText: v } : x)),
              )
            }
            keyboardType="decimal-pad"
          />
          <Btn
            label="Kalemi kaldır"
            alt
            onPress={() => setItems((old) => old.filter((_, j) => j !== index))}
          />
        </Card>
      ))}
      <Field
        label="Yol gideri"
        value={shipping}
        onChangeText={setShipping}
        keyboardType="decimal-pad"
      />
      <Field label="Not" value={notes} onChangeText={setNotes} />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Güncelle"
        disabled={busy}
        onPress={() =>
          submit(async () => {
            if (!purchase.id || !supplier || !validDay(date) || !items.length)
              throw Error('Geçerli alış bilgileri girin.');
            const normalized = items.map(({ qtyText, priceText, ...i }) => {
              const qty = parseNumber(qtyText, true),
                unitPrice = parseNumber(priceText);
              if (!qty) throw Error('Pozitif adet gerekli.');
              return {
                ...i,
                qty,
                unitPrice,
                unitCost: unitPrice,
                lineTotal: Math.round(qty * unitPrice * 100) / 100,
              };
            });
            const grossTotal = normalized.reduce((n, i) => n + i.lineTotal, 0),
              travelCost = parseNumber(shipping);
            const monthKey = date.slice(0, 7);
            await purchaseService.updatePurchase(purchase.id, {
              supplierId: supplier,
              date: Timestamp.fromDate(new Date(date)),
              monthKey,
              year: Number(date.slice(0, 4)),
              items: normalized,
              grossTotal,
              travelCost,
              totalCostWithShipping: grossTotal + travelCost,
              notes,
            });
          })
        }
      />
      <Btn
        label="Alışı iptal et"
        alt
        disabled={busy}
        onPress={() =>
          confirmAction(
            'Alışı iptal et',
            'Stok hareketi geri alınır. Devam edilsin mi?',
            [
              { text: 'Vazgeç' },
              {
                text: 'İptal et',
                style: 'destructive',
                onPress: () =>
                  submit(async () => {
                    if (purchase.id)
                      await purchaseService.deletePurchase(purchase.id);
                  }),
              },
            ],
          )
        }
      />
    </Dialog>
  );
}
export function CashForm({
  onClose,
  movement,
}: {
  onClose: () => void;
  movement?: import('../types/cash').CashTransaction;
}) {
  const d = useDataV2();
  const [operator, setOperator] = useState(movement?.userId || '');
  const [type, setType] = useState<'income' | 'expense'>(
    movement?.type || 'income',
  );
  const [amount, setAmount] = useState(movement ? String(movement.amount) : '');
  const [description, setDescription] = useState(movement?.description || '');
  const { busy, error, submit } = useSubmit(onClose);
  return (
    <Dialog
      title={movement ? 'Kasa hareketini düzenle' : 'Kasa hareketi ekle'}
      onClose={onClose}
      busy={busy}
    >
      <Choice
        label="Kullanıcı"
        value={operator}
        options={d.operators.rows.map((o) => ({ id: o.id, name: o.username }))}
        onChange={setOperator}
      />
      <Choice
        label="Hareket"
        value={type}
        options={[
          { id: 'income', name: 'Giriş' },
          { id: 'expense', name: 'Çıkış' },
        ]}
        onChange={(t) => setType(t === 'expense' ? 'expense' : 'income')}
      />
      <Field
        label="Tutar"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Field
        label="Açıklama"
        value={description}
        onChangeText={setDescription}
      />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Kaydet"
        disabled={busy}
        onPress={() =>
          submit(async (id) => {
            const o = d.operators.rows.find((x) => x.id === operator);
            const n = parseNumber(amount);
            if (!o || !n || !description.trim())
              throw Error('Kullanıcı, pozitif tutar ve açıklama gerekli.');
            const values = {
              userId: o.id,
              username: o.username,
              type,
              amount: n,
              description: description.trim(),
            };
            if (movement?.id)
              await cashService.updateTransaction(movement.id, values);
            else await cashService.addTransaction(values, id);
          })
        }
      />
    </Dialog>
  );
}
