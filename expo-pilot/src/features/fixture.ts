import { Timestamp } from 'firebase/firestore';
import type { Plan } from '../../../src/v2/types/layout';
import type { Tank } from '../../../src/v2/types/tank';
import type { PilotData } from './session';
import { calendarDay } from '../../../src/v2/utils/reportPeriod';

const outline = [
  { x: 0, z: 0 },
  { x: 400, z: 0 },
  { x: 400, z: 300 },
  { x: 0, z: 300 },
];
const floors = [
  { id: 'lower', name: 'Alt kat', outline },
  { id: 'upper', name: 'Üst kat', outline },
];
const rooms = floors.map((floor, i) => ({
  id: 'room-' + floor.id,
  name: i ? 'Yavru odası' : 'Çift odası',
  floorId: floor.id,
  x: 0,
  z: 0,
  h: 260,
  angle: 0,
  kind: 'room' as const,
  outline,
  doors: [],
}));
const racks: Plan['racks'] = [
  {
    id: 'rack-a',
    roomId: rooms[0].id,
    name: 'D57–D58',
    prefix: 'D',
    x: 102,
    z: 135,
    angle: 0,
    w: 145,
    d: 75,
    shelfHeights: [18, 78],
    sump: false,
    material: 'metal',
  },
  {
    id: 'rack-b',
    roomId: rooms[0].id,
    name: 'D59–D60',
    prefix: 'D',
    x: 298,
    z: 135,
    angle: 0,
    w: 145,
    d: 75,
    shelfHeights: [18, 78],
    sump: false,
    material: 'metal',
  },
  {
    id: 'rack-c',
    roomId: rooms[1].id,
    name: 'YT1–YT2',
    prefix: 'YT',
    x: 180,
    z: 135,
    angle: 0,
    w: 145,
    d: 75,
    shelfHeights: [18, 78],
    sump: false,
    material: 'metal',
  },
];
const codes = ['D57', 'D58', 'D59', 'D60', 'YT1', 'YT2'];
const tanks = codes.map((code, i) => ({
  id: code,
  code,
  rackId: racks[Math.floor(i / 2)].id,
  level: i % 2,
  x: 4,
  z: 4,
  w: 137,
  d: 67,
  h: 42,
  angle: 0,
}));
const plan: Plan = { floors, rooms, racks, tanks, counters: { D: 60, YT: 2 } };
const tankRows: Tank[] = codes.map((code) => ({
  id: code,
  code,
  name: code,
  inventoryId: 'sample',
  isActive: true,
}));

export function sampleData(): PilotData {
  const today = calendarDay(new Date());
  const date = Timestamp.fromDate(new Date(today + 'T12:00:00+03:00'));
  return {
    published: {
      inventoryId: 'sample',
      revision: 1,
      author: 'preview',
      operationId: 'preview',
      plan,
    },
    tanks: tankRows,
    stocks: [
      {
        id: 'stock-1',
        inventoryId: 'sample',
        tankId: 'YT1',
        fishTypeId: 'silver',
        fishTypeName: 'Silver',
        grade: 'Satış',
        quantity: 118,
        estimatedPrice: 25,
      },
      {
        id: 'stock-2',
        inventoryId: 'sample',
        tankId: 'YT2',
        fishTypeId: 'gold',
        fishTypeName: 'Gold Melek',
        grade: 'Satış altı',
        quantity: 65,
        estimated: true,
        estimatedPrice: 20,
      },
    ],
    batches: ['D59', 'D60'].map((id) => ({
      id: 'egg-' + id,
      tankId: id,
      sourceTankId: id,
      fishTypeId: 'silver',
      fishTypeName: 'Silver',
      pairId: 'pair-' + id,
      pairCode: id,
      parentBatchId: null,
      eggCollectedOn: today,
      eggSite: 'aquarium',
      spawnEventId: 'egg-' + id,
      trackingVersion: 1,
      schemaVersion: 1,
      stage: 'eggs',
      quantity: null,
      countKind: 'unknown',
      eggCountKind: 'unknown',
      eggQuantity: null,
      freeSwimmingOn: null,
      notes: '',
    })),
    pairs: ['D59', 'D60'].map((id) => ({
      id: 'pair-' + id,
      tankId: id,
      pairCode: id,
      notes: '',
      isActive: true,
      maleFishId: 'silver',
      femaleFishId: 'silver',
      maleFishName: 'Silver',
      femaleFishName: 'Silver',
    })),
    finance: {
      sales: [
        {
          id: 's1',
          date,
          customerId: 'sample-customer',
          customerName: 'Örnek müşteri',
          items: [],
          subtotal: 625,
          discount: 0,
          total: 625,
        },
      ],
      expenses: [
        {
          id: 'e1',
          date,
          amount: 180,
          category: 'Yem',
          monthKey: today.slice(0, 7),
          year: Number(today.slice(0, 4)),
        },
      ],
      payments: [
        {
          id: 'p1',
          date: today,
          saleId: 's1',
          customerId: 'sample-customer',
          customerName: 'Örnek müşteri',
          saleTotal: 625,
          collectedAmount: 400,
        },
      ],
      purchases: [],
      cash: [],
    },
  };
}
