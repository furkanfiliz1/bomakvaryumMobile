import { useRef, useState } from 'react';
import { Text } from 'react-native';
import { useDataV2, operationId } from './data';
import { Btn, Choice, Dialog, Field, ui } from './ui';
import { VisualTarget } from './VisualTarget';
import { destination, resolveSection } from '../utils/partitions';
import { calendarDay } from '../utils/reportPeriod';
import { separateColonyPair } from '../services/stockMovementService';
import { errorMessage } from './model';
import type { TankStock } from '../types/tank';

export function ColonyPairForm({
  stock,
  onClose,
}: {
  stock: TankStock;
  onClose: () => void;
}) {
  const d = useDataV2();
  const tank = d.current.tanks.find(t => t.id === stock.tankId);
  const source =
    stock.tankId + '|' + (resolveSection(tank, stock.sectionId)?.id || 'main');
  const pairedSections = new Set(
    d.pairs.rows
      .filter(pair => pair.isActive && pair.tankId)
      .map(pair => {
        const tank = d.current.tanks.find(item => item.id === pair.tankId);
        return (
          pair.tankId +
          '|' +
          (resolveSection(tank, pair.sectionId)?.id || 'main')
        );
      }),
  );
  const options = d.current.rows
    .filter(
      r =>
        r.isActive &&
        r.slot &&
        r.tankId + '|' + r.slot !== source &&
        !pairedSections.has(r.tankId + '|' + r.slot),
    )
    .map(r => ({
      id: r.tankId + '|' + r.slot,
      name: r.code + ' · ' + r.roomName,
    }));
  const [target, setTarget] = useState(''),
    [code, setCode] = useState(''),
    [trial, setTrial] = useState('normal'),
    [date, setDate] = useState(calendarDay(new Date())),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const op = useRef(operationId()),
    lock = useRef(false);
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await separateColonyPair(
        stock,
        destination(target),
        code.trim() ||
          (options.find(o => o.id === target)?.name.split(' · ')[0] || 'Çift') +
            '-' +
            op.current.slice(-5),
        trial === 'trial' ? date : null,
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
    <Dialog title="Koloniden çift ayır" onClose={onClose} busy={busy}>
      <Text style={ui.label}>
        {stock.fishTypeName} · {stock.estimated ? '≈ ' : ''}
        {stock.quantity} → {stock.estimated ? '≈ ' : ''}
        {stock.quantity - 2} adet. Aynı türden bir erkek ve bir dişi ayrılır.
      </Text>
      <VisualTarget
        options={options}
        value={target}
        onChange={setTarget}
        source={source}
        stepByStep
      />
      <Choice
        label="Hedef akvaryum"
        value={target}
        options={options}
        onChange={setTarget}
      />
      <Field
        label="Çift kodu (isteğe bağlı)"
        value={code}
        onChangeText={setCode}
      />
      <Choice
        label="Çift durumu"
        value={trial}
        options={[
          { id: 'normal', name: 'Üretim çifti' },
          { id: 'trial', name: 'Deneme çifti · 40 gün' },
        ]}
        onChange={setTrial}
      />
      {trial === 'trial' && (
        <Field label="Deneme başlangıcı" value={date} onChangeText={setDate} />
      )}
      {!!error && <Text style={ui.error}>{error}</Text>}
      <Btn
        label="Çifti ayır"
        disabled={busy || !target || !d.ready}
        onPress={save}
      />
    </Dialog>
  );
}
