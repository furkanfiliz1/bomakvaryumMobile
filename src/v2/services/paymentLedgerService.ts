import { collection, doc, getDocs, query, where, runTransaction, Timestamp, DocumentData } from 'firebase/firestore';
import { db } from '../config/firebase';

type Kind = 'collections' | 'purchase_payments';
const SHOP = 'CEUQM60I32jmou5sA4rU';
const spec = {
  collections: {
    parent: 'sales',
    link: 'saleId',
    amount: 'collectedAmount',
    total: 'total',
    savedTotal: 'saleTotal',
    type: 'income',
  },
  purchase_payments: {
    parent: 'purchases',
    link: 'purchaseId',
    amount: 'paidAmount',
    total: 'totalCostWithShipping',
    savedTotal: 'purchaseTotal',
    type: 'expense',
  },
} as const;
const cents = (n: unknown) => Math.round(Number(n) * 100);

export async function addLedgerPayment(kind: Kind, data: DocumentData, operationId?: string) {
  const s = spec[kind];
  const id = data[s.link];
  const amount = cents(data[s.amount]);
  if (
    !id ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !(data.date instanceof Date) ||
    !Number.isFinite(data.date.getTime())
  )
    throw Error('Geçerli bir belge, tarih ve pozitif tutar gerekli.');
  const parent = doc(db, s.parent, id);
  const payment = operationId ? doc(db, kind, operationId) : doc(collection(db, kind));
  const cash = doc(db, 'cash_transactions', kind + '-' + payment.id);
  await runTransaction(db, async (tx) => {
    const record = (await tx.get(parent)).data();
    const existing = await tx.get(payment);
    if (existing.exists()) return;
    if (!record) throw Error('Bağlı belge bulunamadı.');
    // Read the parent first. All new payments and document edits touch this
    // document, so concurrent writes force a Firestore transaction retry.
    const previous = await getDocs(query(collection(db, kind), where(s.link, '==', id)));
    const paid = previous.docs.reduce((sum, p) => sum + cents(p.data()[s.amount]), 0);
    const total = cents(record[s.total]);
    if (!Number.isSafeInteger(total) || !Number.isSafeInteger(paid) || amount + paid > total)
      throw Error('Tutar kalan bakiyeyi aşıyor.');
    if (kind === 'collections' && record.customerId !== data.customerId)
      throw Error('Satış müşterisi değişti. Tekrar seçin.');
    if (kind === 'purchase_payments' && (record.supplierId || '') !== (data.supplierId || ''))
      throw Error('Alış tedarikçisi değişti. Tekrar seçin.');
    const now = Timestamp.now();
    const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
    tx.set(payment, {
      ...clean,
      [s.amount]: amount / 100,
      [s.savedTotal]: total / 100,
      date: Timestamp.fromDate(data.date),
      createdAt: now,
      linkedCash: true,
    });
    tx.set(cash, {
      userId: SHOP,
      username: 'Dükkan',
      amount: amount / 100,
      type: s.type,
      createdAt: now,
      paymentKind: kind,
      paymentId: payment.id,
      description:
        kind === 'collections'
          ? (record.customerName || data.customerName) + ' - Satış Tahsilatı'
          : data.supplierName + ' - Satın Alım Ödemesi',
    });
    tx.update(parent, { paymentRevision: Number(record.paymentRevision || 0) + 1 });
  });
}

export async function deleteLedgerCollection(id: string) {
  const payment = doc(db, 'collections', id);
  await runTransaction(db, async (tx) => {
    const record = (await tx.get(payment)).data();
    if (!record) return;
    const parent = doc(db, 'sales', record.saleId);
    const sale = (await tx.get(parent)).data();
    const cash = doc(db, 'cash_transactions', 'collections-' + id);
    if (record.linkedCash) tx.delete(cash);
    else {
      // Historical payments have no deterministic cash link. Preserve the
      // original entry and write one compensating entry on cancellation.
      tx.set(doc(db, 'cash_transactions', 'collection-reversal-' + id), {
        userId: SHOP,
        username: 'Dükkan',
        amount: Number(record.collectedAmount),
        type: 'expense',
        createdAt: Timestamp.now(),
        paymentKind: 'collection-reversal',
        paymentId: id,
        description: record.customerName + ' - Tahsilat İptali',
      });
    }
    if (sale) tx.update(parent, { paymentRevision: Number(sale.paymentRevision || 0) + 1 });
    tx.delete(payment);
  });
}
