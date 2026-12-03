import { NextResponse } from 'next/server';
import { deleteTransactions, getDb, handle, listTransactions, readJson, updateTransactions } from '@/lib/repo';
import { BulkInput } from '@/lib/schemas';

/** Setujui / abaikan / hapus banyak transaksi sekaligus (dipakai di tab Perlu Konfirmasi). */
export function POST(req: Request) {
  return handle(async () => {
    const { ids, action } = BulkInput.parse(await readJson(req));
    const { db } = await getDb();
    if (action === 'delete') {
      return NextResponse.json({ count: await deleteTransactions(db, ids) });
    }
    const want = new Set(ids);
    const status = action === 'approve' ? 'approved' : 'ignored';
    const changed = (await listTransactions(db)).filter(t => want.has(t.id)).map(t => ({ ...t, status: status as typeof t.status }));
    return NextResponse.json({ count: await updateTransactions(db, changed) });
  });
}
