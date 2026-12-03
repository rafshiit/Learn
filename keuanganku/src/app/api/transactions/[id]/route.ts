import { NextResponse } from 'next/server';
import { deleteTransactions, getDb, handle, HttpError, listTransactions, readJson, updateTransactions } from '@/lib/repo';
import { TxPatch } from '@/lib/schemas';

type Ctx = { params: Promise<{ id: string }> };

export function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const patch = TxPatch.parse(await readJson(req));
    const { db } = await getDb();
    const tx = (await listTransactions(db)).find(t => t.id === id);
    if (!tx) throw new HttpError(404, 'Transaksi tidak ditemukan.');
    const next = {
      ...tx,
      ...patch,
      ...(patch.date ? { date: new Date(patch.date).toISOString() } : {}),
      ...(patch.amount ? { amount: Math.round(patch.amount) } : {}),
    };
    await updateTransactions(db, [next]);
    return NextResponse.json(next);
  });
}

export function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const { db } = await getDb();
    if (!(await deleteTransactions(db, [id]))) throw new HttpError(404, 'Transaksi tidak ditemukan.');
    return NextResponse.json({ ok: true });
  });
}
