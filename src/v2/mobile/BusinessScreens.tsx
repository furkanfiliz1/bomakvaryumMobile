import React, { useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useDataV2, operationId } from './data';
import { Btn, Card, Choice, Dialog, Field, Page, ui, money } from './ui';
import {
  calendarDay,
  calendarMonth,
  displayDate,
  inPeriod,
} from '../utils/reportPeriod';
import { countAlerts } from '../utils/dashboardAlerts';
import { growthForecast } from '../utils/growthForecast';
import { outstanding } from '../utils/monthlyExpenses';
import {
  batchCount,
  countLabels,
  validDay,
  productionTasks,
} from '../utils/breeding';
import {
  destination,
  fryTankOptions,
  locationName,
  grades,
  gradeLabel,
} from '../utils/partitions';
import { errorMessage, parseNumber } from './model';
import { breedingService, type BatchAction } from '../services/breedingService';
import { salesService } from '../services/salesService';
import { ExpenseForm } from './FinanceForms';
import { collectionService } from '../services/collectionService';
import {
  buildCartSale,
  cartTotals,
  type SaleCartDraft,
} from '../utils/saleCart';
import type { BreedingPair, CountKind, FryBatch } from '../types/breeding';
import type { Sale } from '../types/sale';

export function Dashboard({
  go,
}: {
  go: (
    tab: 'Tanks' | 'Count' | 'Grade' | 'Production' | 'Sales' | 'Finance',
  ) => void;
}) {
  const d = useDataV2();
  const month = calendarMonth(new Date());
  const stocks = d.current.stocks;
  const alerts = countAlerts(stocks);
  const forecast =
    d.ready && d.movements
      ? growthForecast(stocks, d.movements, calendarDay(new Date()))
      : null;
  const tasks = productionTasks(d.batches.rows, d.pairs.rows);
  const expenses = d.expenses.rows.filter((e) => inPeriod(e.date, month));
  const sales = d.sales.rows.filter((s) => inPeriod(s.date, month));
  const total = sales.reduce((n, s) => n + Number(s.total || 0), 0);
  const expense = expenses.reduce((n, e) => n + Number(e.amount || 0), 0);
  const eggs = [
    ...new Map(
      d.batches.rows
        .filter(
          (b) =>
            b.trackingVersion === 1 &&
            !b.parentBatchId &&
            !b.sourceBatchIds?.length &&
            b.intakeKind !== 'existing' &&
            b.spawnEventId &&
            b.eggCollectedOn?.startsWith(month) &&
            b.eggCollectedOn <= calendarDay(new Date()),
        )
        .map((b) => [b.spawnEventId, b]),
    ).values(),
  ];
  const eggTotal = (kind: CountKind) =>
    eggs
      .filter((b) => b.eggCountKind === kind)
      .reduce((n, b) => n + (b.eggQuantity || 0), 0);
  const missing = d.expenses.ready ? outstanding(d.expenses.rows, month) : [];
  return (
    <Page>
      <Text style={ui.heading}>Bom Akvaryum</Text>
      <Text style={ui.muted}>
        {month.split('-').reverse().join('/')} · İşletme özeti
      </Text>
      {!d.ready && (
        <Text style={ui.muted}>{d.error || 'Envanter yükleniyor…'}</Text>
      )}
      {d.ready && alerts.locations > 0 && (
        <Btn
          label={alerts.locations + ' bölümde sayım gerekli'}
          onPress={() => go('Count')}
        />
      )}
      {d.ready && tasks.length > 0 && (
        <Btn
          label={tasks.length + ' üretim kontrolü'}
          alt
          onPress={() => go('Production')}
        />
      )}
      {!!forecast?.grading.length && (
        <Btn
          label={forecast.grading.length + ' boylama kontrolü'}
          alt
          onPress={() => go('Grade')}
        />
      )}
      {!!forecast?.nextMonth.length && (
        <Card>
          <Text style={ui.label}>Gelecek ay satış boyu tahmini</Text>
          <Text style={ui.text}>
            {forecast.nextMonth
              .filter((r) => !r.stock.estimated)
              .reduce((n, r) => n + r.stock.quantity, 0)}{' '}
            net · ≈{' '}
            {forecast.nextMonth
              .filter((r) => r.stock.estimated)
              .reduce((n, r) => n + r.stock.quantity, 0)}{' '}
            tahmini
          </Text>
        </Card>
      )}
      {missing.length > 0 && (
        <Btn
          label={missing.length + ' düzenli gider eksik'}
          alt
          onPress={() => go('Finance')}
        />
      )}
      <Card>
        <Text style={ui.label}>Bu ay</Text>
        <View style={ui.between}>
          <Text style={ui.text}>Satış</Text>
          <Text style={ui.label}>{d.sales.ready ? money(total) : '—'}</Text>
        </View>
        <View style={ui.between}>
          <Text style={ui.text}>Gider</Text>
          <Text style={ui.label}>
            {d.expenses.ready ? money(expense) : '—'}
          </Text>
        </View>
        <View style={ui.between}>
          <Text style={ui.text}>Yumurtlama</Text>
          <Text style={ui.label}>{d.batches.ready ? eggs.length : '—'}</Text>
        </View>
        {d.batches.ready && eggs.length > 0 && (
          <Text style={ui.muted}>
            {eggTotal('exact')} net · ≈ {eggTotal('estimated')} yumurta ·{' '}
            {
              eggs.filter(
                (b) => b.eggCountKind === 'unknown' || b.eggQuantity == null,
              ).length
            }{' '}
            sayılmadı
          </Text>
        )}
      </Card>
      <Card>
        <Text style={ui.label}>Güncel envanter</Text>
        <View style={ui.between}>
          <Text style={ui.text}>Fiziksel tank / bölüm</Text>
          <Text style={ui.label}>
            {d.ready
              ? d.current.summary.physical + ' / ' + d.current.summary.sections
              : '—'}
          </Text>
        </View>
        <View style={ui.between}>
          <Text style={ui.text}>Boş bölüm</Text>
          <Text style={ui.label}>
            {d.ready ? d.current.summary.empty : '—'}
          </Text>
        </View>
        <View style={ui.between}>
          <Text style={ui.text}>Net stok</Text>
          <Text style={ui.label}>
            {d.ready
              ? stocks
                  .filter((s) => !s.estimated && !s.unknown)
                  .reduce((n, s) => n + s.quantity, 0)
              : '—'}
          </Text>
        </View>
        <View style={ui.between}>
          <Text style={ui.text}>Tahmini stok</Text>
          <Text style={ui.label}>
            {d.ready
              ? '≈ ' +
                stocks
                  .filter((s) => s.estimated && !s.unknown)
                  .reduce((n, s) => n + s.quantity, 0)
              : '—'}
          </Text>
        </View>
      </Card>
      <View style={ui.row}>
        <Btn label="Tanklar" onPress={() => go('Tanks')} />
        <Btn label="Üretim" alt onPress={() => go('Production')} />
        <Btn label="Sepet / satış" alt onPress={() => go('Sales')} />
      </View>
    </Page>
  );
}
export function SalesScreen({
  cart,
  setCart,
  onSaved,
  persistPending,
}: {
  cart: SaleCartDraft;
  setCart: (c: SaleCartDraft) => void;
  onSaved: () => Promise<void>;
  persistPending: (c: SaleCartDraft) => Promise<void>;
}) {
  const d = useDataV2();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [detail, setDetail] = useState<Sale>();
  const [limit, setLimit] = useState(30);
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!d.ready || !d.customers.ready)
        throw Error('Güncel stok ve müşteri verileri yüklenmeli.');
      const pending =
        cart.pending ||
        (() => {
          const sale = buildCartSale(
            cart,
            d.current.stocks,
            d.current.tanks,
            d.customers.rows,
          );
          return { id: operationId(), data: { ...sale, date: cart.date } };
        })();
      await persistPending({ ...cart, pending });
      await salesService.addSale(
        { ...pending.data, date: new Date(pending.data.date) },
        pending.id,
      );
      await onSaved();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  const frozen = busy || !!cart.pending;
  return (
    <Page>
      <Text style={ui.heading}>Sepet</Text>
      {!cart.lines.length && (
        <Text style={ui.muted}>Tanklardan satılacak balıkları ekle.</Text>
      )}
      {cart.lines.map((l) => (
        <Card key={l.id}>
          <View style={ui.between}>
            <Text style={ui.label}>
              {l.tankName} · {l.fishName}
            </Text>
            <Btn
              label="Kaldır"
              alt
              disabled={frozen}
              onPress={() =>
                setCart({
                  ...cart,
                  lines: cart.lines.filter((x) => x.id !== l.id),
                })
              }
            />
          </View>
          <Text style={ui.text}>
            {l.quantity} adet + {l.gift} hediye · {money(l.unitPrice)} / adet
          </Text>
          <Text style={ui.label}>{money(l.quantity * l.unitPrice)}</Text>
        </Card>
      ))}
      {cart.lines.length > 0 && (
        <Card>
          {!frozen && (
            <Choice
              label="Müşteri"
              value={cart.customerId}
              options={d.customers.rows
                .filter((c) => c.id)
                .map((c) => ({ id: c.id!, name: c.name }))}
              onChange={(id) => setCart({ ...cart, customerId: id })}
            />
          )}
          {frozen && (
            <Text style={ui.text}>
              {d.customers.rows.find((c) => c.id === cart.customerId)?.name ||
                cart.customerId}
            </Text>
          )}
          <Field
            label="Satış tarihi (YYYY-AA-GG)"
            value={cart.date}
            onChangeText={(date) => setCart({ ...cart, date })}
            editable={!frozen}
          />
          <Field
            label="İndirim"
            value={cart.discount}
            onChangeText={(discount) => setCart({ ...cart, discount })}
            keyboardType="decimal-pad"
            editable={!frozen}
          />
          <Text style={ui.label}>
            Toplam{' '}
            {money(cartTotals(cart.lines, Number(cart.discount || 0)).total)}
          </Text>
          {cart.pending && (
            <Text style={ui.muted}>
              Bekleyen satış: tekrar deneme aynı işlem kimliğini kullanır.
            </Text>
          )}
          {error !== '' && <Text style={ui.error}>{error}</Text>}
          <Btn
            label={
              busy
                ? 'Kaydediliyor…'
                : cart.pending
                  ? 'Bekleyen satışı tekrar dene'
                  : 'Satışı tamamla'
            }
            disabled={busy || !d.ready}
            onPress={save}
          />
        </Card>
      )}
      <Text style={ui.heading}>Son satışlar</Text>
      {!d.sales.ready && (
        <Text style={ui.muted}>{d.sales.error || 'Yükleniyor…'}</Text>
      )}
      {[...d.sales.rows]
        .sort((a, b) => calendarDay(b.date).localeCompare(calendarDay(a.date)))
        .slice(0, limit)
        .map((s) => (
          <Card key={s.id}>
            <View style={ui.between}>
              <View>
                <Text style={ui.label}>{s.customerName}</Text>
                <Text style={ui.muted}>
                  {displayDate(s.date)} · {s.items?.length || 0} kalem
                </Text>
              </View>
              <Btn label={money(s.total)} alt onPress={() => setDetail(s)} />
            </View>
          </Card>
        ))}
      {d.sales.rows.length > limit && (
        <Btn label="Daha fazla" alt onPress={() => setLimit((n) => n + 30)} />
      )}
      {detail && (
        <Dialog
          title={detail.customerName}
          onClose={() => setDetail(undefined)}
        >
          {detail.items?.map((i, index) => (
            <Card key={index}>
              <Text style={ui.label}>
                {i.fishName} · {i.tankName || ''}
              </Text>
              <Text style={ui.text}>
                {i.quantity} adet + {i.gift || 0} hediye · {money(i.unitPrice)}
              </Text>
              <Text style={ui.label}>{money(i.total)}</Text>
            </Card>
          ))}
        </Dialog>
      )}
    </Page>
  );
}
export function ProductionScreen() {
  const d = useDataV2();
  const [pair, setPair] = useState<BreedingPair>();
  const [createPair, setCreatePair] = useState(false);
  const [batch, setBatch] = useState<FryBatch>();
  const [mode, setMode] = useState<'pairs' | 'fry'>('pairs');
  const pairs = d.pairs.rows.filter((p) => p.isActive);
  const batches = d.batches.rows.filter((b) => b.stage !== 'closed');
  const tankName = (tankId?: string | null, slot?: string) => {
    const t = d.current.tanks.find((x) => x.id === tankId);
    return t ? locationName(t, slot) : 'Tank belirsiz';
  };
  return (
    <Page>
      <View style={ui.row}>
        <Btn
          label="Çiftler"
          alt={mode !== 'pairs'}
          onPress={() => setMode('pairs')}
        />
        <Btn
          label="Yavrular"
          alt={mode !== 'fry'}
          onPress={() => setMode('fry')}
        />
      </View>
      {!d.ready && <Text style={ui.muted}>{d.error || 'Yükleniyor…'}</Text>}
      {mode === 'pairs' && (
        <Btn
          label="+ Çift"
          disabled={!d.ready || !d.fish.ready}
          onPress={() => setCreatePair(true)}
        />
      )}
      {mode === 'pairs' &&
        pairs.map((p) => (
          <Card key={p.id}>
            <View style={ui.between}>
              <View>
                <Text style={ui.label}>{tankName(p.tankId, p.sectionId)}</Text>
                <Text style={ui.text}>
                  {p.maleFishName} / {p.femaleFishName}
                </Text>
                <Text style={ui.muted}>{p.pairCode}</Text>
              </View>
              <Btn
                label="+ Yumurta"
                disabled={!d.ready}
                onPress={() => setPair(p)}
              />
            </View>
          </Card>
        ))}
      {mode === 'fry' &&
        batches.map((b) => (
          <Card key={b.id}>
            <Text style={ui.label}>
              {b.sourceTankLabel || b.pairCode} →{' '}
              {tankName(b.tankId, b.sectionId)}
            </Text>
            <Text style={ui.text}>
              {b.fishTypeName} ·{' '}
              {b.stage === 'eggs' ? 'Yumurta' : batchCount(b)}
            </Text>
            <Text style={ui.muted}>{displayDate(b.eggCollectedOn)}</Text>
            <Btn
              label="İşlem"
              alt
              disabled={!d.ready}
              onPress={() => setBatch(b)}
            />
          </Card>
        ))}
      {createPair && <PairForm onClose={() => setCreatePair(false)} />}
      {pair && <SpawnForm pair={pair} onClose={() => setPair(undefined)} />}
      {batch && <FryForm batch={batch} onClose={() => setBatch(undefined)} />}
    </Page>
  );
}
function SpawnForm({
  pair,
  onClose,
}: {
  pair: BreedingPair;
  onClose: () => void;
}) {
  const d = useDataV2();
  const [fish, setFish] = useState(pair.femaleFishId);
  const [target, setTarget] = useState('');
  const [date, setDate] = useState(calendarDay(new Date()));
  const [qty, setQty] = useState('');
  const [kind, setKind] = useState<CountKind>('unknown');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const op = useRef(operationId());
  const options = fryTankOptions(
    d.current.tanks,
    d.current.stocks,
    d.pairs.rows,
    d.batches.rows,
  );
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!target) throw Error('Yavru hedefi seçin.');
      await breedingService.startBatch(op.current, {
        pairId: pair.id,
        fishTypeId: fish,
        eggCollectedOn: date,
        ...destination(target),
        quantity: kind === 'unknown' ? null : parseNumber(qty, true),
        countKind: kind,
        notes: '',
      });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog title="Yumurta kaydı" onClose={onClose} busy={busy}>
      <Choice
        label="Yavru türü"
        value={fish}
        options={d.fish.rows
          .filter((f) => f.id)
          .map((f) => ({ id: f.id!, name: f.name }))}
        onChange={setFish}
      />
      <Choice
        label="Yavru tankı"
        value={target}
        options={options}
        onChange={setTarget}
      />
      <Field
        label="Yumurta tarihi (YYYY-AA-GG)"
        value={date}
        onChangeText={setDate}
      />
      <Choice
        label="Sayım"
        value={kind}
        options={Object.entries(countLabels).map(([id, name]) => ({
          id,
          name,
        }))}
        onChange={(v) => setKind(v as CountKind)}
      />
      {kind !== 'unknown' && (
        <Field
          label="Yumurta adedi"
          value={qty}
          onChangeText={setQty}
          keyboardType="number-pad"
        />
      )}
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn label="Kaydet" onPress={submit} disabled={busy || !d.ready} />
    </Dialog>
  );
}
function PairForm({ onClose }: { onClose: () => void }) {
  const d = useDataV2();
  const [code, setCode] = useState('');
  const [male, setMale] = useState('');
  const [female, setFemale] = useState('');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const op = useRef(operationId());
  const options = d.fish.rows
    .filter((f) => f.id)
    .map((f) => ({ id: f.id!, name: f.name }));
  const tanks = d.current.rows
    .filter((r) => r.isActive && r.slot && r.usage === 'Boş')
    .map((r) => ({
      id: r.tankId + '|' + r.slot,
      name: r.code + ' · ' + r.roomName,
    }));
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!target || !code.trim()) throw Error('Çift adı ve tank seçin.');
      await breedingService.savePair(
        op.current,
        {
          ...destination(target),
          pairCode: code,
          maleFishId: male,
          femaleFishId: female,
          isActive: true,
          notes: '',
        },
        true,
      );
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog title="Damızlık çift ekle" onClose={onClose} busy={busy}>
      <Choice
        label="Boş tank / bölüm"
        options={tanks}
        value={target}
        onChange={setTarget}
      />
      <Field
        label="Çift kimliği (değişmeyen)"
        value={code}
        onChangeText={setCode}
      />
      <Choice label="Erkek" value={male} options={options} onChange={setMale} />
      <Choice
        label="Dişi"
        value={female}
        options={options}
        onChange={setFemale}
      />
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn label="Kaydet" disabled={busy || !d.ready} onPress={submit} />
    </Dialog>
  );
}
function FryForm({ batch, onClose }: { batch: FryBatch; onClose: () => void }) {
  const d = useDataV2();
  const canCheck =
    !batch.firstCheck &&
    batch.stage === 'eggs' &&
    !batch.parentBatchId &&
    !batch.sourceBatchIds?.length;
  const [action, setAction] = useState<BatchAction>(
    canCheck ? 'check' : 'count',
  );
  const [date, setDate] = useState(calendarDay(new Date()));
  const [qty, setQty] = useState(
    batch.quantity != null ? String(batch.quantity) : '',
  );
  const [kind, setKind] = useState<CountKind>(
    batch.countKind === 'exact' ? 'exact' : 'estimated',
  );
  const [outcome, setOutcome] = useState('swimming');
  const [note, setNote] = useState('');
  const [target, setTarget] = useState('');
  const [grade, setGrade] = useState('Piç');
  const [price, setPrice] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const op = useRef(operationId());
  const check = action === 'check';
  const needsTarget = ['transfer', 'split', 'growout', 'stock'].includes(
    action,
  );
  const needsCount =
    ['count', 'loss', 'split', 'growout', 'stock'].includes(action) ||
    (check && outcome === 'swimming');
  const countKindNeeded =
    ['check', 'growout', 'count'].includes(action) &&
    (!check || outcome === 'swimming');
  const canMove =
    batch.quantity != null &&
    batch.quantity > 0 &&
    batch.countKind !== 'unknown';
  const options = [
    ...(canCheck ? [{ id: 'check', name: 'İlk kontrol' }] : []),
    { id: 'count', name: 'Sayım' },
    { id: 'transfer', name: 'Tank değiştir' },
    ...(canMove
      ? [
          { id: 'loss', name: 'Ölüm' },
          { id: 'split', name: 'Böl' },
          { id: 'stock', name: 'Stoka aktar' },
        ]
      : []),
    ...(batch.pairId &&
    !batch.growoutCheckpoint &&
    !batch.productionReleased &&
    !batch.mixedAges &&
    !batch.sourceBatchIds?.length
      ? [{ id: 'growout', name: 'Büyütmeye çıkış' }]
      : []),
  ];
  const targets =
    action === 'stock'
      ? d.current.rows
          .filter((r) => r.isActive && r.slot)
          .map((r) => ({
            id: r.tankId + '|' + r.slot,
            name: r.code + ' · ' + r.roomName,
          }))
      : fryTankOptions(
          d.current.tanks,
          d.current.stocks,
          d.pairs.rows,
          d.batches.rows,
        );
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (needsTarget && !target) throw Error('Hedef tank seçin.');
      await breedingService.move(batch.id, op.current, {
        type: action,
        date,
        ...(countKindNeeded ? { countKind: kind } : {}),
        ...(needsCount && (!check || kind !== 'unknown')
          ? { quantity: parseNumber(qty, true) }
          : {}),
        ...(check
          ? { outcome: outcome as 'swimming' | 'failed' | 'pending' }
          : {}),
        ...(needsTarget ? destination(target) : {}),
        ...(action === 'stock' ? { grade, price: parseNumber(price) } : {}),
        note,
      });
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog title="Yavru işlemi" onClose={onClose} busy={busy}>
      <Text style={ui.label}>
        {batch.fishTypeName} · {batchCount(batch)}
      </Text>
      <Choice
        label="İşlem"
        value={action}
        options={options}
        onChange={(v) => {
          setAction(v as BatchAction);
          setQty(
            v === 'loss' || v === 'split'
              ? ''
              : batch.quantity != null
                ? String(batch.quantity)
                : '',
          );
        }}
      />
      {check && (
        <Choice
          label="Sonuç"
          value={outcome}
          options={[
            { id: 'swimming', name: 'Serbest yüzüş' },
            { id: 'pending', name: 'Beklemede' },
            { id: 'failed', name: 'Başarısız' },
          ]}
          onChange={setOutcome}
        />
      )}
      {needsTarget && (
        <Choice
          label="Hedef"
          value={target}
          options={targets}
          onChange={setTarget}
        />
      )}
      <Field label="Tarih" value={date} onChangeText={setDate} />
      {countKindNeeded && (
        <Choice
          label="Sayım"
          value={kind}
          options={Object.entries(countLabels)
            .filter(([id]) => check || id !== 'unknown')
            .map(([id, name]) => ({ id, name }))}
          onChange={(v) => setKind(v as CountKind)}
        />
      )}
      {needsCount && (!check || kind !== 'unknown') && (
        <Field
          label="Adet"
          value={qty}
          onChangeText={setQty}
          keyboardType="number-pad"
        />
      )}
      {action === 'stock' && (
        <>
          <Choice
            label="Boy"
            value={grade}
            options={grades.map((g) => ({ id: g, name: gradeLabel(g) }))}
            onChange={setGrade}
          />
          <Field
            label="Tahmini birim fiyat"
            value={price}
            onChangeText={setPrice}
            keyboardType="decimal-pad"
          />
        </>
      )}
      <Field label="Not" value={note} onChangeText={setNote} />
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn label="Kaydet" onPress={submit} disabled={busy || !d.ready} />
    </Dialog>
  );
}
export function FinanceScreen() {
  const d = useDataV2();
  const [expense, setExpense] = useState(false);
  const [selected, setSelected] = useState<Sale>();
  const [mode, setMode] = useState<'collections' | 'expenses'>('collections');
  const received = (id?: string) =>
    d.payments.rows
      .filter((p) => p.saleId === id)
      .reduce((n, p) => n + Number(p.collectedAmount || 0), 0);
  const unpaid = d.sales.rows.filter(
    (s) => s.id && s.total - received(s.id) > 0.005,
  );
  const month = calendarMonth(new Date());
  return (
    <Page>
      <View style={ui.row}>
        <Btn
          label="Tahsilatlar"
          alt={mode !== 'collections'}
          onPress={() => setMode('collections')}
        />
        <Btn
          label="Giderler"
          alt={mode !== 'expenses'}
          onPress={() => setMode('expenses')}
        />
      </View>
      {mode === 'collections' &&
        (!d.sales.ready || !d.payments.ready ? (
          <Text style={ui.muted}>
            {d.sales.error || d.payments.error || 'Yükleniyor…'}
          </Text>
        ) : (
          <>
            <Text style={ui.label}>
              Kalan{' '}
              {money(unpaid.reduce((n, s) => n + s.total - received(s.id), 0))}
            </Text>
            {unpaid.map((s) => (
              <Card key={s.id}>
                <View style={ui.between}>
                  <View>
                    <Text style={ui.label}>{s.customerName}</Text>
                    <Text style={ui.muted}>
                      {displayDate(s.date)} · {money(s.total - received(s.id))}{' '}
                      kalan
                    </Text>
                  </View>
                  <Btn label="Tahsilat" onPress={() => setSelected(s)} />
                </View>
              </Card>
            ))}
          </>
        ))}
      {mode === 'expenses' && (
        <>
          <Btn
            label="+ Gider"
            disabled={!d.expenses.ready}
            onPress={() => setExpense(true)}
          />
          <Text style={ui.label}>
            Bu ay ·{' '}
            {money(
              d.expenses.rows
                .filter((e) => inPeriod(e.date, month))
                .reduce((n, e) => n + e.amount, 0),
            )}
          </Text>
          {d.expenses.rows
            .filter((e) => inPeriod(e.date, month))
            .map((e) => (
              <Card key={e.id}>
                <View style={ui.between}>
                  <Text style={ui.label}>{e.category}</Text>
                  <Text style={ui.label}>{money(e.amount)}</Text>
                </View>
                <Text style={ui.muted}>
                  {displayDate(e.date)} · {e.description}
                </Text>
              </Card>
            ))}
        </>
      )}
      {expense && <ExpenseForm onClose={() => setExpense(false)} />}
      {selected && (
        <PaymentForm
          sale={selected}
          remaining={selected.total - received(selected.id)}
          onClose={() => setSelected(undefined)}
        />
      )}
    </Page>
  );
}
function PaymentForm({
  sale,
  remaining,
  onClose,
}: {
  sale: Sale;
  remaining: number;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState(remaining.toFixed(2));
  const [date, setDate] = useState(calendarDay(new Date()));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const op = useRef(operationId());
  async function submit() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (!sale.id || !validDay(date)) throw Error('Geçerli tarih seçin.');
      const n = parseNumber(amount);
      if (n <= 0 || n > remaining) throw Error('Kalan tutarı kontrol edin.');
      await collectionService.addCollection(
        {
          saleId: sale.id,
          customerId: sale.customerId,
          customerName: sale.customerName,
          saleTotal: sale.total,
          collectedAmount: n,
          date: new Date(date),
        },
        op.current,
      );
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog title={sale.customerName} onClose={onClose} busy={busy}>
      <Text style={ui.label}>Kalan {money(remaining)}</Text>
      {sale.items?.map((i, index) => (
        <Text key={index} style={ui.text}>
          {i.fishName} · {i.quantity} adet · {money(i.unitPrice)}
        </Text>
      ))}
      <Field
        label="Tahsilat tutarı"
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
      />
      <Field label="Tarih" value={date} onChangeText={setDate} />
      {error !== '' && <Text style={ui.error}>{error}</Text>}
      <Btn label="Tahsilatı kaydet" disabled={busy} onPress={submit} />
    </Dialog>
  );
}
