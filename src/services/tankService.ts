import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  updateDoc,
  Timestamp,
  query,
  orderBy,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { Tank, TankFormData, TankStock } from '../types/tank';

const TANKS_COLLECTION = 'tanks';
const TANK_STOCKS_COLLECTION = 'tankStocks';

export const tankService = {
  // ─── TANK CRUD ────────────────────────────────────────────

  async addTank(tankData: TankFormData): Promise<string> {
    const docRef = await addDoc(collection(db, TANKS_COLLECTION), {
      ...tankData,
      isActive: true,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    return docRef.id;
  },

  async updateTank(id: string, tankData: Partial<TankFormData>): Promise<void> {
    const tankRef = doc(db, TANKS_COLLECTION, id);
    await updateDoc(tankRef, {
      ...tankData,
      updatedAt: Timestamp.now(),
    });
  },

  async deleteTank(id: string): Promise<void> {
    const tankRef = doc(db, TANKS_COLLECTION, id);
    await deleteDoc(tankRef);
  },

  async getAllTanks(): Promise<Tank[]> {
    const q = query(collection(db, TANKS_COLLECTION), orderBy('name'));
    const querySnapshot = await getDocs(q);

    const tanks: Tank[] = [];
    querySnapshot.forEach(d => {
      const data = d.data();
      tanks.push({
        id: d.id,
        name: data.name || '',
        code: data.code || '',
        isActive: data.isActive ?? true,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      });
    });

    return tanks;
  },

  async getActiveTanks(): Promise<Tank[]> {
    const q = query(
      collection(db, TANKS_COLLECTION),
      where('isActive', '==', true),
      orderBy('name'),
    );
    const querySnapshot = await getDocs(q);

    const tanks: Tank[] = [];
    querySnapshot.forEach(d => {
      const data = d.data();
      tanks.push({
        id: d.id,
        name: data.name || '',
        code: data.code || '',
        isActive: data.isActive ?? true,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
      });
    });

    return tanks;
  },

  // ─── TANK STOCK ───────────────────────────────────────────

  async getAllTankStocks(): Promise<TankStock[]> {
    const q = query(
      collection(db, TANK_STOCKS_COLLECTION),
      orderBy('tankName'),
    );
    const querySnapshot = await getDocs(q);

    const stocks: TankStock[] = [];
    querySnapshot.forEach(d => {
      const data = d.data();
      stocks.push({
        id: d.id,
        tankId: data.tankId || '',
        tankName: data.tankName,
        fishTypeId: data.fishTypeId || '',
        fishTypeName: data.fishTypeName,
        categoryName: data.categoryName,
        size: data.size || 'medium',
        quantity: Number(data.quantity) || 0,
        unitCost: Number(data.unitCost) || 0,
        totalCost: Number(data.totalCost) || 0,
        estimatedPrice: Number(data.estimatedPrice) || 0,
        deathCount: Number(data.deathCount) || 0,
        totalDeathLoss: Number(data.totalDeathLoss) || 0,
        lastUpdated: data.lastUpdated,
      });
    });

    return stocks;
  },

  async getTankStocks(tankId: string): Promise<TankStock[]> {
    const q = query(
      collection(db, TANK_STOCKS_COLLECTION),
      where('tankId', '==', tankId),
      orderBy('fishTypeName'),
    );
    const querySnapshot = await getDocs(q);

    const stocks: TankStock[] = [];
    querySnapshot.forEach(d => {
      const data = d.data();
      stocks.push({
        id: d.id,
        tankId: data.tankId || '',
        tankName: data.tankName,
        fishTypeId: data.fishTypeId || '',
        fishTypeName: data.fishTypeName,
        categoryName: data.categoryName,
        size: data.size || 'medium',
        quantity: Number(data.quantity) || 0,
        unitCost: Number(data.unitCost) || 0,
        totalCost: Number(data.totalCost) || 0,
        estimatedPrice: Number(data.estimatedPrice) || 0,
        deathCount: Number(data.deathCount) || 0,
        totalDeathLoss: Number(data.totalDeathLoss) || 0,
        lastUpdated: data.lastUpdated,
      });
    });

    return stocks;
  },

  async setTankStock(
    tankId: string,
    tankName: string,
    fishTypeId: string,
    fishTypeName: string,
    categoryName: string,
    quantity: number,
    unitCost: number = 0,
    deathCount: number = 0,
    size: 'small' | 'medium' | 'large' = 'medium',
    estimatedPrice: number = 0,
  ): Promise<void> {
    const q = query(
      collection(db, TANK_STOCKS_COLLECTION),
      where('tankId', '==', tankId),
      where('fishTypeId', '==', fishTypeId),
      where('size', '==', size),
    );

    const querySnapshot = await getDocs(q);
    const totalDeathLoss = Number(deathCount) * Number(unitCost);

    if (querySnapshot.empty) {
      if (Number(quantity) > 0) {
        await addDoc(collection(db, TANK_STOCKS_COLLECTION), {
          tankId,
          tankName,
          fishTypeId,
          fishTypeName,
          categoryName,
          size,
          quantity: Number(quantity),
          unitCost: Number(unitCost),
          totalCost: Number(quantity) * Number(unitCost),
          estimatedPrice: Number(estimatedPrice) || 0,
          deathCount: Number(deathCount),
          totalDeathLoss: Number(totalDeathLoss),
          lastUpdated: Timestamp.now(),
        });
      }
    } else {
      const stockDoc = querySnapshot.docs[0];

      if (Number(quantity) >= 0) {
        await updateDoc(
          doc(db, TANK_STOCKS_COLLECTION, stockDoc.id),
          {
            quantity: Number(quantity),
            unitCost: Number(unitCost),
            totalCost: Number(quantity) * Number(unitCost),
            estimatedPrice:
              Number(estimatedPrice) ||
              Number(stockDoc.data().estimatedPrice) ||
              0,
            deathCount: Number(deathCount),
            totalDeathLoss: Number(totalDeathLoss),
            tankName,
            fishTypeName,
            categoryName,
            lastUpdated: Timestamp.now(),
          },
        );
      } else {
        throw new Error('Stok miktarı negatif olamaz');
      }
    }
  },

  async updateTankStock(
    tankId: string,
    tankName: string,
    fishTypeId: string,
    fishTypeName: string,
    categoryName: string,
    quantityChange: number,
    unitCost: number = 0,
    size: 'small' | 'medium' | 'large' = 'medium',
    estimatedPrice: number = 0,
  ): Promise<void> {
    const q = query(
      collection(db, TANK_STOCKS_COLLECTION),
      where('tankId', '==', tankId),
      where('fishTypeId', '==', fishTypeId),
      where('size', '==', size),
    );

    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      if (quantityChange > 0) {
        await addDoc(collection(db, TANK_STOCKS_COLLECTION), {
          tankId,
          tankName,
          fishTypeId,
          fishTypeName,
          categoryName,
          size,
          quantity: Number(quantityChange),
          unitCost: Number(unitCost),
          totalCost: Number(quantityChange) * Number(unitCost),
          estimatedPrice: Number(estimatedPrice) || 0,
          lastUpdated: Timestamp.now(),
        });
      }
    } else {
      const stockDoc = querySnapshot.docs[0];
      const currentQuantity = Number(stockDoc.data().quantity) || 0;
      const currentUnitCost = Number(stockDoc.data().unitCost) || 0;
      const newQuantity = currentQuantity + Number(quantityChange);

      if (newQuantity > 0) {
        const currentTotalCost = currentQuantity * currentUnitCost;
        const newPurchaseCost =
          Number(quantityChange) > 0
            ? Number(quantityChange) * Number(unitCost)
            : 0;
        const newUnitCost =
          Number(quantityChange) > 0
            ? (currentTotalCost + newPurchaseCost) / newQuantity
            : currentUnitCost;

        await updateDoc(
          doc(db, TANK_STOCKS_COLLECTION, stockDoc.id),
          {
            quantity: Number(newQuantity),
            unitCost: Number(newUnitCost),
            totalCost: Number(newQuantity) * Number(newUnitCost),
            estimatedPrice:
              Number(estimatedPrice) ||
              Number(stockDoc.data().estimatedPrice) ||
              0,
            tankName,
            fishTypeName,
            categoryName,
            lastUpdated: Timestamp.now(),
          },
        );
      } else if (newQuantity === 0) {
        await deleteDoc(
          doc(db, TANK_STOCKS_COLLECTION, stockDoc.id),
        );
      } else {
        throw new Error('Stok miktarı negatif olamaz');
      }
    }
  },

  async deleteTankStock(stockId: string): Promise<void> {
    await deleteDoc(doc(db, TANK_STOCKS_COLLECTION, stockId));
  },
};
