import { Timestamp } from 'firebase/firestore';

export interface PurchaseItem {
  fishTypeId: string;
  fishName?: string;
  size?: 'small' | 'medium' | 'large';
  qty: number;
  unitPrice: number;
  lineTotal: number;
  note?: string;
  tankId?: string;
}

export interface Purchase {
  id?: string;
  supplierId?: string;
  date: Timestamp;
  monthKey: string;
  year: number;
  items: PurchaseItem[];
  grossTotal: number;
  travelCost?: number;
  totalCostWithShipping: number;
  notes?: string;
  createdAt: Timestamp;
  createdBy?: string;
}

export interface PurchasePayment {
  id?: string;
  purchaseId: string;
  supplierId?: string;
  supplierName: string;
  purchaseTotal: number;
  paidAmount: number;
  date: Timestamp;
  notes?: string;
  createdAt?: Timestamp;
}
