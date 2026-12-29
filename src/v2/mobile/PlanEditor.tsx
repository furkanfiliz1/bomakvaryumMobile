import React, { useState, useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import Svg, { Polygon, Rect, G, Text as Label } from 'react-native-svg';
import { confirmAction } from './confirm';
import { getTestAuth } from '../../config/firebase';
import { useDataV2 } from './data';
import { Btn, Card, Choice, Dialog, Field, ui } from './ui';
import { errorMessage, parseNumber } from './model';
import {
  applyTankGrouping,
  getDraft,
  saveDraft,
  newId,
  publishPlan,
} from '../services/layoutService';
import { groupPreview } from '../utils/tankGrouping';
import {
  rectangle,
  extent,
  emptyPlan,
  validatePlan,
  checkRackCapacity,
  rackGrid,
  appendShelf,
  captureRack,
  pasteRack,
  autoPlaceTank,
  nextCode,
  areas,
  removeGeometry,
} from '../utils/layout';
import type { Draft, Plan, Zone, Placement } from '../types/layout';
type Close = { onClose: () => void };
const author = () => {
  const uid = getTestAuth().currentUser?.uid;
  if (!uid) throw Error('Oturum gerekli.');
  return uid;
};
export function Groups({ onClose }: Close) {
  const d = useDataV2(),
    live = d.view.published;
  const [ids, setIds] = useState<string[]>([]),
    [name, setName] = useState(''),
    [prefix, setPrefix] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [preview, setPreview] = useState<ReturnType<typeof groupPreview>>();
  if (!live)
    return (
      <Dialog title="Set grupları" onClose={onClose}>
        <Text style={ui.muted}>Önce planı yayınlayın.</Text>
      </Dialog>
    );
  const selection = { name, prefix, rackIds: ids };
  async function apply() {
    if (!live || !preview || busy) return;
    setBusy(true);
    try {
      await applyTankGrouping(
        live.revision,
        live.tankGrouping?.version || 0,
        selection,
        preview,
        author(),
      );
      onClose();
    } catch (e) {
      setPreview(undefined);
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title="Set grupları" onClose={onClose} busy={busy}>
      {preview ? (
        <>
          <Text style={ui.label}>
            Değişecek etiketler ·{' '}
            {preview.rows.filter((r) => r.name !== r.old).length}
          </Text>
          {preview.rows
            .filter((r) => r.name !== r.old)
            .map((r) => (
              <Text key={r.tankId + '|' + r.sectionId} style={ui.text}>
                {r.old} → {r.name}
              </Text>
            ))}
          <Btn
            label="Seçime dön"
            alt
            disabled={busy}
            onPress={() => setPreview(undefined)}
          />
          <Btn
            label="Etiketleri uygula"
            disabled={busy}
            onPress={() =>
              confirmAction(
                'Numaralandırma',
                'Önizlemedeki tüm bölüm adları güncellenecek.',
                [{ text: 'Vazgeç' }, { text: 'Uygula', onPress: apply }],
              )
            }
          />
        </>
      ) : (
        <>
          <Field label="Grup adı" value={name} onChangeText={setName} />
          <Field
            label="Önek"
            placeholder="YT"
            value={prefix}
            onChangeText={setPrefix}
          />
          <Choice
            label="Set ekle"
            value=""
            options={live.plan.racks
              .filter((r) => !ids.includes(r.id))
              .map((r) => ({
                id: r.id,
                name: [
                  live.plan.rooms.find((x) => x.id === r.roomId)?.name,
                  r.name,
                ].join(' · '),
              }))}
            onChange={(id) => setIds([...ids, id])}
          />
          <View style={ui.row}>
            {ids.map((id) => (
              <Btn
                key={id}
                alt
                label={live.plan.racks.find((r) => r.id === id)?.name + ' ×'}
                onPress={() => setIds(ids.filter((x) => x !== id))}
              />
            ))}
          </View>
          <Btn
            label="Önizle"
            disabled={!ids.length || !d.ready}
            onPress={() => {
              try {
                setError('');
                setPreview(groupPreview(live!, d.view.tanks, selection));
              } catch (e) {
                setError(errorMessage(e));
              }
            }}
          />
        </>
      )}
      {!!error && <Text style={ui.error}>{error}</Text>}
    </Dialog>
  );
}
const actions = [
  ['floor', 'Kat ekle'],
  ['room', 'Alan ekle'],
  ['rack', 'Set ekle'],
  ['move', 'Seti düzenle'],
  ['copy', 'Seti kopyala'],
  ['shelf', 'Raf ekle'],
  ['tank', 'Tank ekle'],
  ['door', 'Kapı ekle'],
  ['remove-rack', 'Seti plandan kaldır'],
  ['remove-tank', 'Tankı plandan kaldır'],
  ['remove-room', 'Alanı plandan kaldır'],
  ['remove-floor', 'Katı plandan kaldır'],
];
export function PlanEditor({ onClose }: Close) {
  const d = useDataV2(),
    live = d.view.published;
  const [draft, setDraft] = useState<Draft>(),
    [undo, setUndo] = useState<Plan[]>([]),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [saved, setSaved] = useState(false),
    [floor, setFloor] = useState(''),
    [room, setRoom] = useState(''),
    [rack, setRack] = useState(''),
    [tank, setTank] = useState(''),
    [action, setAction] = useState(''),
    [name, setName] = useState(''),
    [prefix, setPrefix] = useState(''),
    [kind, setKind] = useState<Zone>('room'),
    [values, setValues] = useState<Record<string, string>>({});
  const lock = useRef(false),
    op = useRef(newId());
  useEffect(() => {
    let active = true;
    getDraft(author())
      .then((old) => {
        if (!active) return;
        if (old && old.base !== (live?.revision || 0)) {
          setError(
            'Taslak eski bir sürüme ait. Yayındaki plan açıldı. Kaydedersen eski taslak değişir.',
          );
        }
        setDraft(
          old && old.base === (live?.revision || 0)
            ? old
            : {
                base: live?.revision || 0,
                version: old?.version || 0,
                plan: live?.plan || emptyPlan(),
              },
        );
      })
      .catch((e) => {
        if (active) setError(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, []);
  if (!draft)
    return (
      <Dialog title="Plan taslağı" onClose={onClose}>
        <Text style={ui.muted}>{error || 'Yükleniyor…'}</Text>
      </Dialog>
    );
  const plan = draft.plan,
    f = plan.floors.find((x) => x.id === floor) || plan.floors[0],
    rooms = plan.rooms.filter((x) => x.floorId === f?.id),
    r = rooms.find((x) => x.id === room) || rooms[0],
    racks = plan.racks.filter((x) => x.roomId === r?.id),
    a = racks.find((x) => x.id === rack) || racks[0],
    tankOptions = plan.tanks.filter((t) => t.rackId === a?.id),
    selectedTank = tankOptions.find((t) => t.id === tank) || tankOptions[0],
    bounds = extent(r?.outline || []);
  const defaults: Record<string, string> = {
    x: '0',
    z: '0',
    angle: '0',
    w: '500',
    d: '400',
    h: '260',
    tw: '40',
    td: '40',
    th: '35',
    each: '3',
    levels: '3',
    step: '55',
    level: '1',
    edge: '1',
    start: '10',
    width: '80',
    parts: '1',
  };
  function select(v: string) {
    setAction(v);
    setError('');
    setName(v === 'move' ? a?.name || '' : '');
    setPrefix('');
    setValues(
      v === 'move' && a
        ? { x: String(a.x), z: String(a.z), angle: String(a.angle) }
        : v === 'rack'
          ? { w: '130', d: '45', x: '100', z: '60' }
          : {},
    );
  }
  function field(k: string, label: string) {
    return (
      <View key={k} style={{ minWidth: '44%', flexGrow: 1 }}>
        <Field
          label={label}
          value={values[k] ?? defaults[k]}
          onChangeText={(v) => setValues((old) => ({ ...old, [k]: v }))}
        />
      </View>
    );
  }
  function change() {
    if (!draft) return;
    try {
      let p: Plan = JSON.parse(JSON.stringify(plan));
      const id = newId();
      const n = (k: string, integer = false) =>
        parseNumber(values[k] ?? defaults[k], integer);
      const signed = (k: string) => {
        const v = values[k] ?? defaults[k];
        return v.startsWith('-') ? -parseNumber(v.slice(1)) : parseNumber(v);
      };
      const position = () => ({
        x: signed('x'),
        z: signed('z'),
        angle: signed('angle'),
      });
      if (action === 'floor')
        p.floors.push({
          id,
          name: name.trim(),
          outline: rectangle(n('w'), n('d')),
        });
      else if (action === 'room')
        p.rooms.push({
          id,
          name: name.trim(),
          outline: rectangle(n('w'), n('d')),
          floorId: f.id,
          kind,
          h: n('h'),
          doors: [],
          ...position(),
        });
      else if (action === 'door')
        p.rooms
          .find((x) => x.id === r.id)!
          .doors.push({
            id,
            edge: n('edge', true) - 1,
            start: n('start'),
            width: n('width'),
          });
      else if (action === 'rack') {
        const levels = n('levels', true);
        if (levels < 1 || levels > 12) throw Error('1–12 raf seçin.');
        const item = {
          id,
          name: name.trim(),
          prefix: prefix.trim().toLocaleUpperCase('tr'),
          roomId: r.id,
          ...position(),
          w: n('w'),
          d: n('d'),
          sump: false,
          material: 'metal' as const,
          shelfHeights: Array.from(
            { length: levels },
            (_, i) => 10 + i * n('step'),
          ),
        };
        p.racks.push(item);
        rackGrid(p, item, n('each', true), n('tw'), n('td'), n('th'), newId);
      } else if (action === 'move')
        Object.assign(p.racks.find((x) => x.id === a.id)!, position(), {
          name: name.trim(),
        });
      else if (action === 'copy') pasteRack(p, captureRack(p, a), r, newId, a);
      else if (action === 'shelf') appendShelf(p, a.id, newId);
      else if (action === 'tank') {
        const t: Placement = {
          id,
          code: nextCode(p, a.prefix),
          level: n('level', true) - 1,
          rackId: a.id,
          x: 0,
          z: 0,
          angle: 0,
          w: n('tw'),
          d: n('td'),
          h: n('th'),
          initialCompartments: n('parts', true),
        };
        autoPlaceTank(p, a, t);
        p.tanks.push(t);
      } else if (action === 'remove-rack') p = removeGeometry(p, 'rack', a.id);
      else if (action === 'remove-room') p = removeGeometry(p, 'room', r.id);
      else if (action === 'remove-floor') p = removeGeometry(p, 'floor', f.id);
      else if (action === 'remove-tank' && selectedTank)
        p = removeGeometry(p, 'tank', selectedTank.id);
      else throw Error('İşlem seçin.');
      validatePlan(p);
      p.racks.forEach((x) => checkRackCapacity(p, x));
      setUndo([...undo.slice(-9), plan]);
      setDraft({ ...draft, plan: p });
      setSaved(false);
      op.current = newId();
      if (action === 'floor') setFloor(id);
      if (action === 'room') setRoom(id);
      if (action === 'rack') setRack(id);
      select('');
    } catch (e) {
      setError(errorMessage(e));
    }
  }
  async function commit(publish: boolean) {
    if (!draft || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      if (publish) {
        await publishPlan(
          draft.plan,
          draft.base,
          author(),
          op.current,
          draft.version,
        );
        onClose();
      } else {
        const version = await saveDraft(author(), draft);
        setDraft({ ...draft, version });
        setSaved(true);
        setUndo([]);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <Dialog
      title="Plan taslağı"
      busy={busy}
      onClose={() =>
        undo.length
          ? confirmAction(
              'Kaydedilmemiş değişiklikler',
              'Taslağı kaydetmeden çıkılsın mı?',
              [{ text: 'Vazgeç' }, { text: 'Çık', onPress: onClose }],
            )
          : onClose()
      }
    >
      <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: 10 }}>
        <Text style={ui.muted}>
          {plan.floors.length} kat · {plan.rooms.length} alan ·{' '}
          {plan.racks.length} set · {plan.tanks.length} tank
        </Text>
        {!!f && (
          <Choice
            label="Kat"
            value={f.id}
            options={plan.floors}
            onChange={(v) => {
              setFloor(v);
              select('');
            }}
          />
        )}
        {!!r && (
          <>
            <Choice
              label="Alan"
              value={r.id}
              options={rooms}
              onChange={(v) => {
                setRoom(v);
                select('');
              }}
            />
            <Svg
              width="100%"
              height={175}
              viewBox={[
                bounds.x - 15,
                bounds.z - 15,
                bounds.w + 30,
                bounds.d + 30,
              ].join(' ')}
            >
              <Polygon
                fill="#edf7fb"
                stroke="#4989a6"
                points={r.outline.map((x) => x.x + ',' + x.z).join(' ')}
              />
              {racks.map((x) => (
                <G
                  key={x.id}
                  transform={
                    'translate(' + x.x + ' ' + x.z + ') rotate(' + x.angle + ')'
                  }
                  onPress={() => {
                    setRack(x.id);
                    select('');
                  }}
                >
                  <Rect
                    x={-x.w / 2}
                    y={-x.d / 2}
                    width={x.w}
                    height={x.d}
                    fill={a?.id === x.id ? '#ffd497' : '#a5d2e5'}
                  />
                  <Label textAnchor="middle" fontSize={12} fill="#143146">
                    {x.name}
                  </Label>
                </G>
              ))}
            </Svg>
          </>
        )}
        {!!a && (
          <Choice
            label="Set"
            value={a.id}
            options={racks}
            onChange={(v) => {
              setRack(v);
              select('');
            }}
          />
        )}
        <Choice
          label="İşlem"
          value={action}
          options={actions
            .filter(
              ([k]) =>
                k === 'floor' ||
                (['room', 'remove-floor'].includes(k)
                  ? f
                  : ['rack', 'door', 'remove-room'].includes(k)
                    ? r
                    : k === 'remove-tank'
                      ? tankOptions.length
                      : a),
            )
            .map(([id, name]) => ({ id, name }))}
          onChange={select}
        />
        {!!action && (
          <Card>
            {['floor', 'room', 'rack', 'move'].includes(action) && (
              <Field label="Ad" value={name} onChangeText={setName} />
            )}
            {action === 'room' && (
              <Choice
                label="Alan türü"
                value={kind}
                options={Object.entries(areas).map(([id, name]) => ({
                  id,
                  name,
                }))}
                onChange={(v) => setKind(v as Zone)}
              />
            )}
            {action === 'rack' && (
              <Field
                label="Tank öneki"
                value={prefix}
                onChangeText={setPrefix}
              />
            )}
            <View style={ui.row}>
              {['room', 'rack', 'move'].includes(action) && (
                <>
                  {field('x', 'X (cm)')}
                  {field('z', 'Z (cm)')}
                  {field('angle', 'Açı (°)')}
                </>
              )}
              {['floor', 'room', 'rack'].includes(action) && (
                <>
                  {field('w', 'En (cm)')}
                  {field('d', 'Derinlik (cm)')}
                </>
              )}
              {action === 'room' && field('h', 'Yükseklik (cm)')}
              {action === 'rack' && (
                <>
                  {field('levels', 'Raf sayısı')}
                  {field('step', 'Raf aralığı (cm)')}
                  {field('each', 'Tank / raf')}
                </>
              )}
              {['rack', 'tank'].includes(action) && (
                <>
                  {field('tw', 'Tank eni (cm)')}
                  {field('td', 'Tank derinliği')}
                  {field('th', 'Tank yüksekliği')}
                </>
              )}
              {action === 'tank' && (
                <>
                  {field('level', 'Raf numarası')}
                  {field('parts', 'Bölme sayısı')}
                </>
              )}
              {action === 'door' && (
                <>
                  {field('edge', 'Duvar sırası')}
                  {field('start', 'Başlangıç (cm)')}
                  {field('width', 'Kapı eni (cm)')}
                </>
              )}
            </View>
            {action === 'remove-tank' && (
              <Choice
                label="Akvaryum"
                options={tankOptions.map((t) => ({ id: t.id, name: t.code }))}
                value={selectedTank?.id || ''}
                onChange={setTank}
              />
            )}
            {action.startsWith('remove-') && (
              <Text style={ui.muted}>
                Yalnızca çizimden kaldırılır. Kayıtlı akvaryum, balık ve
                satışlar silinmez; taslak uygulanana kadar geri alabilirsin.
              </Text>
            )}
            <Btn
              label="Taslağa işle"
              onPress={() =>
                action.startsWith('remove-')
                  ? confirmAction(
                      'Plandan kaldır',
                      'Bu konum taslaktan kaldırılacak.',
                      [
                        { text: 'Vazgeç', style: 'cancel' },
                        { text: 'Kaldır', onPress: change },
                      ],
                    )
                  : change()
              }
            />
          </Card>
        )}
        {!!error && <Text style={ui.error}>{error}</Text>}
        {saved && <Text style={ui.muted}>Taslak kaydedildi.</Text>}
        <View style={ui.row}>
          {!!undo.length && (
            <Btn
              alt
              label="Geri al"
              onPress={() => {
                setDraft({ ...draft, plan: undo[undo.length - 1] });
                setUndo(undo.slice(0, -1));
                select('');
              }}
            />
          )}
          <Btn
            alt
            label="Taslağı kaydet"
            disabled={busy || !!action}
            onPress={() => commit(false)}
          />
          <Btn
            label="Planı uygula"
            disabled={busy || !!action || !plan.tanks.length}
            onPress={() =>
              confirmAction(
                'Yerleşimi uygula',
                plan.tanks.length + ' fiziksel tank içeren plan yayınlanacak.',
                [
                  { text: 'Vazgeç' },
                  { text: 'Uygula', onPress: () => commit(true) },
                ],
              )
            }
          />
        </View>
        {!!action && (
          <Btn alt label="İşlemden vazgeç" onPress={() => select('')} />
        )}
      </View>
    </Dialog>
  );
}
