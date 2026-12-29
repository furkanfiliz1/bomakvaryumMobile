import { ColonyPairForm } from '../../../src/v2/mobile/ColonyPairForm';
import { useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { operationId, useDataV2 } from '../../../src/v2/mobile/data';
import { StockForm } from '../../../src/v2/mobile/InventoryScreens';
import { removeStockQuantity } from '../../../src/v2/services/stockMovementService';
import { deleteRecords } from '../../../src/v2/services/deleteService';
import { parseNumber, errorMessage } from '../../../src/v2/mobile/model';
import type { TankStock } from '../../../src/v2/types/tank';
import { RemoveAction } from '../components/RemoveAction';
import { Dialog, Field } from '../components/BusinessFormUI';
import { resolveSection } from '../../../src/v2/utils/partitions';
import { Button, Card, Loading, Notice, Page } from '../components/ui';

export function StockOperations({
  stockId,
  tankId,
  sectionId,
  initialAction,
  fromPlacement,
}: {
  stockId?: string;
  tankId?: string;
  sectionId?: string;
  initialAction?: 'count' | 'move' | 'pair';
  fromPlacement?: boolean;
}) {
  const d = useDataV2();
  const router = useRouter();
  const [action, setAction] = useState<
    'count' | 'move' | 'purpose' | undefined
  >(initialAction === 'pair' ? undefined : initialAction);
  const [correct, setCorrect] = useState(false);
  const [pair, setPair] = useState(initialAction === 'pair');
  const stock = d.current.stocks.find(item => item.id === stockId);
  const tank = d.current.tanks.find(
    item => item.id === (stock?.tankId || tankId),
  );
  const section =
    tank && resolveSection(tank, stock?.sectionId || sectionId || 'main');
  const row = d.current.rows.find(
    item =>
      item.tankId === tank?.id && item.slot === section?.id && item.isActive,
  );
  const close = () =>
    router.navigate(
      fromPlacement
        ? {
            pathname: '/placement',
            params: {
              tank: stock?.tankId || tankId,
              section: stock?.sectionId || sectionId,
            },
          }
        : stockId
          ? '/stock'
          : '/tanks',
    );
  if (!d.ready)
    return d.error ? (
      <Page>
        <Notice warning>{d.error}</Notice>
      </Page>
    ) : (
      <Loading />
    );
  if (!row || (stockId && !stock))
    return (
      <Page>
        <Notice warning>
          Stok veya tank bölümü güncel envanterde bulunamadı.
        </Notice>
        <Button outline onPress={close}>
          Listeye dön
        </Button>
      </Page>
    );
  if (pair && stock) return <ColonyPairForm stock={stock} onClose={close} />;
  if (!stockId || action)
    return (
      <StockForm
        action={action || 'entry'}
        row={row}
        stock={stock}
        onClose={close}
        addToCart={() => {
          throw Error('Satış sepetini açın.');
        }}
      />
    );
  return (
    <Page>
      <Card>
        <Button onPress={() => setAction('count')}>Sayım / ölüm</Button>
        {stock && !stock.unknown && stock.quantity > 0 && (
          <Button outline onPress={() => setAction('move')}>
            Taşı / boy değiştir
          </Button>
        )}
        {stock?.colony && !stock.unknown && stock.quantity >= 2 && (
          <Button outline onPress={() => setPair(true)}>
            Çift ayır
          </Button>
        )}
        <Button outline onPress={() => setAction('purpose')}>
          Kullanım amacı
        </Button>
      </Card>
      {stock && (stock.unknown || stock.quantity > 0) && (
        <Button outline onPress={() => setCorrect(true)}>
          Yanlış stok girişini düzelt
        </Button>
      )}
      {stock?.id && !stock.unknown && stock.quantity === 0 && (
        <RemoveAction
          label="Boş stok kaydını sil"
          message="Boş stok kaydı silinecek. Hareket geçmişine bağlı kayıtlar korunur."
          remove={async () => {
            const failed = await deleteRecords('stock', [stock.id!]);
            if (failed.has(stock.id!)) throw Error(failed.get(stock.id!));
          }}
          onRemoved={close}
        />
      )}
      {correct && stock && (
        <Correction
          stock={stock}
          onClose={() => setCorrect(false)}
          onSaved={close}
        />
      )}
      <Button outline onPress={close}>
        Stok listesine dön
      </Button>
    </Page>
  );
}

function Correction({
  stock,
  onClose,
  onSaved,
}: {
  stock: TankStock;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [quantity, setQuantity] = useState(String(stock.quantity));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const id = useRef('');
  async function save() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const amount = stock.unknown ? 0 : parseNumber(quantity, true);
      if (!stock.unknown && amount <= 0)
        throw Error('Kaldırılacak adet pozitif olmalı.');
      id.current ||= operationId();
      await removeStockQuantity(stock, amount, id.current, note);
      onSaved();
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog title="Yanlış stok girişini düzelt" onClose={onClose} busy={busy}>
      <Notice warning>
        Bu işlem stok hareketine düzeltme olarak kaydedilir.
      </Notice>
      {!stock.unknown && (
        <Field
          label="Kaldırılacak adet"
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          editable={!busy}
        />
      )}
      <Field
        label="Açıklama"
        value={note}
        onChangeText={setNote}
        editable={!busy}
      />
      {!!error && <Notice warning>{error}</Notice>}
      <Button onPress={save} disabled={busy}>
        Stok düzeltmesini kaydet
      </Button>
    </Dialog>
  );
}
