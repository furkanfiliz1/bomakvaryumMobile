import type { SaleFormData, SaleItem } from '../types/sale';
import type { Tank, TankStock } from '../types/tank';
import type { Customer } from '../types/customer';
import { locationName, resolveSection, saleAmounts } from './partitions';
import { calendarDay } from './reportPeriod';

export type CartInputs = { quantity: number; gift: number; unitPrice: number };
export type CartLine = Required<
  Pick<
    SaleItem,
    | 'stockId'
    | 'tankId'
    | 'tankName'
    | 'sectionId'
    | 'grade'
    | 'fishId'
    | 'fishName'
    | 'categoryName'
    | 'size'
    | 'unitCost'
  >
> &
  CartInputs & { id: string; estimated: boolean; inventoryId?: string; legacyStock?: boolean };
export type PendingSale = { id: string; data: Omit<SaleFormData, 'date'> & { date: string } };
export type SaleCartDraft = {
  lines: CartLine[];
  customerId: string;
  date: string;
  discount: string;
  notes: string;
  pending?: PendingSale;
};
export const emptyCart = (): SaleCartDraft => ({
  lines: [],
  customerId: '',
  date: calendarDay(new Date()),
  discount: '',
  notes: '',
});

export function restoreCart(raw: string | null): SaleCartDraft {
  try {
    const draft = JSON.parse(raw || 'null') as SaleCartDraft | null;
    if (
      draft &&
      Array.isArray(draft.lines) &&
      draft.lines.every((line) => line && typeof line.id === 'string' && typeof line.stockId === 'string') &&
      typeof draft.customerId === 'string' &&
      typeof draft.date === 'string' &&
      typeof draft.discount === 'string' &&
      typeof draft.notes === 'string' &&
      (!draft.pending ||
        (typeof draft.pending.id === 'string' &&
          Array.isArray(draft.pending.data?.items) &&
          typeof draft.pending.data.date === 'string'))
    )
      return draft;
  } catch {
    /* Invalid local draft is ignored. */
  }
  return emptyCart();
}
export const cartReserved = (lines: CartLine[], stockId: string, exceptId?: string) =>
  lines
    .filter((line) => line.stockId === stockId && line.id !== exceptId)
    .reduce((sum, line) => sum + line.quantity + line.gift, 0);

export function cartStockAvailable(stock: TankStock, tanks: Tank[], legacy = false) {
  const tank = tanks.find((t) => t.id === stock.tankId);
  return (
    !!stock.id &&
    !!tank &&
    (legacy
      ? !!tank.legacyOpen && !!tank.archived && !tank.inventoryId && !stock.inventoryId
      : tank.isActive && !tank.archived && tank.inventoryId === stock.inventoryId) &&
    !!resolveSection(tank, stock.sectionId || 'main') &&
    !stock.unknown &&
    stock.quantity > 0
  );
}
export function makeCartLine(stock: TankStock, tank: Tank, inputs: CartInputs, id: string, legacy = false): CartLine {
  if (!cartStockAvailable(stock, [tank], legacy)) throw Error('Stok satış için uygun değil.');
  saleAmounts(inputs.quantity, inputs.gift, inputs.unitPrice, Number(stock.unitCost || 0));
  return {
    id,
    stockId: stock.id!,
    tankId: stock.tankId,
    tankName: locationName(tank, stock.sectionId),
    sectionId: stock.sectionId || 'main',
    grade: stock.grade || '',
    fishId: stock.fishTypeId,
    fishName: stock.fishTypeName || '',
    categoryName: stock.categoryName || '',
    size: stock.size || 'medium',
    unitCost: Number(stock.unitCost || 0),
    estimated: !!stock.estimated,
    ...(stock.inventoryId ? { inventoryId: stock.inventoryId } : {}),
    ...(legacy ? { legacyStock: true } : {}),
    ...inputs,
  };
}
export function lineProblem(line: CartLine, lines: CartLine[], stocks: TankStock[], tanks: Tank[]): string {
  const stock = stocks.find((s) => s.id === line.stockId);
  if (!stock || !cartStockAvailable(stock, tanks, !!line.legacyStock))
    return 'Stok artık satışa uygun değil. Kalemi kaldırıp yeniden seçin.';
  if (
    stock.tankId !== line.tankId ||
    stock.fishTypeId !== line.fishId ||
    (stock.sectionId || 'main') !== line.sectionId ||
    (stock.grade || '') !== line.grade ||
    (stock.size || 'medium') !== line.size ||
    (stock.inventoryId || undefined) !== line.inventoryId ||
    Number(stock.unitCost || 0) !== line.unitCost ||
    !!stock.estimated !== line.estimated
  )
    return 'Stok bilgisi değişti. Kalemi kaldırıp yeniden seçin.';
  try {
    const amounts = saleAmounts(line.quantity, line.gift, line.unitPrice, line.unitCost);
    if (!Number.isFinite(amounts.total) || !Number.isFinite(amounts.profit)) return 'Geçersiz fiyat veya miktar.';
  } catch {
    return 'Geçersiz fiyat veya miktar.';
  }
  if (cartReserved(lines, line.stockId) > stock.quantity) return 'Sepetteki toplam adet ve hediye mevcut stoku aşıyor.';
  return '';
}
export function appendLegacyCartLine(
  draft: SaleCartDraft,
  stock: TankStock,
  tank: Tank,
  inputs: CartInputs,
  id: string,
) {
  if (draft.pending) throw Error('Önce bekleyen satış işlemini tamamlayın.');
  if (draft.lines.some((line) => !line.legacyStock)) throw Error('Önce güncel stok sepetini tamamlayın veya boşaltın.');
  const line = makeCartLine(stock, tank, inputs, id, true);
  const lines = [...draft.lines, line];
  const problem = lineProblem(line, lines, [stock], [tank]);
  if (problem) throw Error(problem);
  return { ...draft, lines };
}
export function cartTotals(lines: CartLine[], discount = 0) {
  const subtotal =
    Math.round(lines.reduce((sum, line) => sum + Math.round(line.quantity * line.unitPrice * 100) / 100, 0) * 100) /
    100;
  return {
    subtotal,
    total: Math.round((subtotal - discount) * 100) / 100,
    quantity: lines.reduce((sum, line) => sum + line.quantity, 0),
    gift: lines.reduce((sum, line) => sum + line.gift, 0),
  };
}
export function buildCartSale(
  draft: SaleCartDraft,
  stocks: TankStock[],
  tanks: Tank[],
  customers: Customer[],
): SaleFormData {
  const customer = customers.find((c) => c.id === draft.customerId);
  if (!customer?.id) throw Error('Müşteri seçimi zorunludur.');
  if (!draft.lines.length) throw Error('Sepete en az bir balık grubu ekleyin.');
  if (draft.lines.some((l) => !!l.legacyStock !== !!draft.lines[0].legacyStock))
    throw Error('Eski ve güncel stok satışlarını ayrı kaydedin.');
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(draft.date) ||
    !Number.isFinite(Date.parse(draft.date)) ||
    new Date(draft.date).toISOString().slice(0, 10) !== draft.date
  )
    throw Error('Geçerli bir satış tarihi girin.');
  const discount = Number(draft.discount || 0);
  const totals = cartTotals(draft.lines, discount);
  if (!Number.isFinite(totals.subtotal) || !Number.isFinite(discount) || discount < 0 || discount > totals.subtotal)
    throw Error('İndirim satış tutarını aşamaz ve negatif olamaz.');
  const items = draft.lines.map((line): SaleItem => {
    const problem = lineProblem(line, draft.lines, stocks, tanks);
    if (problem) throw Error(line.tankName + ' · ' + line.fishName + ': ' + problem);
    const stock = stocks.find((s) => s.id === line.stockId)!;
    const tank = tanks.find((t) => t.id === line.tankId)!;
    return {
      ...(line.legacyStock ? { legacyStock: true } : {}),
      stockId: line.stockId,
      tankId: line.tankId,
      tankName: locationName(tank, line.sectionId),
      sectionId: line.sectionId,
      grade: line.grade,
      fishId: line.fishId,
      fishName: stock.fishTypeName || line.fishName,
      categoryName: stock.categoryName || line.categoryName,
      size: line.size,
      unitCost: line.unitCost,
      quantity: line.quantity,
      gift: line.gift,
      unitPrice: line.unitPrice,
      mortality: 0,
      ...saleAmounts(line.quantity, line.gift, line.unitPrice, line.unitCost),
    };
  });
  return {
    customerId: customer.id,
    customerName: customer.name,
    date: new Date(draft.date),
    items,
    subtotal: totals.subtotal,
    discount,
    total: totals.total,
    notes: draft.notes,
  };
}

