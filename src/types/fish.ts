export interface FishCategory {
  id?: string;
  name: string;
  description?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export type FishSize = 'small' | 'medium' | 'large';

export interface Fish {
  id?: string;
  categoryId: string;
  categoryName: string;
  name: string;
  unitPrice: number;
  gradePrices?: Record<string, number>;
  stock?: number;
  availableSizes?: FishSize[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CreateFishCategoryInput {
  name: string;
  description?: string;
}

export interface CreateFishInput {
  name: string;
  categoryId: string;
  categoryName: string;
  unitPrice: number;
  gradePrices?: Record<string, number>;
  stock?: number;
  availableSizes?: FishSize[];
}
