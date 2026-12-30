import { useMemo, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, {
  Defs,
  G,
  Path,
  Pattern,
  Polygon,
  Rect,
  Text,
} from 'react-native-svg';
import { Button, color } from '../components/ui';
import type { Placement, Point, Rack, Room } from '../../../src/v2/types/layout';
import {
  cuboidFaces,
  initialCamera,
  projectFace,
  tankCorners,
} from '../../../src/v2/mobile/sceneGeometry';

type Camera = { zoom: number; x: number; z: number };
const home: Camera = { zoom: 1, x: 0, z: 0 };
const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));
const points = (outline: Point[]) =>
  outline.map((p) => p.x + ',' + p.z).join(' ');
export function PlanCanvas({
  room,
  racks,
  tanks,
  selectedRack,
  selectedTank,
  onRack,
  onTank,
  mode,
  codeFor,
  occupancy = {},
}: {
  room: Room;
  racks: Rack[];
  tanks: Placement[];
  selectedRack?: string;
  selectedTank?: string;
  onRack: (id: string) => void;
  onTank: (id: string) => void;
  mode: '2D' | '3D';
  codeFor: (rack: Rack) => string;
  occupancy?: Record<
    string,
    { total: number; occupied: number; pairs: number; brood: number }
  >;
}) {
  const [viewport, setViewport] = useState(home);
  const [width, setWidth] = useState(320);
  const initialOrbit = { heading: -35, zoom: 1 };
  const [orbit, setOrbit] = useState(initialOrbit);
  const orbitRef = useRef(orbit);
  function updateOrbit(value: Partial<typeof orbit>) {
    const next = { ...orbitRef.current, ...value };
    orbitRef.current = next;
    setOrbit(next);
  }
  const orbitGesture = useMemo(() => {
    let startAngle = 0;
    let startZoom = 1;
    let pinching = false;
    const rotation = Gesture.Pan()
      .runOnJS(true)
      .maxPointers(1)
      .minDistance(7)
      .onStart(() => {
        startAngle = orbitRef.current.heading;
      })
      .onUpdate((event) => {
        if (!pinching && event.numberOfPointers === 1)
          updateOrbit({
            heading: (startAngle + event.translationX * 0.55) % 360,
          });
      });
    const scale = Gesture.Pinch()
      .runOnJS(true)
      .onStart(() => {
        pinching = true;
        startZoom = orbitRef.current.zoom;
      })
      .onUpdate((event) =>
        updateOrbit({ zoom: clamp(startZoom * event.scale, 0.75, 3) }),
      )
      .onFinalize(() => {
        pinching = false;
      });
    return Gesture.Simultaneous(rotation, scale);
  }, []);
  const height = 280;
  const xs = room.outline.map((point) => point.x);
  const zs = room.outline.map((point) => point.z);
  const bounds = {
    w: xs.length ? Math.max(...xs) - Math.min(...xs) : 1,
    d: zs.length ? Math.max(...zs) - Math.min(...zs) : 1,
    x: xs.length ? (Math.min(...xs) + Math.max(...xs)) / 2 : 0,
    z: zs.length ? (Math.min(...zs) + Math.max(...zs)) / 2 : 0,
  };
  const units = Math.max(1, bounds.w + 48) / width;
  const step = Math.max(units, Math.max(1, bounds.d + 48) / height);
  const view = useRef(viewport);
  const change = (next: Camera) => {
    view.current = next;
    setViewport(next);
  };
  const gesture = useMemo(() => {
    let origin = home;
    let focal = { x: 0, y: 0 };
    let pinching = false;
    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onStart((e) => {
        pinching = true;
        origin = view.current;
        focal = { x: e.focalX - width / 2, y: e.focalY - height / 2 };
      })
      .onUpdate((e) => {
        const zoom = clamp(origin.zoom * e.scale, 0.8, 5);
        change({
          zoom,
          x:
            origin.x +
            step * (focal.x / origin.zoom - (e.focalX - width / 2) / zoom),
          z:
            origin.z +
            step * (focal.y / origin.zoom - (e.focalY - height / 2) / zoom),
        });
      })
      .onFinalize(() => {
        pinching = false;
      });
    let drag = home;
    const pan = Gesture.Pan()
      .runOnJS(true)
      .maxPointers(1)
      .minDistance(7)
      .onStart(() => {
        drag = view.current;
      })
      .onUpdate((e) => {
        if (!pinching && e.numberOfPointers === 1)
          change({
            zoom: drag.zoom,
            x: clamp(
              drag.x - (e.translationX * step) / drag.zoom,
              -width * step,
              width * step,
            ),
            z: clamp(
              drag.z - (e.translationY * step) / drag.zoom,
              -height * step,
              height * step,
            ),
          });
      });
    return Gesture.Simultaneous(pinch, pan);
  }, [step, width]);
  const vw = (width * step) / viewport.zoom;
  const vh = (height * step) / viewport.zoom;
  const camera = {
    ...initialCamera(bounds.x, bounds.z),
    yaw: orbit.heading,
    zoom: orbit.zoom,
  };
  const scale = Math.min(
    width / (Math.hypot(bounds.w, bounds.d) + 80),
    height / (bounds.d + 150),
  );
  const faces =
    mode === '3D'
      ? tanks
          .flatMap((tank) => {
            const rack = racks.find((item) => item.id === tank.rackId);
            if (!rack) return [];
            const corners = tankCorners(tank, rack);
            return cuboidFaces.map((indices, i) => ({
              ...projectFace(
                indices.map((index) => corners[index]),
                camera,
                scale,
                width,
                height,
              ),
              tank,
              i,
            }));
          })
          .sort((a, b) => a.depth - b.depth)
      : [];
  return (
    <View
      style={local.frame}
      onLayout={(event) => setWidth(Math.max(1, event.nativeEvent.layout.width))}
    >
      {mode === '2D' ? (
        <GestureDetector gesture={gesture}>
          <View
            collapsable={false}
            style={[
              local.surface,
              Platform.OS === 'web' && ({ touchAction: 'none' } as object),
            ]}
          >
            <Svg
              width={width}
              height={height}
              viewBox={[
                bounds.x + viewport.x - vw / 2,
                bounds.z + viewport.z - vh / 2,
                vw,
                vh,
              ].join(' ')}
            >
              <Defs>
                <Pattern
                  id="plan-grid"
                  width={20}
                  height={20}
                  patternUnits="userSpaceOnUse"
                >
                  <Path
                    d="M 20 0 L 0 0 0 20"
                    fill="none"
                    stroke="#cce2ed"
                    strokeWidth={1}
                  />
                </Pattern>
              </Defs>
              <Rect
                x={bounds.x + viewport.x - vw / 2}
                y={bounds.z + viewport.z - vh / 2}
                width={vw}
                height={vh}
                fill="url(#plan-grid)"
              />
              <Polygon
                points={points(room.outline)}
                fill="#ecf8fc"
                fillOpacity={0.54}
                stroke="#557b90"
                strokeWidth={3}
              />
              {racks.map((rack) => {
                const summary = occupancy[rack.id];
                const name = codeFor(rack);
                const count = summary?.total
                  ? summary.occupied + '/' + summary.total + ' dolu'
                  : 'Taslak';
                const details =
                  summary &&
                  [
                    summary.pairs ? summary.pairs + ' çift' : '',
                    summary.brood ? summary.brood + ' dam.' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ');
                const size = Math.min(
                  rack.d / (details ? 5.1 : 4.2),
                  rack.w /
                    (Math.max(
                      name.length * 1.2,
                      count.length,
                      details?.length || 0,
                    ) *
                      0.65 +
                      2),
                );
                const countWidth = rack.w * 0.72;
                const segment = summary?.total ? countWidth / summary.total : 0;
                const selected = rack.id === selectedRack;
                return (
                  <G
                    key={rack.id}
                    transform={`translate(${rack.x} ${rack.z}) rotate(${rack.angle})`}
                    accessibilityLabel={name + ' · ' + count}
                    onPress={() => onRack(rack.id)}
                  >
                    <Rect
                      x={-rack.w / 2}
                      y={-rack.d / 2}
                      width={rack.w}
                      height={rack.d}
                      rx={3}
                      fill={selected ? '#ffebca' : '#e3edf2'}
                      stroke={selected ? '#e18126' : '#137fa3'}
                      strokeWidth={1.5}
                    />
                    <G
                      transform={
                        ((rack.angle % 360) + 360) % 360 === 180
                          ? 'rotate(180)'
                          : undefined
                      }
                      pointerEvents="none"
                    >
                      <Text
                        textAnchor="middle"
                        fill="#224962"
                        fontSize={size * 1.25}
                        fontWeight="700"
                        y={size * (details ? -0.85 : -0.275)}
                      >
                        {name}
                      </Text>
                      <Text
                        textAnchor="middle"
                        fill="#164554"
                        fontSize={size}
                        y={size * (details ? 0.3 : 0.875)}
                      >
                        {count}
                      </Text>
                      {details ? (
                        <Text
                          textAnchor="middle"
                          fill="#144d48"
                          fontSize={size * 0.85}
                          y={size * 1.45}
                        >
                          {details}
                        </Text>
                      ) : null}
                      {summary?.total ? (
                        summary.total <= 24 ? (
                          Array.from({ length: summary.total }, (_, i) => (
                            <Rect
                              key={i}
                              x={-countWidth / 2 + i * segment}
                              y={rack.d * 0.35}
                              width={segment - Math.min(segment * 0.15, 1.1)}
                              height={rack.d * 0.085}
                              rx={0.6}
                              fill={i < summary.occupied ? '#278f68' : '#b9c9d0'}
                            />
                          ))
                        ) : (
                          <>
                            <Rect
                              x={-countWidth / 2}
                              y={rack.d * 0.35}
                              width={countWidth}
                              height={rack.d * 0.085}
                              rx={0.6}
                              fill="#b9c9d0"
                            />
                            <Rect
                              x={-countWidth / 2}
                              y={rack.d * 0.35}
                              width={segment * summary.occupied}
                              height={rack.d * 0.085}
                              rx={0.6}
                              fill="#278f68"
                            />
                          </>
                        )
                      ) : null}
                    </G>
                  </G>
                );
              })}
            </Svg>
          </View>
        </GestureDetector>
      ) : (
        <GestureDetector gesture={orbitGesture}>
          <View
            collapsable={false}
            style={[
              local.surface,
              Platform.OS === 'web' && ({ touchAction: 'none' } as object),
            ]}
          >
            <Svg width={width} height={height}>
              <Polygon
                points={projectFace(
                  room.outline.map((p) => ({ ...p, y: 0 })),
                  camera,
                  scale,
                  width,
                  height,
                )
                  .points.map((p) => p.x + ',' + p.y)
                  .join(' ')}
                fill="#dceef6"
              />
              {faces.map((face) => (
                <Polygon
                  key={face.tank.id + '-' + face.i}
                  points={face.points.map((p) => p.x + ',' + p.y).join(' ')}
                  accessibilityLabel={
                    face.i === 4 ? 'Akvaryumu aç · ' + face.tank.code : undefined
                  }
                  accessible={Platform.OS === 'web' ? undefined : face.i === 4}
                  stroke={face.tank.id === selectedTank ? '#a85e00' : '#23738e'}
                  strokeWidth={1}
                  fill={
                    face.tank.id === selectedTank
                      ? face.i === 4
                        ? '#ffe7bf'
                        : '#efbd77'
                      : face.i === 4
                        ? '#d3f5fa'
                        : face.i % 2
                          ? '#7dcbde'
                          : '#b5e4ec'
                  }
                  onPress={() => onTank(face.tank.id)}
                />
              ))}
            </Svg>
          </View>
        </GestureDetector>
      )}
      <View style={local.controls}>
        {mode === '2D' ? (
          <>
            <Button
              label="Yakınlaştır"
              outline
              onPress={() =>
                change({
                  ...view.current,
                  zoom: clamp(view.current.zoom * 1.25, 0.8, 5),
                })
              }
            >
              +
            </Button>
            <Button
              label="Uzaklaştır"
              outline
              onPress={() =>
                change({
                  ...view.current,
                  zoom: clamp(view.current.zoom / 1.25, 0.8, 5),
                })
              }
            >
              −
            </Button>
            <Button
              label="Ortala"
              outline
              icon="maximize"
              onPress={() => change(home)}
            >
              Ortala
            </Button>
          </>
        ) : (
          <>
            <Button
              label="3D yakınlaştır"
              outline
              onPress={() =>
                updateOrbit({
                  zoom: clamp(orbitRef.current.zoom * 1.25, 0.75, 3),
                })
              }
            >
              +
            </Button>
            <Button
              label="3D uzaklaştır"
              outline
              onPress={() =>
                updateOrbit({
                  zoom: clamp(orbitRef.current.zoom / 1.25, 0.75, 3),
                })
              }
            >
              −
            </Button>
            <Button
              label="3D ortala"
              outline
              icon="maximize"
              onPress={() => updateOrbit(initialOrbit)}
            >
              Ortala
            </Button>
            <Button
              label="3D döndür"
              outline
              icon="rotate-cw"
              onPress={() =>
                updateOrbit({ heading: (orbitRef.current.heading + 25) % 360 })
              }
            >
              Döndür
            </Button>
          </>
        )}
      </View>
    </View>
  );
}
const local = StyleSheet.create({
  frame: {
    borderWidth: 1,
    borderColor: color.edge,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#e8f3f8',
  },
  surface: { height: 280 },
  controls: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 6,
    padding: 8,
  },
});
