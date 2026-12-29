import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useDataV2, operationId } from '../../../src/v2/mobile/data';
import { PaymentForm, SaleEdit } from '../../../src/v2/mobile/BusinessScreens';
import {
  PurchaseEdit,
  PurchaseForm,
  PurchasePayForm,
} from '../../../src/v2/mobile/FinanceForms';
import { parseNumber, errorMessage } from '../../../src/v2/mobile/model';
import { collectionService } from '../../../src/v2/services/collectionService';
import { purchaseService } from '../../../src/v2/services/purchaseService';
import { RemoveAction, useRowRemoval } from '../components/RemoveAction';
import { salesService } from '../../../src/v2/services/salesService';
import type { Sale } from '../../../src/v2/types/sale';
import type { Purchase } from '../../../src/v2/types/purchase';
import {
  buildCartSale,
  cartTotals,
  cartStockAvailable,
  makeCartLine,
  lineProblem,
  emptyCart,
  restoreCart,
  type SaleCartDraft,
} from '../../../src/v2/utils/saleCart';
import {
  calendarDay,
  calendarMonth,
  displayDate,
  type CalendarValue,
} from '../../../src/v2/utils/reportPeriod';
import { locationName } from '../../../src/v2/utils/partitions';
import {
  amountTone,
  Button,
  Card,
  Notice,
  money,
  number,
  styles,
} from '../components/ui';
import { Choice, Dialog, Field } from '../components/BusinessFormUI';
import {
  RecordList,
  SummaryLine,
  type RecordRow,
} from '../components/RecordList';
import { periodOptions, personOptions } from './financeList';
import { usePilot } from './session';

const recentFirst = <T extends { date: CalendarValue }>(rows: T[]) =>
  [...rows].sort((a, b) =>
    calendarDay(b.date).localeCompare(calendarDay(a.date)),
  );
function totalsBy<T>(
  rows: T[],
  key: (row: T) => string,
  amount: (row: T) => number,
) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const id = key(row);
    if (id) totals.set(id, (totals.get(id) || 0) + Number(amount(row) || 0));
  }
  return totals;
}
const sum = (rows: RecordRow[]) =>
  rows.reduce((total, row) => total + (row.amount || 0), 0);
const balance = (total: number, paid: number) =>
  Math.max(0, Math.round((Number(total || 0) - paid) * 100) / 100);
const settlements = [
  { id: 'open', name: 'Ödeme bekliyor' },
  { id: 'paid', name: 'Tamamlandı' },
];

function SaleLines({ sale }: { sale: Sale }) {
  return (
    <>
      {(sale.items || []).map((item, index) => (
        <Card key={index}>
          <Text style={styles.label}>
            {item.fishName}
            {item.tankName ? ' · ' + item.tankName : ''}
          </Text>
          <Text style={styles.muted}>
            {number(item.quantity)} adet
            {item.gift ? ' + ' + number(item.gift) + ' hediye' : ''} ·{' '}
            {money(item.unitPrice)} / adet
          </Text>
          <Text style={styles.label}>{money(item.total)}</Text>
        </Card>
      ))}
      {!!sale.discount && (
        <Text style={styles.muted}>İndirim {money(sale.discount)}</Text>
      )}
      {!!sale.notes && <Text style={styles.muted}>{sale.notes}</Text>}
    </>
  );
}

export function SalesList({ initialStock }: { initialStock?: string }) {
  const d = useDataV2();
  const [cartOpen, setCartOpen] = useState(!!initialStock);
  const [detail, setDetail] = useState<Sale>();
  const [edit, setEdit] = useState<Sale>();
  const removal = useRowRemoval();
  const paid = totalsBy(
    d.payments.rows,
    (r) => r.saleId,
    (r) => r.collectedAmount,
  );
  const rows = recentFirst(d.sales.rows)
    .filter((sale) => sale.id)
    .map((sale): RecordRow => {
      const remaining = balance(sale.total, paid.get(sale.id!) || 0);
      return {
        id: sale.id!,
        title: sale.customerName,
        subtitle:
          displayDate(sale.date) + ' · ' + (sale.items?.length || 0) + ' kalem',
        value: money(sale.total),
        amount: sale.total,
        tone: amountTone(sale.total),
        detail: d.payments.ready
          ? remaining > 0
            ? money(remaining) + ' kalan'
            : 'Ödendi'
          : undefined,
        status: d.payments.ready
          ? remaining > 0
            ? 'open'
            : 'paid'
          : undefined,
        search: (sale.items || [])
          .map((i) => [i.fishName, i.tankName].filter(Boolean).join(' '))
          .join(' '),
        tags: { period: calendarMonth(sale.date), customer: sale.customerId },
      };
    });
  return (
    <>
      <RecordList
        title="Satışlar"
        searchLabel="Müşteri veya tür ara"
        rows={rows}
        loading={!d.sales.ready}
        error={d.sales.error || d.payments.error}
        primary={{ label: 'Ödeme durumu', options: settlements }}
        filters={[
          {
            key: 'period',
            label: 'Dönem',
            options: periodOptions(d.sales.rows.map((s) => s.date)),
          },
          {
            key: 'customer',
            label: 'Müşteri',
            options: personOptions(
              d.sales.rows.map((s) => ({
                id: s.customerId,
                name: s.customerName,
              })),
            ),
          },
        ]}
        onAdd={() => setCartOpen(true)}
        addLabel="Satış ekle"
        open={(id) => setDetail(d.sales.rows.find((sale) => sale.id === id))}
        rowActions={(id) => {
          const sale = d.sales.rows.find((row) => row.id === id);
          if (
            !sale ||
            !d.payments.ready ||
            d.payments.rows.some((row) => row.saleId === id)
          )
            return [];
          return [
            { label: 'Düzenle', icon: 'edit-2', onPress: () => setEdit(sale) },
            {
              label: 'İptal et',
              icon: 'trash-2',
              destructive: true,
              onPress: () =>
                removal.open({
                  title: 'Satışı iptal et',
                  message:
                    sale.customerName + ' · Satışın stok etkisi geri alınacak.',
                  remove: () => salesService.deleteSale(id),
                }),
            },
          ];
        }}
        summary={(items) => (
          <SummaryLine label="Satış tutarı" value={money(sum(items))} />
        )}
      />
      <SaleCart
        initialStock={initialStock}
        open={cartOpen}
        onClose={() => setCartOpen(false)}
      />
      {detail && (
        <Dialog
          title={detail.customerName}
          onClose={() => setDetail(undefined)}
        >
          <SummaryLine label="Satış toplamı" value={money(detail.total)} />
          <Text style={styles.muted}>{displayDate(detail.date)}</Text>
          <SaleLines sale={detail} />
          {d.payments.ready &&
            !d.payments.rows.some((item) => item.saleId === detail.id) && (
              <>
                <Button
                  outline
                  onPress={() => {
                    setEdit(detail);
                    setDetail(undefined);
                  }}
                >
                  Düzenle
                </Button>
                <RemoveAction
                  label="Satışı iptal et"
                  message="Satış iptal edilecek ve stok etkisi geri alınacak."
                  remove={() => salesService.deleteSale(detail.id!)}
                  onRemoved={() => setDetail(undefined)}
                />
              </>
            )}
        </Dialog>
      )}
      {removal.dialog}
      {edit && <SaleEdit sale={edit} onClose={() => setEdit(undefined)} />}
    </>
  );
}

function SaleCart({
  open,
  onClose,
  initialStock,
}: {
  open: boolean;
  onClose: () => void;
  initialStock?: string;
}) {
  const d = useDataV2();
  const { session } = usePilot();
  const key = 'bom-expo-cart:' + (session?.user.uid || '');
  const [cart, setCart] = useState(emptyCart);
  const [restored, setRestored] = useState(false);
  const queue = useRef<Promise<void>>(Promise.resolve());
  const [adding, setAdding] = useState(!!initialStock);
  const [stockId, setStockId] = useState(initialStock || '');
  const [qty, setQty] = useState('');
  const [gift, setGift] = useState('');
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(key).then(
      (saved) => {
        if (!mounted) return;
        const draft = restoreCart(saved);
        setCart(draft);
        if (draft.pending) setAdding(false);
        setRestored(true);
      },
      () => {
        if (mounted) setError('Sepet bu cihazdan okunamadı.');
      },
    );
    return () => {
      mounted = false;
    };
  }, [key]);
  const saveDraft = (value: SaleCartDraft) => {
    setCart(value);
    const saved = queue.current
      .catch(() => {})
      .then(() => AsyncStorage.setItem(key, JSON.stringify(value)));
    queue.current = saved;
    return saved;
  };
  const update = (value: SaleCartDraft) => {
    setError('');
    saveDraft(value).catch(() => setError('Sepet bu cihazda saklanamadı.'));
  };
  const stocks = d.current.stocks.filter((row) =>
    cartStockAvailable(row, d.current.tanks),
  );
  const stock = stocks.find((row) => row.id === stockId);
  const initialPrice = stock?.estimatedPrice;
  useEffect(() => {
    if (initialStock && stockId === initialStock && initialPrice != null)
      setPrice((previous) => previous || String(initialPrice));
  }, [initialStock, stockId, initialPrice]);
  const change = (
    field: 'customerId' | 'date' | 'discount' | 'notes',
    value: string,
  ) => update({ ...cart, [field]: value });
  const append = async () => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const tank = d.current.tanks.find((item) => item.id === stock?.tankId);
      if (!stock || !tank) throw Error('Tank ve stok grubu seçin.');
      const line = makeCartLine(
        stock,
        tank,
        {
          quantity: parseNumber(qty, true),
          gift: parseNumber(gift || '0', true),
          unitPrice: parseNumber(price),
        },
        operationId(),
      );
      const lines = [...cart.lines, line];
      const issue = lineProblem(line, lines, stocks, d.current.tanks);
      if (issue) throw Error(issue);
      await saveDraft({ ...cart, lines });
      setAdding(false);
      setError('');
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!d.ready || !d.customers.ready)
        throw Error('Stok ve müşteri kayıtlarının yüklenmesini bekleyin.');
      const pending = cart.pending || {
        id: operationId(),
        data: {
          ...buildCartSale(
            { ...cart, discount: cart.discount.trim().replace(',', '.') },
            d.current.stocks,
            d.current.tanks,
            d.customers.rows,
          ),
          date: cart.date,
        },
      };
      await saveDraft({ ...cart, pending });
      await salesService.addSale(
        { ...pending.data, date: new Date(pending.data.date) },
        pending.id,
      );
      await saveDraft(emptyCart());
      onClose();
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  if (!open) return null;
  if (!restored)
    return (
      <Dialog title="Satış sepeti" onClose={onClose}>
        <Notice warning={!!error}>{error || 'Sepet yükleniyor…'}</Notice>
      </Dialog>
    );
  const frozen = busy || !!cart.pending;
  const totals = cartTotals(
    cart.lines,
    Number(cart.discount.trim().replace(',', '.')) || 0,
  );
  return (
    <Dialog
      title={adding ? 'Satış kalemi ekle' : 'Satış sepeti'}
      onClose={adding ? () => setAdding(false) : onClose}
      busy={busy}
    >
      {!!error && <Notice warning>{error}</Notice>}
      {adding ? (
        <>
          <Choice
            label="Tank ve stok"
            value={stockId}
            options={stocks.map((row) => ({
              id: row.id!,
              name:
                locationName(
                  d.current.tanks.find((item) => item.id === row.tankId),
                  row.sectionId,
                ) +
                ' · ' +
                (row.fishTypeName || 'Balık') +
                ' · ' +
                row.quantity +
                ' adet',
            }))}
            onChange={(id) => {
              setStockId(id);
              const chosen = stocks.find((row) => row.id === id);
              setPrice(
                chosen?.estimatedPrice != null
                  ? String(chosen.estimatedPrice)
                  : '',
              );
            }}
          />
          {stock?.estimated && (
            <Notice warning>Tahmini stoktan satış yapılıyor.</Notice>
          )}
          {stock?.purpose === 'breeding' && (
            <Notice warning>Bu stok damızlık olarak işaretlenmiş.</Notice>
          )}
          <Field
            label="Satılacak adet"
            value={qty}
            onChangeText={setQty}
            keyboardType="number-pad"
          />
          <Field
            label="Hediye adet"
            value={gift}
            onChangeText={setGift}
            keyboardType="number-pad"
          />
          <Field
            label="Birim fiyat"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
          <Button disabled={busy} onPress={append}>
            Sepete ekle
          </Button>
        </>
      ) : (
        <>
          {!cart.lines.length && <Notice>Sepet boş.</Notice>}
          {cart.lines.map((line) => (
            <Card key={line.id}>
              <Text style={styles.label}>
                {line.tankName} · {line.fishName}
              </Text>
              <Text style={styles.muted}>
                {line.quantity} adet + {line.gift} hediye ·{' '}
                {money(line.unitPrice)} / adet
              </Text>
              {!frozen && (
                <Button
                  outline
                  onPress={() =>
                    update({
                      ...cart,
                      lines: cart.lines.filter((entry) => entry.id !== line.id),
                    })
                  }
                >
                  Kaldır
                </Button>
              )}
            </Card>
          ))}
          {!frozen && (
            <Button
              outline
              onPress={() => {
                setStockId('');
                setQty('');
                setGift('');
                setPrice('');
                setError('');
                setAdding(true);
              }}
            >
              Satış kalemi ekle
            </Button>
          )}
          {!!cart.lines.length && (
            <>
              {frozen ? (
                <Notice>
                  Bekleyen satış aynı işlem kimliğiyle yeniden denenir.
                </Notice>
              ) : (
                <>
                  <Choice
                    label="Müşteri"
                    value={cart.customerId}
                    options={d.customers.rows
                      .filter((row) => row.id)
                      .map((row) => ({ id: row.id!, name: row.name }))}
                    onChange={(id) => change('customerId', id)}
                  />
                  <Field
                    label="Satış tarihi (YYYY-AA-GG)"
                    value={cart.date}
                    onChangeText={(value) => change('date', value)}
                  />
                  <Field
                    label="İndirim"
                    value={cart.discount}
                    onChangeText={(value) => change('discount', value)}
                    keyboardType="decimal-pad"
                  />
                  <Field
                    label="Not"
                    value={cart.notes}
                    onChangeText={(value) => change('notes', value)}
                  />
                </>
              )}
              <SummaryLine label="Toplam" value={money(totals.total)} />
              <Button disabled={busy} onPress={submit}>
                {busy
                  ? 'Kaydediliyor…'
                  : cart.pending
                    ? 'Tekrar dene'
                    : 'Satışı tamamla'}
              </Button>
            </>
          )}
        </>
      )}
    </Dialog>
  );
}

export function CollectionsList() {
  const d = useDataV2();
  const [selected, setSelected] = useState<RecordRow>();
  const [newPayment, setNewPayment] = useState<Sale>();
  const removal = useRowRemoval();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const paid = totalsBy(
    d.payments.rows,
    (r) => r.saleId,
    (r) => r.collectedAmount,
  );
  const rows = [
    ...(d.payments.ready ? recentFirst(d.sales.rows) : []).flatMap(
      (sale): RecordRow[] => {
        const remaining =
          sale.id && balance(sale.total, paid.get(sale.id) || 0);
        if (!remaining) return [];
        return [
          {
            id: 'sale:' + sale.id,
            title: sale.customerName,
            subtitle: displayDate(sale.date),
            amount: remaining,
            value: money(remaining),
            detail: 'Kalan alacak',
            tone: 'warning',
            status: 'pending',
            tags: {
              period: calendarMonth(sale.date),
              customer: sale.customerId,
            },
          },
        ];
      },
    ),
    ...recentFirst(d.payments.rows)
      .filter((r) => r.id)
      .map(
        (r): RecordRow => ({
          id: 'payment:' + r.id,
          title: r.customerName,
          subtitle: displayDate(r.date),
          value: money(r.collectedAmount),
          detail: 'Tahsil edildi',
          amount: r.collectedAmount,
          tone: amountTone(r.collectedAmount),
          status: 'history',
          search: r.notes,
          tags: { period: calendarMonth(r.date), customer: r.customerId },
        }),
      ),
  ];
  const sale =
    selected?.status === 'pending'
      ? d.sales.rows.find((item) => 'sale:' + item.id === selected.id)
      : undefined;
  const payment =
    selected?.status === 'history'
      ? d.payments.rows.find((item) => 'payment:' + item.id === selected.id)
      : undefined;
  return (
    <>
      <RecordList
        title="Tahsilatlar"
        searchLabel="Müşteri ara"
        rows={rows}
        primary={{
          label: 'Tahsilat durumu',
          initial: 'pending',
          options: [
            { id: 'pending', name: 'Bekleyenler' },
            { id: 'history', name: 'Geçmiş' },
          ],
        }}
        filters={[
          {
            key: 'period',
            label: 'Dönem',
            options: periodOptions(
              [...d.sales.rows, ...d.payments.rows].map((row) => row.date),
            ),
          },
          {
            key: 'customer',
            label: 'Müşteri',
            options: personOptions(
              [...d.sales.rows, ...d.payments.rows].map((s) => ({
                id: s.customerId,
                name: s.customerName,
              })),
            ),
          },
        ]}
        loading={!d.sales.ready || !d.payments.ready}
        error={d.sales.error || d.payments.error}
        rowActions={(id) => {
          const sale = d.sales.rows.find((row) => 'sale:' + row.id === id);
          if (sale)
            return [
              {
                label: 'Tahsil et',
                icon: 'plus-circle',
                onPress: () => setNewPayment(sale),
              },
            ];
          const payment = d.payments.rows.find(
            (row) => 'payment:' + row.id === id,
          );
          return payment?.id
            ? [
                {
                  label: 'İptal et',
                  icon: 'trash-2',
                  destructive: true,
                  onPress: () =>
                    removal.open({
                      title: 'Tahsilatı iptal et',
                      message:
                        payment.customerName + ' · Bağlı ödeme geri alınacak.',
                      remove: () =>
                        collectionService.deleteCollection(payment.id!),
                    }),
                },
              ]
            : [];
        }}
        open={(id) => {
          setSelected(rows.find((row) => row.id === id));
          setConfirm(false);
          setError('');
        }}
        summary={(items) => (
          <>
            <SummaryLine
              label="Kalan alacak"
              value={money(sum(items.filter((i) => i.status === 'pending')))}
            />
            <SummaryLine
              label="Tahsil edildi"
              value={money(sum(items.filter((i) => i.status === 'history')))}
            />
          </>
        )}
      />
      {selected && (
        <Dialog
          title={selected.title}
          onClose={() => setSelected(undefined)}
          busy={busy}
        >
          <SummaryLine
            label={selected.detail || 'Tutar'}
            value={selected.value || ''}
          />
          <Text style={styles.muted}>{selected.subtitle}</Text>
          {sale && (
            <>
              <SaleLines sale={sale} />
              <Button
                onPress={() => {
                  setNewPayment(sale);
                  setSelected(undefined);
                }}
              >
                Tahsilat gir
              </Button>
            </>
          )}
          {payment && (
            <>
              {!!payment.notes && (
                <Text style={styles.muted}>{payment.notes}</Text>
              )}
              {!!error && <Notice warning>{error}</Notice>}
              {confirm && <Notice warning>Bağlı ödeme geri alınacak.</Notice>}
              <Button
                outline
                disabled={busy}
                onPress={async () => {
                  if (!confirm) {
                    setConfirm(true);
                    return;
                  }
                  if (lock.current) return;
                  lock.current = true;
                  setBusy(true);
                  try {
                    await collectionService.deleteCollection(payment.id!);
                    setSelected(undefined);
                  } catch (issue) {
                    setError(errorMessage(issue));
                  } finally {
                    setBusy(false);
                    lock.current = false;
                  }
                }}
              >
                {confirm ? 'İptali onayla' : 'Tahsilatı iptal et'}
              </Button>
            </>
          )}
        </Dialog>
      )}
      {removal.dialog}
      {newPayment && (
        <PaymentForm
          sale={newPayment}
          remaining={balance(newPayment.total, paid.get(newPayment.id!) || 0)}
          onClose={() => setNewPayment(undefined)}
        />
      )}
    </>
  );
}

export function PurchasesList() {
  const d = useDataV2();
  const [add, setAdd] = useState(false);
  const [selected, setSelected] = useState<Purchase>();
  const [edit, setEdit] = useState<Purchase>();
  const removal = useRowRemoval();
  const [payment, setPayment] = useState<Purchase>();
  const paid = totalsBy(
    d.purchasePayments.rows,
    (row) => row.purchaseId,
    (row) => row.paidAmount,
  );
  const name = (row: Purchase) =>
    d.suppliers.rows.find((item) => item.id === row.supplierId)?.name ||
    'Tedarikçi belirtilmemiş';
  const remaining = (row: Purchase) =>
    balance(row.totalCostWithShipping, paid.get(row.id!) || 0);
  const rows = recentFirst(d.purchases.rows)
    .filter((row) => row.id)
    .map(
      (row): RecordRow => ({
        id: row.id!,
        title: name(row),
        subtitle:
          displayDate(row.date) + ' · ' + (row.items?.length || 0) + ' grup',
        value: money(row.totalCostWithShipping),
        amount: row.totalCostWithShipping,
        tone: amountTone(-row.totalCostWithShipping),
        detail: d.purchasePayments.ready
          ? remaining(row) > 0
            ? money(remaining(row)) + ' kalan'
            : 'Ödendi'
          : undefined,
        status: d.purchasePayments.ready
          ? remaining(row) > 0
            ? 'open'
            : 'paid'
          : undefined,
        search: (row.items || []).map((item) => item.fishName).join(' '),
        tags: {
          period: calendarMonth(row.date),
          supplier: row.supplierId || '',
        },
      }),
    );
  return (
    <>
      <RecordList
        title="Balık alışları"
        searchLabel="Tedarikçi veya tür ara"
        rows={rows}
        primary={{ label: 'Ödeme durumu', options: settlements }}
        filters={[
          {
            key: 'period',
            label: 'Dönem',
            options: periodOptions(d.purchases.rows.map((row) => row.date)),
          },
          {
            key: 'supplier',
            label: 'Tedarikçi',
            options: personOptions(d.suppliers.rows),
          },
        ]}
        loading={!d.purchases.ready}
        error={
          d.purchases.error || d.suppliers.error || d.purchasePayments.error
        }
        onAdd={
          d.ready && d.suppliers.ready && d.fish.ready
            ? () => setAdd(true)
            : undefined
        }
        addLabel="Balık alışı ekle"
        rowActions={(id) => {
          const purchase = d.purchases.rows.find((row) => row.id === id);
          if (!purchase || !d.purchasePayments.ready) return [];
          const editable = (paid.get(id) || 0) <= 0.005;
          const pay = {
            label: 'Öde',
            icon: 'credit-card' as const,
            onPress: () => setPayment(purchase),
          };
          if (!editable) return remaining(purchase) > 0 ? [pay] : [];
          const edit = {
            label: 'Düzenle',
            icon: 'edit-2' as const,
            onPress: () => setEdit(purchase),
          };
          return remaining(purchase) > 0
            ? [pay, edit]
            : [
                edit,
                {
                  label: 'İptal et',
                  icon: 'trash-2',
                  destructive: true,
                  onPress: () =>
                    removal.open({
                      title: 'Alışı iptal et',
                      message: 'Alışın stok etkisi geri alınacak.',
                      remove: () => purchaseService.deletePurchase(id),
                    }),
                },
              ];
        }}
        open={(id) =>
          setSelected(d.purchases.rows.find((row) => row.id === id))
        }
        summary={(items) => (
          <SummaryLine label="Alış toplamı" value={money(sum(items))} />
        )}
      />
      {removal.dialog}
      {add && <PurchaseForm onClose={() => setAdd(false)} />}
      {selected && (
        <Dialog title={name(selected)} onClose={() => setSelected(undefined)}>
          <SummaryLine
            label="Alış toplamı"
            value={money(selected.totalCostWithShipping)}
          />
          <Text style={styles.muted}>{displayDate(selected.date)}</Text>
          {(selected.items || []).map((item, index) => (
            <Card key={index}>
              <Text style={styles.label}>
                {item.fishName || 'Balık'}
                {item.tankName ? ' · ' + item.tankName : ''}
              </Text>
              <Text style={styles.muted}>
                {item.qty} adet · {money(item.unitPrice)} / adet
              </Text>
            </Card>
          ))}
          {!!selected.travelCost && (
            <Text style={styles.muted}>
              Yol gideri {money(selected.travelCost)}
            </Text>
          )}
          {!!selected.notes && (
            <Text style={styles.muted}>{selected.notes}</Text>
          )}
          {d.purchasePayments.ready && (
            <>
              <SummaryLine
                label="Kalan ödeme"
                value={money(remaining(selected))}
              />
              {recentFirst(
                d.purchasePayments.rows.filter(
                  (row) => row.purchaseId === selected.id,
                ),
              ).map((row) => (
                <Card key={row.id}>
                  <SummaryLine
                    label={displayDate(row.date)}
                    value={money(row.paidAmount)}
                  />
                  {!!row.notes && <Text style={styles.muted}>{row.notes}</Text>}
                </Card>
              ))}

              {remaining(selected) > 0 && (
                <Button
                  onPress={() => {
                    setPayment(selected);
                    setSelected(undefined);
                  }}
                >
                  Ödeme gir
                </Button>
              )}
              {(paid.get(selected.id!) || 0) <= 0.005 && (
                <>
                  <Button
                    outline
                    onPress={() => {
                      setEdit(selected);
                      setSelected(undefined);
                    }}
                  >
                    Düzenle
                  </Button>
                  <RemoveAction
                    label="Alışı iptal et"
                    message="Alış iptal edilecek. Stok etkisi geri alınamazsa işlem durur."
                    remove={() => purchaseService.deletePurchase(selected.id!)}
                    onRemoved={() => setSelected(undefined)}
                  />
                </>
              )}
            </>
          )}
        </Dialog>
      )}
      {edit && (
        <PurchaseEdit purchase={edit} onClose={() => setEdit(undefined)} />
      )}
      {payment && (
        <PurchasePayForm
          purchase={payment}
          remaining={remaining(payment)}
          supplierName={name(payment)}
          onClose={() => setPayment(undefined)}
        />
      )}
    </>
  );
}
