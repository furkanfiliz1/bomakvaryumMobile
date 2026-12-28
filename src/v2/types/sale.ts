import { Timestamp } from 'firebase/firestore';

export type SaleStatus = 'pending' | 'partial' | 'paid';

export interface SaleItem {
  fishId: string;
  fishName: string;
  categoryName: string;
  size?: 'small' | 'medium' | 'large'; // Balık boyu
  quantity: number;
  gift: number;
  mortality: number;
  soldQuantity: number;
  unitPrice: number; // Satış fiyatı
  unitCost?: number; // Maliyet fiyatı (stoktan gelir, 0 = kendi üretim)
  total: number;
  profit?: number; // Kar (total - (soldQuantity * unitCost))
  profitMargin?: number; // Kar marjı yüzdesi
  stockId?: string;
  legacyStock?: boolean; // explicit historical manual-tank sale, separate from live inventory
  sectionId?: string;
  grade?: string;
  tankId?: string; // NEW: tank where fish come from
  tankName?: string; // NEW: tank name for display
}

export interface Sale {
  id?: string;
  inventoryVersion?: number;
  customerId: string;
  customerName: string;
  date: Timestamp;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  notes?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;

  // NEW: Payment tracking fields
  paidAmount?: number;
  remainingAmount?: number;
  status?: SaleStatus;
}

export interface SaleFormData {
  customerId: string;
  customerName: string;
  date: Date;
  items: SaleItem[];
  subtotal: number;
  discount: number;
  total: number;
  notes?: string;
}

