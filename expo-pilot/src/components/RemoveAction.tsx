import { useRef, useState } from 'react';
import { Panel } from './choice';
import { Button, Notice } from './ui';

export function RemoveAction({
  label = 'Sil',
  message,
  remove,
  onRemoved,
  onCancel,
}: {
  onCancel?: () => void;
  label?: string;
  message: string;
  remove: () => Promise<void>;
  onRemoved: () => void;
}) {
  const [confirm, setConfirm] = useState(!!onCancel);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lock = useRef(false);
  async function apply() {
    if (!confirm) {
      setConfirm(true);
      return;
    }
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await remove();
      onRemoved();
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : 'Kayıt silinemedi.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      {confirm && <Notice warning>{message}</Notice>}
      {!!error && <Notice warning>{error}</Notice>}
      <Button outline onPress={apply} disabled={busy}>
        {confirm ? 'Silmeyi onayla' : label}
      </Button>
      {confirm && (
        <Button
          outline
          disabled={busy}
          onPress={() => {
            setConfirm(false);
            setError('');
            onCancel?.();
          }}
        >
          Vazgeç
        </Button>
      )}
    </>
  );
}

type Removal = {
  title: string;
  message: string;
  remove: () => Promise<void>;
};

export function useRowRemoval() {
  const [selected, setSelected] = useState<Removal>();
  const close = () => setSelected(undefined);
  const dialog = selected && (
    <Panel title={selected.title} onClose={close}>
      <RemoveAction
        message={selected.message}
        remove={selected.remove}
        onRemoved={close}
        onCancel={close}
      />
    </Panel>
  );
  return { open: setSelected, dialog };
}
