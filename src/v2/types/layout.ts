export type Point = { x: number; z: number };
export interface Door {
  id: string;
  edge: number;
  start: number;
  width: number;
}
export type Zone = 'room' | 'corridor' | 'stairs' | 'pool' | 'void' | 'storage';
export interface Floor {
  id: string;
  name: string;
  outline: Point[];
}
export interface Room extends Floor, Point {
  floorId: string;
  angle: number;
  h: number;
  kind: Zone;
  doors: Door[];
}
export interface Rack extends Point {
  id: string;
  roomId: string;
  name: string;
  prefix: string;
  angle: number;
  w: number;
  d: number;
  shelfHeights: number[];
  shelfRule?: import('../utils/shelves').ShelfRule;
  sump: boolean;
  material: 'metal' | 'wood';
}
export interface Placement extends Point {
  sourceCode?: string;
  measurementStatus?: 'confirmed' | 'sketch' | 'estimate' | 'unknown';
  provisionalDimensions?: ('w' | 'd' | 'h')[];
  initialCompartments?: number;
  waterDepthCm?: number;
  fishWarningLimit?: number;
  id: string;
  rackId: string;
  level: number;
  code: string;
  w: number;
  d: number;
  h: number;
  angle: number;
}
export interface Plan {
  importNotes?: string[];
  floors: Floor[];
  rooms: Room[];
  racks: Rack[];
  tanks: Placement[];
  counters: Record<string, number>;
}
export interface Published {
  revision: number;
  inventoryId: string;
  plan: Plan;
  operationId: string;
  author: string;
  sectionNaming?: Record<string, { prefix: string; next: number }>;
  tankGrouping?: TankGrouping;
}
export interface Draft {
  plan: Plan;
  base: number;
  version: number;
}
export interface Partition {
  id: string;
  slots: string[];
  share: number;
  label?: string;
}
export interface Destination {
  tankId: string;
  sectionId: string;
}

export interface TankNumberGroup {
  prefix: string;
  name: string;
  rackIds: string[];
  next: number;
}
export interface TankGrouping {
  version: number;
  groups: TankNumberGroup[];
}

