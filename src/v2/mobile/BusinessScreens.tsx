import { VisualTarget } from './VisualTarget';
import { confirmAction } from './confirm';
import { Intake, FryHistory } from './FryExtras';
import { cartStockAvailable, makeCartLine } from '../utils/saleCart';
import { resolveSection, portion } from '../utils/partitions';
import React, { useRef, useState } from 'react';
import { Text, View, TouchableOpacity, TextInput } from 'react-native';
import { useDataV2, operationId } from './data';
import { Btn, Card, Choice, Dialog, Field, Page, ui, money } from './ui';
import { calendarDay, displayDate, inPeriod } from '../utils/reportPeriod';
import { batchCount, countLabels, validDay } from '../utils/breeding';
import {
  destination,
  fryTankOptions,
  locationName,
  grades,
  gradeLabel,
  saleAmounts,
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
import type {
  BreedingPair,
  CountKind,
  FryBatch,
  PairEndReason,
  PairLifecycleEvent,
} from '../types/breeding';
import type { Expense } from '../types/expense';
import { expenseService } from '../services/expenseService';
import type { Sale } from '../types/sale';

export function SalesScreen({
  cart,
  setCart,
  onSaved,
  persistPending,
  onAdd,
}: {
  cart: SaleCartDraft;
  setCart: (c: SaleCartDraft) => void;
  onSaved: () => Promise<void>;
  persistPending: (c: SaleCartDraft) => Promise<void>;
  onAdd?: () => void;
}) {
  const d = useDataV2();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [detail, setDetail] = useState<Sale>();
  const [editingSale, setEditingSale] = useState<Sale>();
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState('');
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
      <View style={ui.between}>
        <Text style={ui.heading}>Sepet</Text>
        {onAdd && (
          <Btn
            label="+ Satış kalemi"
            disabled={!!cart.pending}
            onPress={onAdd}
          />
        )}
      </View>
      {!cart.lines.length && (
        <Text style={ui.muted}>Tanklardan satılacak balıkları ekle.</Text>
      )}
      {cart.lines.map(l => (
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
                  lines: cart.lines.filter(x => x.id !== l.id),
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
                .filter(c => c.id)
                .map(c => ({ id: c.id!, name: c.name }))}
              onChange={id => setCart({ ...cart, customerId: id })}
            />
          )}
          {frozen && (
            <Text style={ui.text}>
              {d.customers.rows.find(c => c.id === cart.customerId)?.name ||
                cart.customerId}
            </Text>
          )}
          <Field
            label="Satış tarihi (YYYY-AA-GG)"
            value={cart.date}
            onChangeText={date => setCart({ ...cart, date })}
            editable={!frozen}
          />
          <Field
            label="İndirim"
            value={cart.discount}
            onChangeText={discount => setCart({ ...cart, discount })}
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
      <Text style={ui.heading}>Satışlar</Text>
      <Field
        label="Müşteri / tür ara"
        value={search}
        onChangeText={setSearch}
      />
      <Field
        label="Dönem (YYYY veya YYYY-AA)"
        value={period}
        onChangeText={setPeriod}
      />
      {!d.sales.ready && (
        <Text style={ui.muted}>{d.sales.error || 'Yükleniyor…'}</Text>
      )}
      {[...d.sales.rows]
        .filter(
          s =>
            inPeriod(s.date, period) &&
            (
              s.customerName +
              ' ' +
              (s.items || []).map(i => i.fishName).join(' ')
            )
              .toLocaleLowerCase('tr')
              .includes(search.toLocaleLowerCase('tr')),
        )
        .sort((a, b) => calendarDay(b.date).localeCompare(calendarDay(a.date)))
        .slice(0, limit)
        .map(s => (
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
        <Btn label="Daha fazla" alt onPress={() => setLimit(n => n + 30)} />
      )}
      {detail && (
        <Dialog
          title={detail.customerName}
          onClose={() => setDetail(undefined)}
        >
          <Text style={ui.label}>Toplam {money(detail.total)}</Text>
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
          {d.payments.ready &&
            detail.id &&
            !d.payments.rows.some(p => p.saleId === detail.id) && (
              <Btn
                label="Düzenle / iptal"
                alt
                onPress={() => {
                  setEditingSale(detail);
                  setDetail(undefined);
                }}
              />
            )}
        </Dialog>
      )}
      {editingSale && (
        <SaleEdit
          sale={editingSale}
          onClose={() => setEditingSale(undefined)}
        />
      )}
    </Page>
  );
}
export function ProductionScreen({
  initialMode = 'pairs',
  standalone = false,
}: { initialMode?: 'pairs' | 'fry'; standalone?: boolean } = {}) {
  const d = useDataV2();
  const [pair, setPair] = useState<BreedingPair>();
  const [intake, setIntake] = useState(false);
  const [history, setHistory] = useState<FryBatch>();
  const [createPair, setCreatePair] = useState(false);
  const [pairManage, setPairManage] = useState<BreedingPair>();
  const [showClosed, setShowClosed] = useState(false);
  const [q, setQ] = useState('');
  const [batch, setBatch] = useState<FryBatch>();
  const [mode, setMode] = useState<'pairs' | 'fry'>(initialMode);
  const pairs = d.pairs.rows.filter(p => showClosed || p.isActive);
  const batches = d.batches.rows.filter(
    b => showClosed || b.stage !== 'closed',
  );
  const tankName = (tankId?: string | null, slot?: string) => {
    const t = d.current.tanks.find(x => x.id === tankId);
    return t ? locationName(t, slot) : 'Tank belirsiz';
  };
  return (
    <Page>
      {!standalone && (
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
      )}
      {!d.ready && <Text style={ui.muted}>{d.error || 'Yükleniyor…'}</Text>}
      <View style={ui.row}>
        <TextInput
          style={[ui.input, { flex: 1, minWidth: 110 }]}
          accessibilityLabel="Tank veya tür ara"
          placeholder="Tank veya tür ara"
          value={q}
          onChangeText={setQ}
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {mode === 'pairs' && (
          <Btn
            label="+ Çift"
            disabled={!d.ready || !d.fish.ready}
            onPress={() => setCreatePair(true)}
          />
        )}
        <Btn
          alt
          label={showClosed ? 'Aktifler' : 'Tümü'}
          onPress={() => setShowClosed(v => !v)}
        />
      </View>
      {mode === 'pairs' && (
        <View
          style={{
            backgroundColor: '#fff',
            borderRadius: 12,
            overflow: 'hidden',
          }}
        >
          {pairs
            .map(p => ({ p, tank: tankName(p.tankId, p.sectionId) }))
            .filter(({ p, tank }) =>
              [tank, p.pairCode, p.maleFishName, p.femaleFishName]
                .join(' ')
                .toLocaleLowerCase('tr')
                .includes(q.trim().toLocaleLowerCase('tr')),
            )
            .sort(
              (a, b) =>
                Number(b.tank.toLowerCase() === q.trim().toLowerCase()) -
                  Number(a.tank.toLowerCase() === q.trim().toLowerCase()) ||
                a.tank.localeCompare(b.tank, 'tr', { numeric: true }),
            )
            .map(({ p, tank }) => (
              <View
                key={p.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingHorizontal: 10,
                  borderBottomWidth: 1,
                  borderBottomColor: '#e4ecf1',
                }}
              >
                <TouchableOpacity
                  onPress={() => setPairManage(p)}
                  accessibilityLabel={tank + ' çift işlemleri'}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    flexDirection: 'row',
                    gap: 8,
                    minHeight: 50,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 15,
                      color: '#005782',
                      fontWeight: '700',
                      maxWidth: '42%',
                    }}
                    numberOfLines={1}
                  >
                    {tank}
                  </Text>
                  <Text style={[ui.text, { flex: 1 }]} numberOfLines={1}>
                    {p.isActive ? '' : 'Pasif · '}
                    {p.maleFishName === p.femaleFishName
                      ? p.maleFishName
                      : p.maleFishName + ' / ' + p.femaleFishName}
                  </Text>
                </TouchableOpacity>
                {p.isActive && (
                  <TouchableOpacity
                    disabled={!d.ready}
                    style={{
                      minHeight: 46,
                      justifyContent: 'center',
                      paddingLeft: 8,
                    }}
                    onPress={() => setPair(p)}
                  >
                    <Text style={{ color: '#006da6', fontWeight: '600' }}>
                      + Yavru al
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))}
        </View>
      )}
      {mode === 'fry' && (
        <Btn
          label="+ Çiftsiz yavru"
          disabled={!d.ready || !d.fish.ready}
          onPress={() => setIntake(true)}
        />
      )}
      {intake && <Intake onClose={() => setIntake(false)} />}
      {history && (
        <FryHistory batch={history} onClose={() => setHistory(undefined)} />
      )}
      {mode === 'fry' &&
        batches
          .filter(b =>
            (
              b.fishTypeName +
              ' ' +
              tankName(b.tankId, b.sectionId) +
              ' ' +
              b.sourceTankLabel +
              ' ' +
              b.pairCode
            )
              .toLocaleLowerCase('tr')
              .includes(q.toLocaleLowerCase('tr')),
          )
          .map(b => (
            <Card key={b.id}>
              <Text style={ui.label}>
                {b.sourceTankLabel || b.pairCode || 'Çiftsiz'} →{' '}
                {tankName(b.tankId, b.sectionId)}
              </Text>
              <Text style={ui.text}>
                {b.fishTypeName} ·{' '}
                {b.stage === 'eggs' ? 'Yumurta' : batchCount(b)}
              </Text>
              <Text style={ui.muted}>{displayDate(b.eggCollectedOn)}</Text>
              <View style={ui.row}>
                <Btn alt label="Geçmiş" onPress={() => setHistory(b)} />
                <Btn
                  label="İşlem"
                  alt
                  disabled={
                    !d.ready ||
                    (b.stage === 'closed' &&
                      !b.growoutCheckpoint &&
                      (b.firstCheck?.outcome !== 'swimming' ||
                        !!b.parentBatchId))
                  }
                  onPress={() => setBatch(b)}
                />
              </View>
            </Card>
          ))}
      {pairManage && (
        <PairManage
          pair={pairManage}
          onClose={() => setPairManage(undefined)}
        />
      )}
      {createPair && <PairForm onClose={() => setCreatePair(false)} />}
      {pair && <SpawnForm pair={pair} onClose={() => setPair(undefined)} />}
      {batch && <FryForm batch={batch} onClose={() => setBatch(undefined)} />}
    </Page>
  );
}
export function SpawnForm({
  pair,
  onClose,
}: {
  pair: BreedingPair;
  onClose: () => void;
}) {
  const d = useDataV2();
  const [fish, setFish] = useState(pair.maleFishId);
  const [target, setTarget] = useState('');
  const [eggSite, setEggSite] = useState<'tile' | 'aquarium'>('tile');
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
      if (eggSite === 'tile' && !target) throw Error('Yavru hedefi seçin.');
      await breedingService.startBatch(op.current, {
        pairId: pair.id,
        fishTypeId: fish,
        eggCollectedOn: date,
        eggSite,
        ...(eggSite === 'aquarium' ? { tankId: null } : destination(target)),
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
    <Dialog
      title={
        locationName(
          d.current.tanks.find(t => t.id === pair.tankId),
          pair.sectionId,
        ) + ' · Yavru al'
      }
      onClose={onClose}
      busy={busy}
    >
      <Choice
        label="Yavru türü"
        value={fish}
        options={d.fish.rows
          .filter(f => f.id)
          .map(f => ({ id: f.id!, name: f.name }))}
        onChange={setFish}
      />
      <Choice
        label="Yumurta nerede?"
        value={eggSite}
        options={[
          { id: 'tile', name: 'Fayans' },
          ...(pair.tankId
            ? [{ id: 'aquarium', name: 'Akvaryum · kendi tankında' }]
            : []),
        ]}
        onChange={id => setEggSite(id === 'aquarium' ? 'aquarium' : 'tile')}
      />
      {eggSite === 'tile' && (
        <>
          <VisualTarget
            options={options}
            value={target}
            onChange={setTarget}
            source={pair.tankId ? pair.tankId + '|' + (pair.sectionId || 'main') : undefined}
            stepByStep
          />
          <Choice
            label="Yavru tankı"
            value={target}
            options={options}
            onChange={setTarget}
          />
        </>
      )}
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
        onChange={v => setKind(v as CountKind)}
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
export function PairForm({ onClose }: { onClose: () => void }) {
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
    .filter(f => f.id)
    .map(f => ({ id: f.id!, name: f.name }));
  const tanks = d.current.rows
    .filter(r => r.isActive && r.slot && r.usage === 'Boş')
    .map(r => ({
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
export function FryForm({
  batch,
  onClose,
  initial,
}: {
  batch: FryBatch;
  onClose: () => void;
  initial?: 'transfer' | 'check';
}) {
  const d = useDataV2();
  const canCheck =
    !batch.firstCheck &&
    batch.stage !== 'closed' &&
    !batch.productionReleased &&
    !batch.growoutCheckpoint &&
    !batch.parentBatchId &&
    !batch.sourceBatchIds?.length;
  const [action, setAction] = useState<BatchAction>(
    initial ??
      (batch.stage === 'closed'
        ? batch.growoutCheckpoint
          ? 'correctGrowout'
          : 'correctCheck'
        : canCheck
          ? 'check'
          : 'count'),
  );
  const [date, setDate] = useState(calendarDay(new Date()));
  const [qty, setQty] = useState(
    batch.quantity != null ? String(batch.quantity) : '',
  );
  const [kind, setKind] = useState<CountKind>(
    batch.countKind === 'exact' ? 'exact' : 'estimated',
  );
  const [outcome, setOutcome] = useState(
    batch.freeSwimmingOn ? 'swimming' : 'pending',
  );
  const [note, setNote] = useState('');
  const [target, setTarget] = useState('');
  const [grade, setGrade] = useState('Piç');
  const [price, setPrice] = useState('0');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  const op = useRef(operationId());
  const [mergeTarget, setMergeTarget] = useState('');
  const tank = d.current.tanks.find(t => t.id === batch.tankId);
  const others = d.batches.rows.filter(
    b =>
      tank &&
      b.id !== batch.id &&
      b.stage !== 'closed' &&
      b.fishTypeId === batch.fishTypeId &&
      b.tankId === batch.tankId &&
      b.quantity != null &&
      b.countKind !== 'unknown' &&
      resolveSection(tank, b.sectionId)?.id ===
        resolveSection(tank, batch.sectionId)?.id,
  );
  const check = action === 'check';
  const needsTarget = ['transfer', 'split', 'growout', 'stock'].includes(
    action,
  );
  const needsCount =
    [
      'correctCheck',
      'correctGrowout',
      'count',
      'loss',
      'split',
      'growout',
      'stock',
    ].includes(action) ||
    (check && outcome === 'swimming');
  const countKindNeeded =
    ['correctCheck', 'correctGrowout', 'check', 'growout', 'count'].includes(
      action,
    ) &&
    (!check || outcome === 'swimming');
  const canMove =
    batch.quantity != null &&
    batch.quantity > 0 &&
    batch.countKind !== 'unknown';
  const options = [
    ...(batch.firstCheck?.outcome === 'swimming' && !batch.parentBatchId
      ? [{ id: 'correctCheck', name: 'İlk ölçümü düzelt' }]
      : []),
    ...(batch.growoutCheckpoint
      ? [{ id: 'correctGrowout', name: 'Büyütme ölçümünü düzelt' }]
      : []),
    ...(batch.stage === 'closed'
      ? []
      : [
          ...(canMove && others.length
            ? [{ id: 'merge', name: 'Parti birleştir' }]
            : []),
          ...(!batch.freeSwimmingOn && !canCheck
            ? [{ id: 'swim', name: 'Serbest yüzüş' }]
            : []),
          ...(batch.stage !== 'ready' && canMove
            ? [{ id: 'ready', name: 'Hazır işaretle' }]
            : []),
          ...(!batch.quantity ? [{ id: 'close', name: 'Partiyi kapat' }] : []),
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
        ]),
  ];
  const targets =
    action === 'stock'
      ? d.current.rows
          .filter(r => r.isActive && r.slot)
          .map(r => ({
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
        ...(action === 'merge' ? { targetBatchId: mergeTarget } : {}),
        date,
        ...(countKindNeeded
          ? { countKind: check && !qty.trim() ? 'unknown' : kind }
          : {}),
        ...(needsCount && (!check || (kind !== 'unknown' && qty.trim()))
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
        {batch.sourceTankLabel || batch.pairCode} →{' '}
        {locationName(tank, batch.sectionId)} · {batch.fishTypeName} ·{' '}
        {batchCount(batch)}
      </Text>
      <Choice
        label="İşlem"
        value={action}
        options={options}
        onChange={v => {
          setAction(v as BatchAction);
          if (v !== 'check' && kind === 'unknown') setKind('estimated');
          if (v.startsWith('correct')) {
            setQty('');
            setNote('');
            return;
          }
          setQty(
            v === 'loss' || v === 'split'
              ? ''
              : batch.quantity != null
                ? String(batch.quantity)
                : '',
          );
        }}
      />
      {action === 'merge' && (
        <Choice
          label="Hedef parti · kaynak kapanacak"
          value={mergeTarget}
          options={others.map(b => ({
            id: b.id,
            name: [
              b.sourceTankLabel || b.pairCode || b.fishTypeName,
              displayDate(b.eggCollectedOn),
              batchCount(b),
              b.id.slice(-5),
            ].join(' · '),
          }))}
          onChange={setMergeTarget}
        />
      )}
      {action.startsWith('correct') && (
        <Text style={ui.muted}>
          Yalnız ölçüm geçmişi düzelir. Güncel adet değişmez.
        </Text>
      )}
      {check && (
        <>
          <View style={ui.row}>
            <Btn
              label="Çıktı"
              alt={outcome !== 'swimming'}
              onPress={() => setOutcome('swimming')}
            />
            {!batch.freeSwimmingOn && (
              <>
                <Btn
                  label="Çıkmadı"
                  alt={outcome !== 'failed'}
                  onPress={() => setOutcome('failed')}
                />
                <Btn
                  label="Bekle"
                  alt={outcome !== 'pending'}
                  onPress={() => setOutcome('pending')}
                />
              </>
            )}
          </View>
          <Text style={ui.muted}>
            {outcome === 'swimming'
              ? 'Serbest yüzüş gözlendi.'
              : outcome === 'failed'
                ? 'Yalnız bu parti kapanır.'
                : 'Sonuç bir sonraki kontrolde girilebilir.'}
          </Text>
        </>
      )}
      {needsTarget && action !== 'stock' && (
        <View style={ui.row}>
          {targets
            .filter(
              o =>
                o.name.includes('Yavru tankı') &&
                o.id !== batch.tankId + '|' + batch.sectionId,
            )
            .slice(0, 4)
            .map(o => (
              <Btn
                key={o.id}
                label={
                  o.name.split(' · ')[0] +
                  (o.name.includes('Boş') ? ' · Boş' : ' · Dolu')
                }
                alt={o.id !== target}
                onPress={() => setTarget(o.id)}
              />
            ))}
        </View>
      )}
      {needsTarget && (
        <VisualTarget
          options={targets}
          value={target}
          onChange={setTarget}
          source={
            batch.tankId
              ? batch.tankId + '|' + (batch.sectionId || 'main')
              : undefined
          }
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
          onChange={v => setKind(v as CountKind)}
        />
      )}
      {needsCount && (!check || kind !== 'unknown') && (
        <Field
          label={check ? 'Adet (isteğe bağlı)' : 'Adet'}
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
            options={grades.map(g => ({ id: g, name: gradeLabel(g) }))}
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
      <Btn
        label="Kaydet"
        onPress={() =>
          check && outcome === 'failed'
            ? confirmAction(
                'Çıkmadı olarak kaydet?',
                'Yalnız seçilen parti kapanacak.',
                [
                  { text: 'Vazgeç' },
                  { text: 'Partiyi kapat', onPress: submit },
                ],
              )
            : action === 'merge' || action === 'close'
              ? confirmAction(
                  action === 'merge'
                    ? 'Partiler birleştirilsin mi?'
                    : 'Parti kapatılsın mı?',
                  'Kaynak parti kapanacak.',
                  [{ text: 'Vazgeç' }, { text: 'Onayla', onPress: submit }],
                )
              : submit()
        }
        disabled={busy || !d.ready || (action === 'merge' && !mergeTarget)}
      />
    </Dialog>
  );
}
export function FinanceScreen({
  initialMode = 'collections',
  standalone = false,
}: { initialMode?: 'collections' | 'expenses'; standalone?: boolean } = {}) {
  const d = useDataV2();
  const [expense, setExpense] = useState(false);
  const [editExpense, setEditExpense] = useState<Expense>();
  const [query, setQuery] = useState('');
  const [period, setPeriod] = useState('');
  const [history, setHistory] = useState(false);
  const [expanded, setExpanded] = useState<string>();
  const [financeError, setFinanceError] = useState('');
  const [selected, setSelected] = useState<Sale>();
  const [mode, setMode] = useState<'collections' | 'expenses'>(initialMode);
  const received = (id?: string) =>
    d.payments.rows
      .filter(p => p.saleId === id)
      .reduce((n, p) => n + Number(p.collectedAmount || 0), 0);
  const unpaid = d.sales.rows.filter(
    s =>
      s.id &&
      s.total - received(s.id) > 0.005 &&
      inPeriod(s.date, period) &&
      s.customerName
        .toLocaleLowerCase('tr')
        .includes(query.toLocaleLowerCase('tr')),
  );
  const month = period;
  return (
    <Page>
      {!standalone && (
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
      )}
      {!!financeError && <Text style={ui.error}>{financeError}</Text>}
      <Field label="Listede ara" value={query} onChangeText={setQuery} />
      <Field
        label="Dönem (YYYY veya YYYY-AA)"
        value={period}
        onChangeText={setPeriod}
      />
      {mode === 'collections' && (
        <Btn
          label={history ? 'Bekleyen tahsilatlar' : 'Tahsilat geçmişi'}
          alt
          onPress={() => setHistory(v => !v)}
        />
      )}
      {mode === 'collections' &&
        !history &&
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
            {unpaid.map(s => (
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
                <Btn
                  label={expanded === s.id ? 'Detayı kapat' : 'Satış detayları'}
                  alt
                  onPress={() =>
                    setExpanded(expanded === s.id ? undefined : s.id)
                  }
                />
                {expanded === s.id &&
                  s.items?.map((i, k) => (
                    <Text key={k} style={ui.text}>
                      {i.fishName} · {i.quantity} adet + {i.gift || 0} hediye ·{' '}
                      {money(i.unitPrice)} · {money(i.total)}
                    </Text>
                  ))}
              </Card>
            ))}
          </>
        ))}
      {mode === 'collections' &&
        history &&
        d.payments.rows
          .filter(
            p =>
              inPeriod(p.date, period) &&
              p.customerName
                .toLocaleLowerCase('tr')
                .includes(query.toLocaleLowerCase('tr')),
          )
          .map(p => (
            <Card key={p.id}>
              <Text style={ui.label}>
                {p.customerName} · {money(p.collectedAmount)}
              </Text>
              <Text style={ui.muted}>{displayDate(p.date)}</Text>
              {p.id && (
                <Btn
                  label="Tahsilatı iptal et"
                  alt
                  onPress={() =>
                    confirmAction(
                      'Tahsilatı iptal et',
                      'Bağlı ödeme geri alınır.',
                      [
                        { text: 'Vazgeç' },
                        {
                          text: 'İptal et',
                          style: 'destructive',
                          onPress: () =>
                            collectionService
                              .deleteCollection(p.id!)
                              .catch(e => setFinanceError(errorMessage(e))),
                        },
                      ],
                    )
                  }
                />
              )}
            </Card>
          ))}
      {mode === 'expenses' && (
        <>
          <Btn
            label="+ Gider"
            disabled={!d.expenses.ready}
            onPress={() => setExpense(true)}
          />
          <Text style={ui.label}>
            {period || 'Tüm dönemler'} ·{' '}
            {money(
              d.expenses.rows
                .filter(
                  e =>
                    inPeriod(e.date, month) &&
                    (e.category + ' ' + (e.description || ''))
                      .toLocaleLowerCase('tr')
                      .includes(query.toLocaleLowerCase('tr')),
                )
                .reduce((n, e) => n + e.amount, 0),
            )}
          </Text>
          {d.expenses.rows
            .filter(
              e =>
                inPeriod(e.date, month) &&
                (e.category + ' ' + (e.description || ''))
                  .toLocaleLowerCase('tr')
                  .includes(query.toLocaleLowerCase('tr')),
            )
            .map(e => (
              <Card key={e.id}>
                <View style={ui.between}>
                  <Text style={ui.label}>{e.category}</Text>
                  <Text style={ui.label}>{money(e.amount)}</Text>
                </View>
                <Text style={ui.muted}>
                  {displayDate(e.date)} · {e.description}
                </Text>
                <View style={ui.row}>
                  <Btn label="Düzenle" alt onPress={() => setEditExpense(e)} />
                  {e.id && (
                    <Btn
                      label="Sil"
                      alt
                      onPress={() =>
                        confirmAction(
                          'Gideri sil',
                          'Bağlı kasa hareketi de silinir.',
                          [
                            { text: 'Vazgeç' },
                            {
                              text: 'Sil',
                              style: 'destructive',
                              onPress: () =>
                                expenseService
                                  .deleteExpense(e.id!)
                                  .catch(e => setFinanceError(errorMessage(e))),
                            },
                          ],
                        )
                      }
                    />
                  )}
                </View>
              </Card>
            ))}
        </>
      )}
      {expense && <ExpenseForm onClose={() => setExpense(false)} />}
      {editExpense && (
        <ExpenseForm
          expense={editExpense}
          onClose={() => setEditExpense(undefined)}
        />
      )}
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
export function PaymentForm({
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

export function SaleEdit({
  sale,
  onClose,
}: {
  sale: Sale;
  onClose: () => void;
}) {
  const d = useDataV2();
  const [customer, setCustomer] = useState(sale.customerId);
  const [date, setDate] = useState(calendarDay(sale.date));
  const [discount, setDiscount] = useState(String(sale.discount || 0));
  const [notes, setNotes] = useState(sale.notes || '');
  const [items, setItems] = useState(
    (sale.items || []).map(i => ({
      ...i,
      qtyText: String(i.quantity),
      giftText: String(i.gift || 0),
      priceText: String(i.unitPrice),
    })),
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  async function save(remove = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (!sale.id) throw Error('Satış bulunamadı.');
      if (remove) {
        await salesService.deleteSale(sale.id);
      } else {
        const c = d.customers.rows.find(c => c.id === customer);
        if (!c?.id || !validDay(date) || !items.length)
          throw Error('Tarih, müşteri ve kalem gerekli.');
        const lines = items.map(({ qtyText, giftText, priceText, ...i }) => {
          const quantity = parseNumber(qtyText, true),
            gift = parseNumber(giftText, true),
            unitPrice = parseNumber(priceText);
          return {
            ...i,
            quantity,
            gift,
            unitPrice,
            ...saleAmounts(quantity, gift, unitPrice, i.unitCost || 0),
          };
        });
        const subtotal =
            Math.round(lines.reduce((n, i) => n + i.total, 0) * 100) / 100,
          disc = parseNumber(discount);
        if (disc > subtotal) throw Error('İndirim toplamı aşamaz.');
        await salesService.updateSale(sale.id, {
          customerId: c.id,
          customerName: c.name,
          date: new Date(date),
          items: lines,
          subtotal,
          discount: disc,
          total: Math.round((subtotal - disc) * 100) / 100,
          notes,
        });
      }
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog title="Satış düzenle" onClose={onClose} busy={busy}>
      <Choice
        label="Müşteri"
        value={customer}
        options={d.customers.rows
          .filter(c => c.id)
          .map(c => ({ id: c.id!, name: c.name }))}
        onChange={setCustomer}
      />
      <Field label="Satış tarihi" value={date} onChangeText={setDate} />
      {d.ready && !items.some(i => i.legacyStock) && (
        <Choice
          label="Stoktan kalem ekle"
          value=""
          options={d.current.stocks
            .filter(
              s =>
                cartStockAvailable(s, d.current.tanks) &&
                s.purpose !== 'breeding' &&
                !items.some(i => i.stockId === s.id),
            )
            .map(s => ({
              id: s.id!,
              name: [
                locationName(
                  d.current.tanks.find(t => t.id === s.tankId),
                  s.sectionId,
                ),
                s.fishTypeName,
                gradeLabel(s.grade),
                portion(s),
              ].join(' · '),
            }))}
          onChange={id => {
            try {
              const s = d.current.stocks.find(x => x.id === id)!;
              const price = Number(s.estimatedPrice || 0);
              const {
                id: lineId,
                estimated,
                inventoryId,
                ...line
              } = makeCartLine(
                s,
                d.current.tanks.find(t => t.id === s.tankId)!,
                { quantity: 1, gift: 0, unitPrice: price },
                operationId(),
              );
              setItems(old => [
                ...old,
                {
                  ...line,
                  ...saleAmounts(1, 0, price, line.unitCost),
                  mortality: 0,
                  qtyText: '1',
                  giftText: '0',
                  priceText: String(price),
                },
              ]);
            } catch (e) {
              setError(errorMessage(e));
            }
          }}
        />
      )}
      {items.map((i, index) => (
        <Card key={index}>
          <Text style={ui.label}>
            {i.fishName} · {i.tankName || ''}
          </Text>
          {(
            [
              { key: 'qtyText', label: 'Adet' },
              { key: 'giftText', label: 'Hediye' },
              { key: 'priceText', label: 'Birim fiyat' },
            ] as const
          ).map(f => (
            <Field
              key={f.key}
              label={f.label}
              value={i[f.key]}
              onChangeText={v =>
                setItems(old =>
                  old.map((x, j) => (j === index ? { ...x, [f.key]: v } : x)),
                )
              }
              keyboardType={
                f.key === 'priceText' ? 'decimal-pad' : 'number-pad'
              }
            />
          ))}
          <Btn
            label="Kalemi kaldır"
            alt
            onPress={() => setItems(old => old.filter((_, j) => j !== index))}
          />
        </Card>
      ))}
      <Field
        label="İndirim"
        value={discount}
        onChangeText={setDiscount}
        keyboardType="decimal-pad"
      />
      <Field label="Not" value={notes} onChangeText={setNotes} />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn label="Güncelle" disabled={busy} onPress={() => save()} />
      <Btn
        label="Satışı iptal et"
        alt
        disabled={busy}
        onPress={() =>
          confirmAction(
            'Satışı iptal et',
            'Satışın stok hareketi geri alınır. Ödemeli belgeler iptal edilemez.',
            [
              { text: 'Vazgeç' },
              {
                text: 'İptal et',
                style: 'destructive',
                onPress: () => save(true),
              },
            ],
          )
        }
      />
    </Dialog>
  );
}
export function PairManage({
  pair,
  onClose,
  initial = 'history',
}: {
  pair: BreedingPair;
  onClose: () => void;
  initial?: 'edit' | 'history';
}) {
  const d = useDataV2();
  const [action, setAction] = useState<
    'edit' | 'trial' | 'confirm' | 'end' | 'history'
  >(pair.isActive ? initial : 'history');
  const [code, setCode] = useState(pair.pairCode);
  const [target, setTarget] = useState(
    pair.tankId ? pair.tankId + '|' + (pair.sectionId || 'main') : '',
  );
  const [date, setDate] = useState(calendarDay(new Date()));
  const [reason, setReason] = useState<PairEndReason>('retired');
  const [replacement, setReplacement] = useState('');
  const [newCode, setNewCode] = useState('');
  const [note, setNote] = useState(pair.notes || '');
  const [history, setHistory] = useState<PairLifecycleEvent[]>();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const op = useRef(operationId());
  const options = d.current.rows
    .filter(
      r =>
        r.isActive &&
        r.slot &&
        (r.usage === 'Boş' ||
          (r.tankId === pair.tankId && r.slot === (pair.sectionId || 'main'))),
    )
    .map(r => ({
      id: r.tankId + '|' + r.slot,
      name: r.code + ' · ' + r.roomName,
    }));
  const fish = d.fish.rows
    .filter(f => f.id)
    .map(f => ({ id: f.id!, name: f.name }));
  const replacing = reason === 'male_replaced' || reason === 'female_replaced';
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      if (action === 'edit') {
        if (!target) throw Error('Tank seçin.');
        await breedingService.savePair(pair.id, {
          ...destination(target),
          pairCode: code,
          maleFishId: pair.maleFishId,
          femaleFishId: pair.femaleFishId,
          isActive: pair.isActive,
          notes: note,
        });
      } else if (action === 'trial' || action === 'confirm')
        await breedingService.setPairTrial(
          pair.id,
          action === 'trial' ? 'start' : 'confirm',
          date,
          note,
        );
      else if (action === 'end') {
        if (replacing && (!replacement || !newCode.trim() || !target))
          throw Error('Yeni eş, kod ve tank gerekli.');
        await breedingService.endPair(pair.id, op.current, {
          date,
          reason,
          note,
          ...(replacing
            ? {
                replacement: {
                  ...destination(target),
                  pairCode: newCode,
                  maleFishId:
                    reason === 'male_replaced' ? replacement : pair.maleFishId,
                  femaleFishId:
                    reason === 'female_replaced'
                      ? replacement
                      : pair.femaleFishId,
                  isActive: true,
                  notes: note,
                },
              }
            : {}),
        });
      }
      onClose();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      title={pair.pairCode + ' · Çift işlemleri'}
      busy={busy}
      onClose={onClose}
    >
      <View style={ui.row}>
        <Btn
          label="Geçmiş"
          alt={action !== 'history'}
          onPress={() => setAction('history')}
        />
        {pair.isActive && (
          <>
            <Btn
              label="Düzenle"
              alt={action !== 'edit'}
              onPress={() => setAction('edit')}
            />
            {!pair.trialStartedOn && (
              <Btn
                label="Deneme başlat"
                alt
                onPress={() => setAction('trial')}
              />
            )}{' '}
            {!!pair.trialStartedOn && !pair.trialConfirmedOn && (
              <Btn
                label="Üretime al"
                alt
                onPress={() => setAction('confirm')}
              />
            )}
            <Btn
              label="Kapat / eş değiştir"
              alt
              onPress={() => setAction('end')}
            />
          </>
        )}
      </View>
      {action === 'history' ? (
        <>
          <Text style={ui.label}>
            {pair.maleFishName} / {pair.femaleFishName}
          </Text>
          <Text style={ui.muted}>
            {pair.isActive ? 'Aktif' : 'Kapalı · ' + (pair.endedOn || '')}
          </Text>
          <Btn
            label="Eşleşme geçmişini getir"
            alt
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              try {
                setHistory(await breedingService.getPairHistory(pair.id));
              } catch (e) {
                setError(errorMessage(e));
              } finally {
                setBusy(false);
              }
            }}
          />
          {history?.map(h => (
            <Card key={h.id}>
              <Text style={ui.label}>
                {h.date} · {h.type}
              </Text>
              <Text style={ui.text}>{h.note}</Text>
            </Card>
          ))}
          {d.batches.rows
            .filter(b => b.pairId === pair.id || b.sourcePairId === pair.id)
            .map(b => (
              <Card key={b.id}>
                <Text style={ui.label}>
                  {b.eggCollectedOn} · {b.fishTypeName}
                </Text>
                <Text style={ui.muted}>
                  {batchCount(b)} · {b.stage}
                </Text>
              </Card>
            ))}
        </>
      ) : (
        <>
          {action === 'edit' && (
            <>
              <Field label="Çift kodu" value={code} onChangeText={setCode} />
              <Choice
                label="Tank"
                value={target}
                options={options}
                onChange={setTarget}
              />
            </>
          )}
          {action !== 'edit' && (
            <Field label="İşlem tarihi" value={date} onChangeText={setDate} />
          )}{' '}
          {action === 'end' && (
            <>
              <Choice
                label="Neden"
                value={reason}
                options={[
                  { id: 'retired', name: 'Üretimden çıkarıldı' },
                  { id: 'death', name: 'Ölüm' },
                  { id: 'sold', name: 'Satış' },
                  { id: 'male_replaced', name: 'Erkek değişimi' },
                  { id: 'female_replaced', name: 'Dişi değişimi' },
                ]}
                onChange={v => setReason(v as PairEndReason)}
              />
              {replacing && (
                <>
                  <Field
                    label="Yeni çift kodu"
                    value={newCode}
                    onChangeText={setNewCode}
                  />
                  <Choice
                    label="Yeni eş"
                    value={replacement}
                    options={fish}
                    onChange={setReplacement}
                  />
                  <Choice
                    label="Tank"
                    value={target}
                    options={options}
                    onChange={setTarget}
                  />
                </>
              )}
            </>
          )}
          <Field label="Not" value={note} onChangeText={setNote} />
          <Btn
            label="Kaydet"
            disabled={busy || !d.ready}
            onPress={() =>
              action === 'end'
                ? confirmAction(
                    'Eşleşme kapanacak',
                    'Geçmiş korunur. Devam edilsin mi?',
                    [{ text: 'Vazgeç' }, { text: 'Devam', onPress: save }],
                  )
                : save()
            }
          />
        </>
      )}
      {!!error && <Text style={ui.error}>{error}</Text>}
    </Dialog>
  );
}
