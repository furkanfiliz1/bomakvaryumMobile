import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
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
  const [floor, setFloor] = useState('');
  const [room, setRoom] = useState('');
  const [mode, setMode] = useState<'2d' | '3d'>('2d');
  const [full, setFull] = useState(false);
  const [rackId, setRackId] = useState('');
  const [selected, setSelected] = useState<TankListRow>();
  const [physical, setPhysical] = useState('');
  const size = useWindowDimensions();
  const activeFloor =
    plan?.floors.find((f) => f.id === floor) || plan?.floors[0];
  const rooms = plan?.rooms.filter((r) => r.floorId === activeFloor?.id) || [];
  const activeRoom = rooms.find((r) => r.id === room) || rooms[0];
  const racks = plan?.racks.filter((r) => r.roomId === activeRoom?.id) || [];
  const roomBounds = extent(activeRoom?.outline || []);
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
  const tankRows = d.current.rows;
  const labelFor = (id: string, fallback: string) => {
    const labels = tankRows.filter((r) => r.tankId === id).map((r) => r.code);
    return labels.length > 1
      ? labels[0] + '–' + labels[labels.length - 1]
      : labels[0] || fallback;
  };
  const roomTanks =
    plan?.tanks.filter((t) => racks.some((r) => r.id === t.rackId)) || [];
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
  }, [mode, roomBounds.x, roomBounds.z, roomBounds.w, roomBounds.d]);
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
        <Choice
          label="Oda"
          value={activeRoom?.id || ''}
          options={rooms.map((r) => ({ id: r.id, name: r.name }))}
          onChange={setRoom}
        />
      </View>
      {!activeRoom ? (
        <Text style={ui.muted}>Yayınlanmış yerleşim yok.</Text>
      ) : mode === '2d' ? (
        <Svg
          width={width}
          height={height}
          viewBox={`${roomBounds.x - 20} ${roomBounds.z - 20} ${roomBounds.w + 40} ${roomBounds.d + 40}`}
        >
          <Polygon
            points={activeRoom.outline.map((p) => p.x + ',' + p.z).join(' ')}
            fill="#e2edf1"
            stroke="#53778a"
            strokeWidth={2}
          />
          {racks.map((r) => {
            const sections = tankRows.filter((x) =>
              plan?.tanks.some((t) => t.id === x.tankId && t.rackId === r.id),
            );
            const names = sections.map((s) => s.code);
            const label = names.length
              ? names[0] +
                (names.length > 1 ? '–' + names[names.length - 1] : '')
              : r.name;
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
                  fill={rackId === r.id ? '#f2ba76' : '#a9cbd8'}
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
                    stroke="#98d4e0"
                    strokeWidth={0.7}
                  />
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
                  setCamera(initialCamera(centerX, centerZ, camera.mode))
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
              onPress={() => setCamera(initialCamera(centerX, centerZ, 'walk'))}
            />
          </View>
          <Text style={ui.muted}>
            3D önizleme · Sola/sağa sürükle, joystick ile hareket et.
          </Text>
        </>
      )}
      {mode === '2d' &&
        rackId &&
        roomTanks
          .filter((t) => t.rackId === rackId)
          .map((t) => (
            <Card key={t.id}>
              <View style={ui.between}>
                <Text style={ui.label}>
                  {tankRows
                    .filter((r) => r.tankId === t.id)
                    .map((r) => r.code)
                    .join(' / ') || t.code}
                </Text>
                <Btn label="Aç" alt onPress={() => open(t.id)} />
              </View>
            </Card>
          ))}
    </View>
  );
  return (
    <Page>
      {!full && content}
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
            <Page>{content}</Page>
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
                    label={r.code + ' · ' + r.usage}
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
