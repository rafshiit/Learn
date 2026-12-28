import { NextResponse } from 'next/server';
import { getDb, handle, listCategories, replaceData } from '@/lib/repo';
import { sampleTransactions } from '@/lib/sample';

/** Ganti semua transaksi dengan data contoh 6 bulan. */
export function POST() {
  return handle(async () => {
    const { db } = await getDb();
    const transactions = sampleTransactions(await listCategories(db));
    await replaceData(db, { transactions });
    return NextResponse.json({ transactions: transactions.length });
  });
}
