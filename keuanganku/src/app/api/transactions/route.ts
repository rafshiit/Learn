import { NextResponse } from 'next/server';
import { randomId } from '@/lib/crypto';
import { addTransactions, getDb, handle, readJson } from '@/lib/repo';
import { TxCreate } from '@/lib/schemas';
import type { Transaction } from '@/lib/types';

/** Tambah transaksi manual (langsung disetujui). */
export function POST(req: Request) {
  return handle(async () => {
    const input = TxCreate.parse(await readJson(req));
    const { db } = await getDb();
    const tx: Transaction = {
      id: randomId(),
      date: new Date(input.date).toISOString(),
      type: input.type,
      amount: Math.round(input.amount),
      categoryId: input.categoryId,
      description: input.description,
      merchant: input.merchant,
      source: 'manual',
      sourceEmail: '',
      status: 'approved',
      messageId: input.billRef || '',
      subject: '',
      parser: 'manual',
      createdAt: new Date().toISOString(),
    };
    await addTransactions(db, [tx]);
    return NextResponse.json(tx, { status: 201 });
  });
}
