import { NextResponse } from 'next/server';
import { forgetProcessed, getDb, handle, listTransactions } from '@/lib/repo';

/** Reset sync: email yang belum punya transaksi (dilewati, atau transaksinya sudah dihapus) akan dibaca ulang. */
export function POST() {
  return handle(async () => {
    const { db } = await getDb();
    const keep = new Set((await listTransactions(db)).map(t => t.messageId).filter(Boolean));
    return NextResponse.json({ count: await forgetProcessed(db, keep) });
  });
}
