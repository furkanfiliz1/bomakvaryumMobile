import { partitions, resolveSection } from '../utils/partitions';
import { Groups, PlanEditor } from './PlanEditor';
import { canWalk, walkStart, faceRack } from './sceneGeometry';
import { groupedRackLabels } from '../utils/tankGrouping';
import { countAlerts } from '../utils/dashboardAlerts';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type GestureResponderEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, {
  G,
  Polygon,
  Rect,
  Circle,
  Text as SvgText,
} from 'react-native-svg';
import { useDataV2 } from './data';
import { Btn, Card, Choice, Page, ui } from './ui';
import { TankDetail, type AddToCart } from './InventoryScreens';
import type { TankListRow } from '../utils/tankList';
import { selectableRooms } from './model';
import { extent } from '../utils/layout';
import { gradeLabel, portion } from '../utils/partitions';

import {
  initialCamera,
  rotate,
  tankCorners,
  projectFace,
  cuboidFaces,
  type Camera,
} from './sceneGeometry';
const points = (p: { x: number; y: number }[]) =>
  p.map((v) => v.x + ',' + v.y).join(' ');
export function LayoutScreen({ addToCart }: { addToCart: AddToCart }) {
  const d = useDataV2();
  const plan = d.view.published?.plan;
  const [editor, setEditor] = useState<'edit' | 'group'>();
  const [tour, setTour] = useState(false);
  const [floor, setFloor] = useState('');
  const [room, setRoom] = useState('');
  const [mode, setMode] = useState<'2d' | '3d'>('2d');
  const [full, setFull] = useState(false);
  const [rackId, setRackId] = useState('');
  const [planViewport, setPlanViewport] = useState({ zoom: 1, x: 0, z: 0 });
  const [selected, setSelected] = useState<TankListRow>();
  const [physical, setPhysical] = useState('');
  const size = useWindowDimensions();
  const roomsInPlan = selectableRooms(plan);
  const activeFloor =
    plan?.floors.find((f) => f.id === floor) ||
    plan?.floors.find((f) => roomsInPlan.some((r) => r.floorId === f.id)) ||
    plan?.floors[0];
  const rooms = roomsInPlan.filter((r) => r.floorId === activeFloor?.id);
  const activeRoom = rooms.find((r) => r.id === room) || rooms[0];
  const racks = plan?.racks.filter((r) => r.roomId === activeRoom?.id) || [];
  const rackNames = useMemo(
    () =>
      plan
        ? groupedRackLabels(
            plan,
            d.current.tanks,
            d.view.published?.tankGrouping,
          )
        : {},
    [plan, d.current.tanks, d.view.published?.tankGrouping],
  );
  const alertIds = useMemo(
    () => new Set(countAlerts(d.current.stocks).rows.map((s) => s.tankId)),
    [d.current.stocks],
  );
  const tourRacks = racks.filter((r) =>
    plan?.tanks.some((t) => t.rackId === r.id && alertIds.has(t.id)),
  );
  const roomBounds = extent(activeRoom?.outline || []);
  const start = useMemo(
    () =>
      activeRoom
        ? walkStart(
            {
              x: roomBounds.x + roomBounds.w / 2,
              z: roomBounds.z + roomBounds.d / 2,
            },
            activeRoom.outline,
            racks,
          )
        : undefined,
    [activeRoom, plan],
  );
  const [camera, setCamera] = useState<Camera>(
    initialCamera(
      roomBounds.x + roomBounds.w / 2,
      roomBounds.z + roomBounds.d / 2,
    ),
  );
  const centerX = roomBounds.x + roomBounds.w / 2,
    centerZ = roomBounds.z + roomBounds.d / 2;
  useEffect(() => {
    setCamera(initialCamera(centerX, centerZ));
    setRackId('');
    setPlanViewport({ zoom: 1, x: 0, z: 0 });
  }, [activeRoom?.id, centerX, centerZ]);
  const width = Math.max(
    280,
    Math.min(size.width - 32, full ? size.width : 900),
  );
  const height = full ? Math.max(220, size.height - 190) : 330;
  const scale = Math.min(
    width / Math.max(1, roomBounds.w + 100),
    height / Math.max(1, roomBounds.d + 180),
  );
  const baseUnits = Math.max(
    (roomBounds.w + 40) / width,
    (roomBounds.d + 40) / height,
  );
  const baseWidth = width * baseUnits;
  const baseHeight = height * baseUnits;
  const currentViewport = useRef(planViewport);
  currentViewport.current = planViewport;
  const [planIsDragging, setPlanIsDragging] = useState(false);
  const planGesture = useMemo(() => {
    type TouchPoint = { x: number; y: number; distance: number };
    let origin: { view: typeof planViewport; point: TouchPoint } | undefined;
    function touchPoint(event: GestureResponderEvent): TouchPoint | undefined {
      const [a, b] = event.nativeEvent.touches;
      if (!a) return;
      return b
        ? { x: (a.pageX + b.pageX) / 2, y: (a.pageY + b.pageY) / 2, distance: Math.max(1, Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY)) }
        : { x: a.pageX, y: a.pageY, distance: 0 };
    }
    function begin(event: GestureResponderEvent) {
      const point = touchPoint(event);
      if (point) origin = { view: currentViewport.current, point };
    }
    function end() {
      origin = undefined;
      setPlanIsDragging(false);
    }
    return PanResponder.create({
      onStartShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length > 1,
      onMoveShouldSetPanResponderCapture: (e, g) =>
        e.nativeEvent.touches.length > 1 ||
        (currentViewport.current.zoom > 1 && Math.hypot(g.dx, g.dy) > 5),
      onPanResponderGrant: (e) => {
        begin(e);
        setPlanIsDragging(true);
      },
      onPanResponderStart: begin,
      onPanResponderEnd: begin,
      onPanResponderMove: (e) => {
        const point = touchPoint(e);
        if (!point || !origin) return;
        const { view, point: start } = origin;
        if (!!point.distance !== !!start.distance) {
          begin(e);
          return;
        }
        const zoom = start.distance
          ? Math.max(1, Math.min(5, view.zoom * point.distance / start.distance))
          : view.zoom;
        const maxX = baseWidth * (1 - 1 / zoom) / 2;
        const maxZ = baseHeight * (1 - 1 / zoom) / 2;
        setPlanViewport({
          zoom,
          x: Math.max(-maxX, Math.min(maxX, view.x - (point.x - start.x) * baseUnits / zoom)),
          z: Math.max(-maxZ, Math.min(maxZ, view.z - (point.y - start.y) * baseUnits / zoom)),
        });
      },
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: end,
      onPanResponderTerminate: end,
    });
  }, [baseWidth, baseHeight, baseUnits]);
  const planWidth = baseWidth / planViewport.zoom;
  const planHeight = baseHeight / planViewport.zoom;
  const planViewBox = [
    centerX + planViewport.x - planWidth / 2,
    centerZ + planViewport.z - planHeight / 2,
    planWidth,
    planHeight,
  ].join(' ');
  const eggs = useMemo(() => {
    const locations = new Map<
      string,
      Map<string, { count: number; aquarium: number; positions: number[] }>
    >();
    for (const t of d.current.tanks) {
      const pending = d.batches.rows.filter(
        (b) =>
          b.tankId === t.id &&
          b.stage !== 'closed' &&
          !b.firstCheck &&
          !b.freeSwimmingOn &&
          (b.stage === 'eggs' ||
            (b.trackingVersion === 1 &&
              !b.parentBatchId &&
              !b.sourceBatchIds?.length &&
              !b.growoutCheckpoint &&
              !b.productionReleased)),
      );
      if (!pending.length) continue;
      const counts = new Map<string, number>();
      const inAquarium = new Map<string, number>();
      for (const batch of pending) {
        const slot = resolveSection(t, batch.sectionId)?.id;
        if (!slot) continue;
        const map = batch.eggSite === 'aquarium' ? inAquarium : counts;
        map.set(slot, (map.get(slot) || 0) + 1);
      }
      const offsets = new Map<string, { count: number; aquarium: number; positions: number[] }>();
      let start = 0;
      for (const part of partitions(t)) {
        const count = counts.get(part.id) || 0;
        const visible = Math.min(count, 7);
        const aquarium = inAquarium.get(part.id) || 0;
        if (visible || aquarium) {
          const positions = Array.from(
            { length: visible },
            (_, i) => (start + (part.share * (i + 0.5)) / visible) / 10000,
          );
          offsets.set(part.id, { count, aquarium, positions });
        }
        start += part.share;
      }
      if (offsets.size) locations.set(t.id!, offsets);
    }
    return locations;
  }, [d.batches.rows, d.current.tanks]);
  const tankRows = d.current.rows;
  const labelFor = (id: string, fallback: string) => {
    const labels = tankRows.filter((r) => r.tankId === id).map((r) => r.code);
    return labels.length > 1
      ? labels[0] + '–' + labels[labels.length - 1]
      : labels[0] || fallback;
  };
  const roomTanks =
    plan?.tanks.filter((t) => racks.some((r) => r.id === t.rackId)) || [];
  const eggLabel = (slots: { count: number; aquarium: number }[]) => {
    const count = slots.reduce((total, slot) => total + slot.count, 0);
    const aquarium = slots.reduce((total, slot) => total + slot.aquarium, 0);
    return [count && count + ' fayans', aquarium && 'Akvaryumda yumurta'].filter(Boolean).join(' · ');
  };
  function focusRack(id: string) {
    const item = racks.find((r) => r.id === id);
    if (item && activeRoom) {
      setRackId(id);
      setCamera(faceRack(item, activeRoom.outline, racks));
    }
  }
  const joystick = useRef({ x: 0, y: 0 });
  const dragging = useRef({ x: 0, y: 0 });
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  useEffect(() => {
    if (mode !== '3d') return;
    const move = setInterval(() => {
      const j = joystick.current;
      if (!j.x && !j.y) return;
      setCamera((c) => {
        const v = rotate(j.x * 5, (c.mode === 'walk' ? -j.y : j.y) * 5, -c.yaw);
        if (c.mode === 'walk' && activeRoom) {
          const x = canWalk({ x: c.x + v.x, z: c.z }, activeRoom.outline, racks)
            ? c.x + v.x
            : c.x;
          const z = canWalk({ x, z: c.z + v.z }, activeRoom.outline, racks)
            ? c.z + v.z
            : c.z;
          return { ...c, x, z };
        }
        return {
          ...c,
          x: Math.max(
            roomBounds.x - 200,
            Math.min(roomBounds.x + roomBounds.w + 200, c.x + v.x),
          ),
          z: Math.max(
            roomBounds.z - 200,
            Math.min(roomBounds.z + roomBounds.d + 200, c.z + v.z),
          ),
        };
      });
    }, 45);
    return () => {
      clearInterval(move);
      joystick.current = { x: 0, y: 0 };
    };
  }, [
    mode,
    activeRoom,
    plan,
    full,
    roomBounds.x,
    roomBounds.z,
    roomBounds.w,
    roomBounds.d,
  ]);
  const joystickResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          joystick.current = { x: 0, y: 0 };
        },
        onPanResponderMove: (_, g) => {
          const x = Math.max(-1, Math.min(1, g.dx / 32)),
            y = Math.max(-1, Math.min(1, g.dy / 32));
          joystick.current = { x, y };
          setKnob({ x: x * 25, y: y * 25 });
        },
        onPanResponderRelease: () => {
          joystick.current = { x: 0, y: 0 };
          setKnob({ x: 0, y: 0 });
        },
        onPanResponderTerminate: () => {
          joystick.current = { x: 0, y: 0 };
          setKnob({ x: 0, y: 0 });
        },
      }),
    [],
  );
  const lookResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          Math.abs(g.dx) + Math.abs(g.dy) > 8,
        onPanResponderGrant: () => {
          dragging.current = { x: 0, y: 0 };
        },
        onPanResponderMove: (_, g) => {
          const dx = g.dx - dragging.current.x;
          const dy = g.dy - dragging.current.y;
          dragging.current = { x: g.dx, y: g.dy };
          setCamera((c) => ({
            ...c,
            yaw: c.yaw + dx * 0.45,
            ...(c.mode === 'walk'
              ? { eye: Math.max(25, Math.min(230, c.eye + dy * 0.8)) }
              : { zoom: Math.max(0.5, Math.min(3, c.zoom - dy * 0.004)) }),
          }));
        },
      }),
    [],
  );
  const projectedFaces =
    mode === '3d'
      ? roomTanks
          .flatMap((t) => {
            const rack = racks.find((r) => r.id === t.rackId)!;
            const vertices = tankCorners(t, rack);
            return cuboidFaces.map((face, index) => ({
              t,
              index,
              ...projectFace(
                face.map((k) => vertices[k]),
                camera,
                scale,
                width,
                height,
              ),
            }));
          })
          .filter((f) => f.points.length >= 3)
          .sort((a, b) => a.depth - b.depth)
      : [];
  const floorFace = projectFace(
    (activeRoom?.outline || []).map((p) => ({ ...p, y: 0 })),
    camera,
    scale,
    width,
    height,
  );
  const open = (id: string) => {
    setFull(false);
    const rows = tankRows.filter((r) => r.tankId === id);
    if (rows.length === 1) setSelected(rows[0]);
    else setPhysical(id);
  };
  const content = (
    <View style={styles.content}>
      <View style={ui.row}>
        <Btn label="2D" alt={mode !== '2d'} onPress={() => setMode('2d')} />
        <Btn label="3D" alt={mode !== '3d'} onPress={() => setMode('3d')} />
        <Btn
          label={full ? 'Normal ekran' : 'Tam ekran'}
          alt
          onPress={() => setFull((v) => !v)}
        />
      </View>
      <View style={styles.filters}>
        <Choice
          label="Kat"
          value={activeFloor?.id || ''}
          options={plan?.floors.map((f) => ({ id: f.id, name: f.name })) || []}
          onChange={(id) => {
            setFloor(id);
            setRoom('');
          }}
        />
        {!!activeRoom && (
          <Choice
            label="Oda"
            value={activeRoom.id}
            options={rooms.map((r) => ({ id: r.id, name: r.name }))}
            onChange={setRoom}
          />
        )}
      </View>
      {!activeRoom ? (
        <Text style={ui.muted}>
          {activeFloor ? 'Bu katta oda yok.' : 'Yayınlanmış yerleşim yok.'}
        </Text>
      ) : mode === '2d' ? (
        <View>
          <View
            collapsable={false}
            {...planGesture.panHandlers}
            onTouchStart={(event) => {
              if (currentViewport.current.zoom > 1 || event.nativeEvent.touches.length > 1)
                setPlanIsDragging(true);
            }}
            onTouchEnd={(event) => {
              if (!event.nativeEvent.touches.length) setPlanIsDragging(false);
            }}
            onTouchCancel={() => setPlanIsDragging(false)}
          >
              <Svg width={width} height={height} viewBox={planViewBox}>
                <Polygon
                  points={activeRoom.outline
                    .map((p) => p.x + ',' + p.z)
                    .join(' ')}
                  fill="#e2edf1"
                  stroke="#53778a"
                  strokeWidth={2}
                />
                {racks.map((r) => {
                  const sections = tankRows.filter((x) =>
                    plan?.tanks.some(
                      (t) => t.id === x.tankId && t.rackId === r.id,
                    ),
                  );
                  const names = sections.map((s) => s.code);
                  const label =
                    rackNames[r.id] ||
                    (names.length
                      ? names[0] +
                        (names.length > 1 ? '–' + names[names.length - 1] : '')
                      : r.name);
                  return (
                    <G
                      key={r.id}
                      transform={`translate(${r.x} ${r.z}) rotate(${r.angle})`}
                      onPress={() => setRackId(r.id)}
                    >
                      <Rect
                        x={-r.w / 2}
                        y={-r.d / 2}
                        width={r.w}
                        height={r.d}
                        fill={
                          rackId === r.id
                            ? '#f2ba76'
                            : tourRacks.includes(r)
                              ? '#fce5bf'
                              : '#a9cbd8'
                        }
                        stroke="#23657e"
                        strokeWidth={2}
                      />
                      <SvgText
                        x={0}
                        y={0}
                        fontSize={Math.min(14, r.d * 0.27)}
                        textAnchor="middle"
                        fill="#163c54"
                      >
                        {label}
                      </SvgText>
                      <SvgText
                        x={0}
                        y={r.d * 0.28}
                        fontSize={Math.min(10, r.d * 0.2)}
                        textAnchor="middle"
                        fill="#163c54"
                      >
                        {sections.filter((s) => s.usage !== 'Boş').length}/
                        {sections.length}
                      </SvgText>
                    </G>
                  );
                })}
              </Svg>
          </View>
          <View style={ui.row}>
            <Btn alt label="Yakınlaştır +" onPress={() => setPlanViewport((v) => ({ ...v, zoom: Math.min(5, v.zoom * 1.3) }))} />
          {planViewport.zoom > 1 && (
            <Btn
              alt
              label="Görünümü sıfırla"
              onPress={() => setPlanViewport({ zoom: 1, x: 0, z: 0 })}
            />
          )}
          </View>
        </View>
      ) : (
        <View style={styles.scene} {...lookResponder.panHandlers}>
          <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
            {floorFace.points.length >= 3 && (
              <Polygon
                points={points(floorFace.points)}
                fill="#294754"
                stroke="#527e91"
              />
            )}
            {projectedFaces.map(({ t, index, points: p }) => {
              const label = labelFor(t.id, t.code);
              const stock = d.current.stocks.filter(
                (s) => s.tankId === t.id && (s.quantity > 0 || s.unknown),
              );
              const cx = p.reduce((n, v) => n + v.x, 0) / p.length,
                cy = p.reduce((n, v) => n + v.y, 0) / p.length;
              const large =
                Math.max(...p.map((v) => v.x)) -
                  Math.min(...p.map((v) => v.x)) >
                85;
              return (
                <G key={t.id + '-' + index} onPress={() => open(t.id)}>
                  <Polygon
                    points={points(p)}
                    fill={
                      index === 4
                        ? '#78c4d4'
                        : stock.length
                          ? '#317995'
                          : '#446475'
                    }
                    fillOpacity={index === 4 ? 0.65 : 0.8}
                    stroke={alertIds.has(t.id) ? '#ffb85b' : '#98d4e0'}
                    strokeWidth={0.7}
                  />
                  {(index === 2 || index === 0) &&
                    p.length === 4 &&
                    Array.from(eggs.get(t.id) || []).flatMap(
                      ([slot, { positions }]) =>
                        positions.map((offset, i) => {
                          const u = index === 2 ? 1 - offset : offset;
                          const pos = (axis: 'x' | 'y') =>
                            ((1 - u) * (p[0][axis] + p[3][axis]) +
                              u * (p[1][axis] + p[2][axis])) /
                            2;
                          const scaleTile = Math.max(
                            0.18,
                            Math.min(
                              1.5,
                              Math.abs(p[3].y - p[0].y) / 34,
                              Math.abs(p[1].x - p[0].x) / 18,
                            ),
                          );
                          return (
                            <G
                              key={slot + '-' + i}
                              transform={
                                'translate(' +
                                pos('x') +
                                ' ' +
                                pos('y') +
                                ') scale(' +
                                scaleTile +
                                ') rotate(23)'
                              }
                            >
                              <Rect
                                x={-3}
                                y={-10}
                                width={6}
                                height={20}
                                fill="#eab17a"
                                stroke="#895123"
                              />
                              {[-6, -2, 2, 6].map((y) => (
                                <Circle
                                  key={y}
                                  cx={0}
                                  cy={y}
                                  r={1}
                                  fill="#fff6cc"
                                />
                              ))}
                            </G>
                          );
                        }),
                    )}
                  {index === 2 && (
                    <SvgText
                      x={cx}
                      y={cy - 3}
                      fill="#fff"
                      textAnchor="middle"
                      fontSize={9}
                    >
                      {label}
                    </SvgText>
                  )}
                  {index === 2 && large && stock.length > 0 && (
                    <SvgText
                      x={cx}
                      y={cy + 9}
                      fill="#fff"
                      textAnchor="middle"
                      fontSize={7}
                    >
                      {stock.length === 1
                        ? [
                            stock[0].fishTypeName,
                            gradeLabel(stock[0].grade),
                            portion(stock[0]),
                          ]
                            .filter(Boolean)
                            .join(' · ')
                        : stock.length + ' stok grubu'}
                    </SvgText>
                  )}
                </G>
              );
            })}
          </Svg>
          <View pointerEvents="none" style={styles.minimap}>
            <Svg
              width={94}
              height={72}
              viewBox={`${roomBounds.x - 20} ${roomBounds.z - 20} ${roomBounds.w + 40} ${roomBounds.d + 40}`}
            >
              <Polygon
                points={activeRoom.outline
                  .map((p) => p.x + ',' + p.z)
                  .join(' ')}
                fill="#dbe8ed"
                stroke="#47798b"
              />
              {racks.map((r) => (
                <Rect
                  key={r.id}
                  x={-r.w / 2}
                  y={-r.d / 2}
                  width={r.w}
                  height={r.d}
                  transform={`translate(${r.x} ${r.z}) rotate(${r.angle})`}
                  fill="#41849d"
                />
              ))}
              <Circle
                cx={camera.x}
                cy={camera.z}
                r={Math.max(roomBounds.w, roomBounds.d) * 0.025}
                fill="#e58e36"
              />
            </Svg>
          </View>
          <View style={styles.controls}>
            <View style={styles.joystick} {...joystickResponder.panHandlers}>
              <View
                style={[
                  styles.knob,
                  {
                    transform: [{ translateX: knob.x }, { translateY: knob.y }],
                  },
                ]}
              />
            </View>
            <View style={ui.row}>
              <Btn
                label="−"
                alt
                onPress={() =>
                  setCamera((c) => ({
                    ...c,
                    zoom: Math.max(0.5, c.zoom - 0.2),
                  }))
                }
              />
              <Btn
                label="+"
                alt
                onPress={() =>
                  setCamera((c) => ({ ...c, zoom: Math.min(3, c.zoom + 0.2) }))
                }
              />
              <Btn
                label="Sığdır"
                alt
                onPress={() =>
                  setCamera(
                    camera.mode === 'walk' && start
                      ? initialCamera(start.x, start.z, 'walk')
                      : initialCamera(centerX, centerZ),
                  )
                }
              />
            </View>
          </View>
        </View>
      )}
      {mode === '3d' && (
        <>
          <View style={ui.row}>
            <Btn
              label="Genel bakış"
              alt={camera.mode !== 'overview'}
              onPress={() =>
                setCamera(initialCamera(centerX, centerZ, 'overview'))
              }
            />
            <Btn
              label="Gezinme"
              alt={camera.mode !== 'walk'}
              disabled={!start}
              onPress={() =>
                start && setCamera(initialCamera(start.x, start.z, 'walk'))
              }
            />
          </View>
          {!!racks.length && (
            <Choice
              label="Sete git"
              value={rackId}
              options={racks.map((r) => ({
                id: r.id,
                name: rackNames[r.id] || r.name,
              }))}
              onChange={focusRack}
            />
          )}
          {!!tourRacks.length && (
            <Btn
              label={'Sayım turu · ' + tourRacks.length + ' set · Sonraki'}
              alt
              onPress={() => {
                const i = tourRacks.findIndex((r) => r.id === rackId);
                focusRack(tourRacks[(i + 1) % tourRacks.length].id);
                setTour(true);
              }}
            />
          )}
          {tour &&
            !!rackId &&
            roomTanks
              .filter((t) => t.rackId === rackId && alertIds.has(t.id))
              .map((t) => (
                <Btn
                  key={t.id}
                  alt
                  label={labelFor(t.id, t.code) + ' · Sayım'}
                  onPress={() => open(t.id)}
                />
              ))}
        </>
      )}
      {mode === '2d' &&
        !!rackId &&
        roomTanks
          .filter((t) => t.rackId === rackId)
          .map((t) => (
            <Card key={t.id}>
              <View style={ui.between}>
                <Text style={[ui.label, { flex: 1 }]}>
                  {tankRows
                    .filter((r) => r.tankId === t.id)
                    .map((r) => r.code)
                    .join(' / ') || t.code}
                </Text>
                {eggs.has(t.id) && (
                  <Text style={{ color: '#88511a' }}>{eggLabel(Array.from(eggs.get(t.id)?.values() || []))}</Text>
                )}
                <Btn label="Aç" alt onPress={() => open(t.id)} />
              </View>
            </Card>
          ))}
    </View>
  );
  return (
    <Page scrollEnabled={!planIsDragging}>
      {!full && content}
      {!full && d.ready && (
        <View style={ui.row}>
          <Btn alt label="Planı düzenle" onPress={() => setEditor('edit')} />
          {!!plan && (
            <Btn
              alt
              label="Setleri grupla"
              onPress={() => setEditor('group')}
            />
          )}
        </View>
      )}
      {editor === 'edit' && <PlanEditor onClose={() => setEditor(undefined)} />}
      {editor === 'group' && <Groups onClose={() => setEditor(undefined)} />}
      {full && (
        <Modal
          visible
          supportedOrientations={[
            'portrait',
            'landscape-left',
            'landscape-right',
          ]}
          onRequestClose={() => setFull(false)}
        >
          <SafeAreaView style={ui.page}>
            <Page scrollEnabled={!planIsDragging}>{content}</Page>
          </SafeAreaView>
        </Modal>
      )}
      {!!physical && !selected && (
        <Modal visible onRequestClose={() => setPhysical('')}>
          <SafeAreaView style={ui.page}>
            <Page>
              <Btn label="Kapat" alt onPress={() => setPhysical('')} />
              {tankRows
                .filter((r) => r.tankId === physical)
                .map((r) => (
                  <Btn
                    key={r.id}
                    label={
                      r.code +
                      ' · ' +
                      (eggLabel(Array.from(eggs.get(r.tankId) || [])
                        .filter(([slot]) => slot === (r.slot || 'main'))
                        .map(([, egg]) => egg)) || r.usage))
                    }
                    onPress={() => {
                      setPhysical('');
                      setSelected(r);
                    }}
                  />
                ))}
            </Page>
          </SafeAreaView>
        </Modal>
      )}
      {selected && (
        <TankDetail
          row={selected}
          onClose={() => {
            setSelected(undefined);
            setPhysical('');
          }}
          addToCart={addToCart}
        />
      )}
    </Page>
  );
}
const styles = StyleSheet.create({
  content: { gap: 8 },
  filters: { gap: 6 },
  scene: { backgroundColor: '#102f42', borderRadius: 12, overflow: 'hidden' },
  minimap: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#eff8fb',
    borderRadius: 7,
    padding: 4,
  },
  controls: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  joystick: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: '#afc9d36b',
    borderColor: '#d2e1e9',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  knob: { width: 35, height: 35, borderRadius: 18, backgroundColor: '#d8edf2' },
});
