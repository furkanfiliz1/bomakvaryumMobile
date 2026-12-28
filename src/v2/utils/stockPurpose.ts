import type { StockPurpose, TankStock } from '../types/tank';

export const purposeLabels: Record<StockPurpose, string> = {
  sale: 'Satışa ayrılan stok',
  breeding: 'Üretimde tutulacak damızlık',
};
export function stockPurpose(stock: { purpose?: StockPurpose }): StockPurpose {
  return stock.purpose === 'breeding' ? 'breeding' : 'sale';
}
export function validPurpose(value: unknown): StockPurpose {
  if (value !== 'sale' && value !== 'breeding') throw Error('Geçerli bir kullanım amacı seçin.');
  return value;
}
export function includedInSaleValue(stock: { purpose?: StockPurpose }) {
  return stockPurpose(stock) === 'sale';
}
export function estimatedSaleValue(stock: Pick<TankStock, 'purpose' | 'quantity' | 'estimatedPrice' | 'unknown'>) {
  return includedInSaleValue(stock) && !stock.unknown ? stock.quantity * (stock.estimatedPrice || 0) : 0;
}

// Price estimates remain separate by count certainty. Unknown counts and production stock have no sale valuation.
export function saleValueRowsByCount<
  T extends Pick<TankStock, 'purpose' | 'quantity' | 'estimatedPrice' | 'unknown' | 'estimated'>,
>(stocks: T[]) {
  const pricedRows = stocks.filter((stock) => estimatedSaleValue(stock) > 0);
  return {
    exact: pricedRows.filter((stock) => !stock.estimated),
    estimated: pricedRows.filter((stock) => !!stock.estimated),
  };
}

