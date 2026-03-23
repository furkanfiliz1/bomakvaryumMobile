export interface Supplier {
  id?: string;
  name: string;
  fishIds: string[];
  phone?: string;
  address?: string;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}
