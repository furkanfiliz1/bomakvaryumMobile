import { Timestamp } from 'firebase/firestore';

export type SaleStatus = 'pending' | 'partial' | 'paid';

export interface SaleItem {
  fishId: string;
  fishName: string;
  categoryName: string;
  size?: 'small' | 'medium' | 'large';
  quantity: number;
  gift: number;
  mortality: number;
  soldQuantity: number;
  unitPrice: number;
  unitCost?: number;
  total: number;
  profit?: number;
  profitMargin?: number;
  tankId?: string;
  tankName?: string;
}

export interface Sale {
  id?: string;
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
  paidAmount?: number;
  remainingAmount?: number;
  status?: SaleStatus;
}
