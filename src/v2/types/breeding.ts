import { Timestamp } from 'firebase/firestore';

export type CountKind = 'unknown' | 'estimated' | 'exact';
export type FryStage = 'eggs' | 'growing' | 'ready' | 'closed';
export type PairEndReason =
  | 'male_replaced'
  | 'female_replaced'
  | 'death'
  | 'sold'
  | 'retired';
export interface PairLifecycleEvent {
  id: string;
  pairId: string;
  type: PairEndReason;
  date: string;
  note: string;
  nextPairId: string | null;
}
export interface FryCheckpoint {
  operationId: string;
  date: string;
  quantity: number | null;
  countKind: CountKind;
  note: string;
}
export interface FryCheck extends FryCheckpoint {
  outcome: 'swimming' | 'pending' | 'failed';
}
export interface GrowoutCheckpoint extends FryCheckpoint {
  pairId: string;
  pairCode: string;
  spawnEventId: string;
  eggCollectedOn: string;
  freeSwimmingOn: string | null;
  sourceTankId: string | null;
  tankId: string;
}
export interface BreedingPair {
  id: string;
  sourceColonyStockId?: string;
  sourceColonyUnitCost?: number;
  pairCode: string;
  maleFishId: string;
  maleFishName: string;
  femaleFishId: string;
  femaleFishName: string;
  sectionId?: string;
  tankId?: string;
  isActive: boolean;
  notes: string;
  trialStartedOn?: string;
  trialConfirmedOn?: string;
  trialNote?: string;
  endedOn?: string;
  endReason?: PairEndReason;
  previousPairId?: string;
  nextPairId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
export interface FryBatch {
  eggSite?: 'aquarium' | 'tile';
  id: string;
  schemaVersion: 1;
  pairId: string | null;
  sourcePairId?: string;
  sourceTankId?: string | null;
  sourceSectionId?: string;
  sourceTankLabel?: string | null;
  intakeOn?: string;
  intakeKind?: 'incubation' | 'existing';
  sourceEggCollectedOn?: string;
  pairCode: string;
  fishTypeId: string;
  fishTypeName: string;
  spawnEventId: string;
  eggCollectedOn: string;
  freeSwimmingOn: string | null;
  sectionId?: string;
  tankId: string | null;
  quantity: number | null;
  eggQuantity: number | null;
  eggCountKind: CountKind;
  sourceBatchIds?: string[];
  mixedAges?: boolean;
  ageUncertain?: boolean;
  eggCollectedThrough?: string;
  freeSwimmingThrough?: string | null;
  trackingVersion?: 1;
  firstCheck?: FryCheck;
  latestCheck?: FryCheck;
  growoutCheckpoint?: GrowoutCheckpoint;
  firstCheckCorrection?: FryCheck;
  growoutCorrection?: GrowoutCheckpoint;
  productionReleased?: boolean;
  countKind: CountKind;
  stage: FryStage;
  notes: string;
  parentBatchId: string | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}
export interface SpawnEvent {
  eggSite?: 'aquarium' | 'tile';
  id: string;
  schemaVersion?: number;
  pairId?: string;
  eggCollectedOn?: string;
  fryBatchId?: string;
  sourceTankId?: string | null;
  sourceSectionId?: string;
  sourceTankLabel?: string | null;
  createdAt?: Timestamp;
  date?: string | Timestamp;
  quantity?: number;
}
export interface FryMovement {
  timingWarning?: boolean;
  previousCheckpoint?: FryCheckpoint;
  correctedCheckpoint?: FryCheckpoint;
  id: string;
  batchId: string;
  type: string;
  quantity?: number;
  countKind?: CountKind;
  sectionId?: string;
  tankId?: string | null;
  note: string;
  date: string;
  createdAt?: Timestamp;
}

export interface ProductionTaskState {
  id: string;
  taskId: string;
  kind: 'check' | 'review';
  status: 'open' | 'snoozed' | 'done';
  until: string | null;
  note: string;
  updatedAt?: Timestamp;
}
