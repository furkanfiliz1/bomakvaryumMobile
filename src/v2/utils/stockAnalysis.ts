import type { TankStock } from '../types/tank';
import { gradeLabel, grades } from './partitions';
import { includedInSaleValue } from './stockPurpose';

export type StockGradeValue = {
  name: string;
  quantity: number;
  saleValue: number;
  productionQuantity: number;
  unpricedQuantity: number;
  prices: Map<number, number>;
};
export type StockSpeciesValue = {
  quantity: number;
  saleValue: number;
  grades: StockGradeValue[];
};

const legacySizes = { small: 'Küçük', medium: 'Orta', large: 'Büyük' };
const gradeOrder = [...grades.map(gradeLabel), 'Büyük', 'Orta', 'Küçük'];

export function stockSpeciesSeries(title: string, rows: TankStock[]) {
  const grouped = new Map<string, Map<string, StockGradeValue>>();
  for (const stock of rows) {
    if (stock.unknown || stock.quantity <= 0) continue;
    const name = stock.fishTypeName || 'Belirtilmemiş';
    const grade = gradeLabel(stock.grade) || legacySizes[stock.size || 'medium'];
    if (!grouped.has(name)) grouped.set(name, new Map());
    const group = grouped.get(name)!;
    if (!group.has(grade)) {
      group.set(grade, {
        name: grade,
        quantity: 0,
        saleValue: 0,
        productionQuantity: 0,
        unpricedQuantity: 0,
        prices: new Map(),
      });
    }
    const item = group.get(grade)!;
    item.quantity += stock.quantity;
    if (!includedInSaleValue(stock)) item.productionQuantity += stock.quantity;
    else if (
      typeof stock.estimatedPrice === 'number' &&
      Number.isFinite(stock.estimatedPrice) &&
      stock.estimatedPrice > 0
    ) {
      item.saleValue += stock.quantity * stock.estimatedPrice;
      item.prices.set(stock.estimatedPrice, (item.prices.get(stock.estimatedPrice) || 0) + stock.quantity);
    } else item.unpricedQuantity += stock.quantity;
  }
  const stockDetails = new Map<string, StockSpeciesValue>();
  for (const [name, items] of grouped) {
    const order = (grade: string) => {
      const index = gradeOrder.indexOf(grade);
      return index < 0 ? gradeOrder.length : index;
    };
    const details = [...items.values()].sort((a, b) => order(a.name) - order(b.name));
    stockDetails.set(name, {
      quantity: details.reduce((sum, x) => sum + x.quantity, 0),
      saleValue: details.reduce((sum, x) => sum + x.saleValue, 0),
      grades: details,
    });
  }
  const data = [...stockDetails]
    .map(([name, value]): [string, number] => [name, value.quantity])
    .sort((a, b) => b[1] - a[1]);
  return { title, data, currency: false, stockDetails };
}

