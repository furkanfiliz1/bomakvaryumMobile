import type { Partition } from './layout';
import { Timestamp } from 'firebase/firestore';

export interface Tank {
  id?: string;
  name: string;
  code: string;
  isActive: boolean;
  inventoryId?: string;
  partitions?: Partition[];
  partitionVersion?: number;
  fryTankPreferences?: Record<string, boolean>;
  archived?: boolean;
  legacyOpen?: boolean; // derived: old manually created tank, eligible for explicit reconciliation
  legacyClosed?: boolean;
  legacyRemoved?: boolean; // hidden from daily inventory; retain IDs for historical transactions
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TankFormData {
  name: string;
  code: string;
}

export type StockPurpose = 'sale' | 'breeding';

export interface TankStock {
  purpose?: StockPurpose;
  colony?: boolean;
  frySourceIds?: string[];
  fryAgeFrom?: string;
  fryAgeThrough?: string;
  ageUncertain?: boolean;
  estimated?: boolean;
  unknown?: boolean;
  inventoryId?: string;
  sectionId?: string;
  sectionName?: string;
  grade?: string;
  origin?: 'own' | 'purchase';
  version?: number;
  id?: string;
  tankId: string;
  tankName?: string;
  fishTypeId: string;
  fishTypeName?: string;
  categoryName?: string;
  size?: 'small' | 'medium' | 'large'; // Balık boyu
  quantity: number;
  unitCost?: number; // Birim maliyet (0 = kendi üretim)
  totalCost?: number; // Toplam maliyet (quantity * unitCost)
  estimatedPrice?: number; // Tahmini satış fiyatı
  deathCount?: number; // Toplam ölü balık sayısı
  totalDeathLoss?: number; // Ölümlerden kaynaklanan toplam zarar (deathCount * unitCost)
  lastUpdated?: Timestamp;
}

export interface TankStockFormData {
  tankId: string;
  fishTypeId: string;
  quantity: number;
}


