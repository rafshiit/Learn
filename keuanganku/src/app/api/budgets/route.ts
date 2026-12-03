import { NextResponse } from 'next/server';
import { randomId } from '@/lib/crypto';
import { deleteBudgets, getDb, handle, listBudgets, readJson, upsertBudget } from '@/lib/repo';
import { BudgetInput } from '@/lib/schemas';

/** Atur batas anggaran bulanan satu kategori. amount = 0 → hapus anggaran. */
export function PUT(req: Request) {
  return handle(async () => {
    const { categoryId, amount } = BudgetInput.parse(await readJson(req));
    const { db } = await getDb();
    const existing = (await listBudgets(db)).find(b => b.categoryId === categoryId);
    if (amount === 0) {
      if (existing) await deleteBudgets(db, [existing.id]);
      return NextResponse.json({ ok: true });
    }
    const budget = { id: existing?.id || randomId(), categoryId, amount: Math.round(amount) };
    await upsertBudget(db, budget);
    return NextResponse.json(budget);
  });
}
