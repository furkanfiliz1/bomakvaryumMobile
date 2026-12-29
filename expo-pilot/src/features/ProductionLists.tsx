import { returnColonyPair } from '../../../src/v2/services/stockMovementService';
import { useEffect, useRef, useState } from 'react';
import { Text } from 'react-native';
import { useRouter } from 'expo-router';
import { useDataV2, operationId } from '../../../src/v2/mobile/data';
import {
  PairForm,
  PairManage,
  SpawnForm,
  FryForm,
} from '../../../src/v2/mobile/BusinessScreens';
import { Intake, FryHistory } from '../../../src/v2/mobile/FryExtras';
import { errorMessage } from '../../../src/v2/mobile/model';
import { productionTaskService } from '../../../src/v2/services/productionTaskService';
import {
  batchCount,
  productionTasks,
  visibleProductionTasks,
} from '../../../src/v2/utils/breeding';
import { locationName } from '../../../src/v2/utils/partitions';
import { calendarDay, displayDate } from '../../../src/v2/utils/reportPeriod';
import type { BreedingPair, FryBatch } from '../../../src/v2/types/breeding';
import { Dialog, Field } from '../components/BusinessFormUI';
import { RecordList, SummaryLine } from '../components/RecordList';
import { RemoveAction } from '../components/RemoveAction';
import { deleteRecords } from '../../../src/v2/services/deleteService';
import { Button, Notice, number, styles } from '../components/ui';

const tankAddress = (
  tanks: ReturnType<typeof useDataV2>['current']['tanks'],
  id?: string | null,
  section?: string,
) => {
  const tank = tanks.find((item) => item.id === id);
  return tank ? locationName(tank, section) : 'Tank atanmamış';
};

export function PairsList({
  spawnId,
  onShortcutClose,
}: { spawnId?: string; onShortcutClose?: () => void } = {}) {
  const d = useDataV2();
  const [form, setForm] = useState(false);
  const [returnPair, setReturnPair] = useState<BreedingPair>();
  const [returnError, setReturnError] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);
  const returnLock = useRef(false),
    returnOp = useRef('');
  const [selected, setSelected] = useState<BreedingPair>();
  const [editing, setEditing] = useState<BreedingPair>();
  const [spawn, setSpawn] = useState<BreedingPair>();
  const [shortcut, setShortcut] = useState(spawnId);
  const target = d.pairs.rows.find(
    (item) => item.id === shortcut && item.isActive,
  );
  useEffect(() => {
    if (!d.ready || !shortcut) return;
    setShortcut(undefined);
    if (target) setSpawn(target);
  }, [d.ready, shortcut, target]);
  const rows = d.pairs.rows
    .map((p) => ({
      id: p.id,
      title: tankAddress(d.current.tanks, p.tankId, p.sectionId),
      subtitle:
        p.maleFishName === p.femaleFishName
          ? p.maleFishName
          : p.maleFishName + ' / ' + p.femaleFishName,
      value: p.isActive ? 'Aktif' : 'Kapalı',
      tone: p.isActive ? ('positive' as const) : ('neutral' as const),
      status: p.isActive ? 'active' : 'closed',
      search: p.pairCode,
      tags: {
        location:
          p.tankId && d.current.tanks.some((tank) => tank.id === p.tankId)
            ? 'assigned'
            : 'unknown',
      },
    }))
    .sort((a, b) => a.title.localeCompare(b.title, 'tr', { numeric: true }));
  return (
    <>
      <RecordList
        title="Damızlık çiftler"
        searchLabel="Tank, çift veya tür ara"
        rows={rows}
        loading={!d.ready}
        error={d.error}
        primary={{
          label: 'Çift durumu',
          initial: 'active',
          options: [
            { id: 'active', name: 'Aktif' },
            { id: 'closed', name: 'Kapalı' },
          ],
        }}
        filters={[
          {
            key: 'location',
            label: 'Tank ataması',
            options: [
              { id: 'assigned', name: 'Tankı atanmış' },
              { id: 'unknown', name: 'Tankı atanmamış' },
            ],
          },
        ]}
        onAdd={d.ready && d.fish.ready ? () => setForm(true) : undefined}
        addLabel="Çift ekle"
        rowActions={(id) => {
          const pair = d.pairs.rows.find((item) => item.id === id);
          if (!pair) return [];
          const manage = {
            label: pair.isActive ? 'Düzenle' : 'Geçmiş',
            icon: pair.isActive ? ('edit-2' as const) : ('clock' as const),
            onPress: () => setEditing(pair),
          };
          return pair.isActive && d.ready
            ? [
                {
                  label: 'Yavru al',
                  icon: 'plus-circle',
                  onPress: () => setSpawn(pair),
                },
                manage,
              ]
            : [manage];
        }}
        open={(id) => setSelected(d.pairs.rows.find((item) => item.id === id))}
        summary={(items) => (
          <SummaryLine
            label="Aktif çift"
            value={number(items.filter((i) => i.status === 'active').length)}
          />
        )}
      />
      {selected && (
        <Dialog
          title={selected.pairCode || 'Damızlık çift'}
          onClose={() => setSelected(undefined)}
        >
          <Text style={styles.label}>
            {selected.maleFishName} / {selected.femaleFishName}
          </Text>
          <Text style={styles.muted}>
            {tankAddress(d.current.tanks, selected.tankId, selected.sectionId)}
          </Text>
          <SummaryLine
            label="Son yumurta"
            value={displayDate(
              d.batches.rows
                .filter((batch) => batch.pairId === selected.id)
                .map((batch) => batch.eggCollectedOn)
                .filter(Boolean)
                .sort()
                .at(-1),
            )}
          />
          {selected.isActive && d.ready && (
            <Button
              onPress={() => {
                setSpawn(selected);
                setSelected(undefined);
              }}
            >
              Yavru al
            </Button>
          )}
          <Button
            outline
            onPress={() => {
              setEditing(selected);
              setSelected(undefined);
            }}
          >
            Çift işlemleri
          </Button>
          {selected.isActive && selected.sourceColonyStockId && (
            <Button
              outline
              onPress={() => {
                setReturnPair(selected);
                setSelected(undefined);
                setReturnError('');
                returnOp.current = operationId();
              }}
            >
              Koloniye geri aktar
            </Button>
          )}
          <RemoveAction
            label="Çifti sil"
            message="Çift silinecek. Yumurta veya eşleşme geçmişi olan kayıtlar korunur."
            remove={async () => {
              const failed = await deleteRecords('pair', [selected.id]);
              if (failed.has(selected.id)) throw Error(failed.get(selected.id));
            }}
            onRemoved={() => setSelected(undefined)}
          />
        </Dialog>
      )}
      {returnPair && (
        <Dialog
          title="Koloniye geri aktar"
          onClose={() => setReturnPair(undefined)}
          busy={returnBusy}
        >
          <Notice warning>
            İki eş kaynak koloniye geri aktarılacak, eşleşme kapanacak. Yavru ve
            yumurta geçmişi korunur.
          </Notice>
          {!!returnError && <Notice warning>{returnError}</Notice>}
          <Button
            disabled={returnBusy}
            onPress={async () => {
              if (returnLock.current) return;
              returnLock.current = true;
              setReturnBusy(true);
              setReturnError('');
              try {
                await returnColonyPair(
                  returnPair.id,
                  returnOp.current,
                  calendarDay(new Date()),
                );
                setReturnPair(undefined);
              } catch (e) {
                setReturnError(errorMessage(e));
              } finally {
                returnLock.current = false;
                setReturnBusy(false);
              }
            }}
          >
            Geri aktar
          </Button>
        </Dialog>
      )}
      {form && <PairForm onClose={() => setForm(false)} />}
      {editing && (
        <PairManage
          pair={editing}
          initial="edit"
          onClose={() => setEditing(undefined)}
        />
      )}
      {spawn && (
        <SpawnForm
          pair={spawn}
          onClose={() => {
            setSpawn(undefined);
            onShortcutClose?.();
          }}
        />
      )}
    </>
  );
}

const stages = [
  { id: 'eggs', name: 'Yumurta' },
  { id: 'growing', name: 'Büyütme' },
  { id: 'ready', name: 'Hazır' },
  { id: 'closed', name: 'Kapalı' },
];

export function FryList({
  batchId,
  initial,
  onShortcutClose,
}: {
  batchId?: string;
  initial?: 'transfer' | 'check';
  onShortcutClose?: () => void;
} = {}) {
  const d = useDataV2();
  const [intake, setIntake] = useState(false);
  const [selected, setSelected] = useState<FryBatch>();
  const [editing, setEditing] = useState<FryBatch>();
  const [history, setHistory] = useState<FryBatch>();
  const [shortcut, setShortcut] = useState(batchId);
  const shortcutBatch = d.batches.rows.find(
    (b) => b.id === shortcut && b.stage !== 'closed',
  );
  useEffect(() => {
    if (d.ready && shortcut) {
      setShortcut(undefined);
      if (shortcutBatch) setEditing(shortcutBatch);
    }
  }, [d.ready, shortcut, shortcutBatch]);
  const rows = [...d.batches.rows]
    .sort((a, b) =>
      (b.eggCollectedOn || '').localeCompare(a.eggCollectedOn || ''),
    )
    .map((batch) => ({
      id: batch.id,
      title: batch.fishTypeName || 'Yavru partisi',
      subtitle:
        (batch.sourceTankLabel || batch.pairCode || 'Çiftsiz') +
        ' → ' +
        tankAddress(d.current.tanks, batch.tankId, batch.sectionId),
      search: [
        batch.pairCode,
        batch.sourceTankLabel,
        displayDate(batch.eggCollectedOn),
      ]
        .filter(Boolean)
        .join(' '),
      status: batch.stage,
      value: batch.stage === 'eggs' ? 'Yumurta' : batchCount(batch),
      detail: batch.stage === 'closed' ? 'Kapalı' : undefined,
      tone:
        batch.stage !== 'closed' &&
        (batch.stage === 'eggs' || batch.countKind !== 'exact')
          ? ('warning' as const)
          : ('neutral' as const),
      tags: { source: batch.pairId ? 'pair' : 'intake' },
    }));
  return (
    <>
      <RecordList
        title="Yavru takibi"
        searchLabel="Tank veya tür ara"
        rows={rows}
        loading={!d.ready}
        error={d.error}
        primary={{ label: 'Parti aşaması', options: stages }}
        filters={[
          {
            key: 'source',
            label: 'Kaynak',
            options: [
              { id: 'pair', name: 'Çiftten' },
              { id: 'intake', name: 'Çiftsiz' },
            ],
          },
        ]}
        onAdd={d.ready && d.fish.ready ? () => setIntake(true) : undefined}
        addLabel="Çiftsiz yavru ekle"
        rowActions={(id) => {
          const batch = d.batches.rows.find((item) => item.id === id);
          if (!batch) return [];
          const past = {
            label: 'Geçmiş',
            icon: 'clock' as const,
            onPress: () => setHistory(batch),
          };
          const actionable =
            d.ready &&
            (batch.stage !== 'closed' ||
              batch.growoutCheckpoint ||
              (batch.firstCheck?.outcome === 'swimming' &&
                !batch.parentBatchId));
          return actionable
            ? [
                {
                  label: 'Parti işlemi',
                  icon: 'edit-2',
                  onPress: () => setEditing(batch),
                },
                past,
              ]
            : [past];
        }}
        open={(id) =>
          setSelected(d.batches.rows.find((item) => item.id === id))
        }
        summary={(items) => (
          <>
            {stages.map((stage) => (
              <SummaryLine
                key={stage.id}
                label={stage.name}
                value={number(
                  items.filter((i) => i.status === stage.id).length,
                )}
              />
            ))}
          </>
        )}
      />
      {intake && <Intake onClose={() => setIntake(false)} />}
      {selected && (
        <Dialog
          title={selected.fishTypeName || 'Yavru partisi'}
          onClose={() => setSelected(undefined)}
        >
          <Text style={styles.label}>
            {tankAddress(d.current.tanks, selected.tankId, selected.sectionId)}
          </Text>
          <Text style={styles.muted}>
            {displayDate(selected.eggCollectedOn)} ·{' '}
            {stages.find((item) => item.id === selected.stage)?.name}
          </Text>
          <Button
            outline
            onPress={() => {
              setHistory(selected);
              setSelected(undefined);
            }}
          >
            Geçmiş
          </Button>
          {d.ready &&
            (selected.stage !== 'closed' ||
              selected.growoutCheckpoint ||
              (selected.firstCheck?.outcome === 'swimming' &&
                !selected.parentBatchId)) && (
              <Button
                onPress={() => {
                  setEditing(selected);
                  setSelected(undefined);
                }}
              >
                Parti işlemleri
              </Button>
            )}
          <RemoveAction
            label="Partiyi sil"
            message="Parti silinecek. İşlem görmüş veya başka partiye bağlı kayıtlar korunur."
            remove={async () => {
              const failed = await deleteRecords('batch', [selected.id]);
              if (failed.has(selected.id)) throw Error(failed.get(selected.id));
            }}
            onRemoved={() => setSelected(undefined)}
          />
        </Dialog>
      )}
      {editing && (
        <FryForm
          batch={editing}
          initial={editing.id === batchId ? initial : undefined}
          onClose={() => {
            setEditing(undefined);
            if (editing.id === batchId) onShortcutClose?.();
          }}
        />
      )}
      {history && (
        <FryHistory batch={history} onClose={() => setHistory(undefined)} />
      )}
    </>
  );
}

export function TasksList() {
  const d = useDataV2();
  const router = useRouter();
  const today = calendarDay(new Date());
  const tasks = visibleProductionTasks(
    productionTasks(d.batches.rows, d.pairs.rows, today),
    d.taskStates.rows,
    today,
  );
  const [id, setId] = useState('');
  const [check, setCheck] = useState<FryBatch>();
  const [note, setNote] = useState('');
  const [until, setUntil] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const op = useRef('');
  const current = tasks.find((task) => task.id === id);
  const ready = d.ready && d.taskStates.ready;
  async function apply(status: 'done' | 'snoozed') {
    if (!current || lock.current) return;
    setBusy(true);
    lock.current = true;
    try {
      await productionTaskService.update(
        current,
        status,
        status === 'snoozed' ? until : null,
        note,
        op.current,
      );
      setId('');
    } catch (issue) {
      setError(errorMessage(issue));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <RecordList
        title="İş takibi"
        searchLabel="Görev veya tank ara"
        rows={
          ready
            ? tasks.map((task) => {
                const batch = d.batches.rows.find(
                  (row) => row.id === task.batchId,
                );
                return {
                  id: task.id,
                  title: task.label,
                  subtitle: batch
                    ? tankAddress(
                        d.current.tanks,
                        batch.tankId,
                        batch.sectionId,
                      )
                    : task.pairCode,
                  value: task.overdue
                    ? 'Gecikmiş'
                    : task.age == null
                      ? ''
                      : task.age + ' gün',
                  status: task.kind,
                  tone: task.overdue ? 'warning' : 'neutral',
                };
              })
            : []
        }
        primary={{
          label: 'İş türü',
          options: [
            { id: 'check', name: 'Yavru kontrolü' },
            { id: 'review', name: 'Çift kontrolü' },
          ],
        }}
        loading={!ready}
        error={d.error || d.taskStates.error}
        rowActions={(id) => {
          const task = tasks.find((item) => item.id === id);
          if (!task) return [];
          return [
            {
              label: 'Kontrol',
              icon: 'check-circle',
              onPress: () => {
                const batch = d.batches.rows.find(
                  (row) => row.id === task.batchId,
                );
                if (batch) setCheck(batch);
                else
                  router.navigate({
                    pathname: '/records',
                    params: { screen: task.kind === 'check' ? 'fry' : 'pairs' },
                  });
              },
            },
          ];
        }}
        open={(id) => {
          setId(id);
          setNote('');
          setUntil('');
          setError('');
          op.current = operationId();
        }}
      />
      {current && (
        <Dialog title={current.label} onClose={() => setId('')} busy={busy}>
          <Button
            onPress={() => {
              const batch = d.batches.rows.find(
                (row) => row.id === current.batchId,
              );
              setId('');
              if (batch) setCheck(batch);
              else
                router.navigate({
                  pathname: '/records',
                  params: {
                    screen: current.kind === 'check' ? 'fry' : 'pairs',
                  },
                });
            }}
          >
            {current.kind === 'check' ? 'Çıktı / çıkmadı' : 'Çiftlere git'}
          </Button>
          {current.trialDay !== 40 && (
            <>
              <Field label="Not" value={note} onChangeText={setNote} />
              <Field
                label="Erteleme tarihi (YYYY-AA-GG)"
                value={until}
                onChangeText={setUntil}
              />
              {!!error && <Notice warning>{error}</Notice>}
              <Button disabled={busy} outline onPress={() => apply('snoozed')}>
                Ertele
              </Button>
              {current.kind === 'review' && (
                <Button disabled={busy} onPress={() => apply('done')}>
                  Kontrol tamamlandı
                </Button>
              )}
            </>
          )}
        </Dialog>
      )}
      {check && (
        <FryForm
          initial="check"
          batch={check}
          onClose={() => setCheck(undefined)}
        />
      )}
    </>
  );
}
