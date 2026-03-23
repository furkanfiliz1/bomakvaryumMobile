export type CustomerType = 'arabacı' | 'petshop' | 'bireysel' | 'toptancı' | 'alsatcı';

export interface Customer {
  id?: string;
  name: string;
  type: CustomerType;
  phone?: string;
  city?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
