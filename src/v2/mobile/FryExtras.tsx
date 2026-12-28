import React, { useState, useRef, useEffect } from 'react';
import { Text, View } from 'react-native';
import { useDataV2, operationId } from './data';
import { Btn, Card, Choice, Dialog, Field, ui } from './ui';
import { errorMessage, parseNumber } from './model';
import { breedingService } from '../services/breedingService';
import type { FryBatch, FryMovement, CountKind } from '../types/breeding';
import { countLabels } from '../utils/breeding';
import { destination, fryTankOptions } from '../utils/partitions';
import { displayDate } from '../utils/reportPeriod';
type Close = { onClose: () => void };
const blank = () => ({
  id: operationId(),
  fishTypeId: '',
  countKind: 'unknown' as CountKind,
  qty: '',
});
export function Intake({ onClose }: Close) {
  const d = useDataV2(),
    [groups, setGroups] = useState(() => [blank()]),
    [target, setTarget] = useState(''),
    [date, setDate] = useState(''),
    [notes, setNotes] = useState(''),
    [kind, setKind] = useState<'incubation' | 'existing'>('incubation'),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    lock = useRef(false);
  function patch(i: number, fields: Partial<ReturnType<typeof blank>>) {
    setGroups((old) => old.map((g, j) => (j === i ? { ...g, ...fields } : g)));
  }
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      await breedingService.startUnassignedBatches({
        kind,
        ...(date ? { eggCollectedOn: date } : {}),
        ...(target ? destination(target) : { tankId: null }),
        notes,
        groups: groups.map(({ qty, ...g }) => ({
          ...g,
          quantity: g.countKind === 'unknown' ? null : parseNumber(qty, true),
        })),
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
    <Dialog title="Çiftsiz yavru girişi" onClose={onClose} busy={busy}>
      <Choice
        label="Giriş"
        value={kind}
        options={[
          { id: 'incubation', name: 'Kuluçka' },
          { id: 'existing', name: 'Mevcut yavrular' },
        ]}
        onChange={(v) => setKind(v as typeof kind)}
      />
      <Choice
        label="Tank"
        value={target}
        options={[
          { id: '', name: 'Henüz atanmadı' },
          ...fryTankOptions(
            d.current.tanks,
            d.current.stocks,
            d.pairs.rows,
            d.batches.rows,
          ),
        ]}
        onChange={setTarget}
      />
      <Field
        label="Yumurta tarihi (isteğe bağlı)"
        placeholder="YYYY-AA-GG"
        value={date}
        onChangeText={setDate}
      />
      {groups.map((g, i) => (
        <Card key={g.id}>
          <Choice
            label="Tür"
            options={d.fish.rows
              .filter((f) => f.id)
              .map((f) => ({ id: f.id!, name: f.name }))}
            value={g.fishTypeId}
            onChange={(v) => patch(i, { fishTypeId: v })}
          />
          <Choice
            label="Sayım"
            options={Object.entries(countLabels).map(([id, name]) => ({
              id,
              name,
            }))}
            value={g.countKind}
            onChange={(v) => patch(i, { countKind: v as CountKind })}
          />
          {g.countKind !== 'unknown' && (
            <Field
              label="Adet"
              keyboardType="number-pad"
              value={g.qty}
              onChangeText={(v) => patch(i, { qty: v })}
            />
          )}
          {groups.length > 1 && (
            <Btn
              alt
              label="Grubu çıkar"
              onPress={() =>
                setGroups((old) => old.filter((x) => x.id !== g.id))
              }
            />
          )}
        </Card>
      ))}
      {groups.length < 20 && (
        <Btn
          alt
          label="+ Grup ekle"
          onPress={() => setGroups([...groups, blank()])}
        />
      )}
      <Field label="Not" value={notes} onChangeText={setNotes} />
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Kaydet"
        disabled={busy || !d.ready || !d.fish.ready}
        onPress={save}
      />
    </Dialog>
  );
}
const names: Record<string, string> = {
  check: 'İlk kontrol',
  count: 'Sayım',
  loss: 'Ölüm',
  transfer: 'Taşıma',
  split: 'Bölme',
  merge: 'Birleştirme',
  swim: 'Serbest yüzüş',
  ready: 'Hazır',
  close: 'Kapanış',
  stock: 'Stoka aktarım',
  growout: 'Büyütme',
  correctCheck: 'İlk kontrol düzeltmesi',
  correctGrowout: 'Büyütme düzeltmesi',
  start: 'Giriş',
  intake: 'Yavru girişi',
};
export function FryHistory({ batch, onClose }: Close & { batch: FryBatch }) {
  const [rows, setRows] = useState<FryMovement[]>(),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    breedingService
      .getMovements(batch.id)
      .then((r) => {
        if (active) setRows(r.sort((a, b) => b.date.localeCompare(a.date)));
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, [batch.id]);
  return (
    <Dialog title={batch.fishTypeName + ' · Geçmiş'} onClose={onClose}>
      {!!error ? (
        <Text style={ui.error}>{error}</Text>
      ) : !rows ? (
        <Text style={ui.muted}>Yükleniyor…</Text>
      ) : !rows.length ? (
        <Text style={ui.muted}>Hareket yok.</Text>
      ) : (
        rows.map((r) => (
          <Card key={r.id}>
            <View style={ui.between}>
              <Text style={ui.label}>{names[r.type] || r.type}</Text>
              <Text style={ui.muted}>{displayDate(r.date)}</Text>
            </View>
            {r.quantity != null && (
              <Text style={ui.text}>
                {r.countKind === 'estimated' ? '≈ ' : ''}
                {r.quantity} adet
              </Text>
            )}
            {!!r.note && <Text style={ui.muted}>{r.note}</Text>}
          </Card>
        ))
      )}
    </Dialog>
  );
}
