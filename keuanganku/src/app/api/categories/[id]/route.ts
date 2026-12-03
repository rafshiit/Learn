import { NextResponse } from 'next/server';
import { deleteBudgets, deleteCategory, getDb, handle, HttpError, listBudgets, readJson, updateCategory } from '@/lib/repo';
import { CategoryInput } from '@/lib/schemas';

type Ctx = { params: Promise<{ id: string }> };

export function PATCH(req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const input = CategoryInput.parse(await readJson(req));
    const { db } = await getDb();
    if (!(await updateCategory(db, { id, ...input }))) throw new HttpError(404, 'Kategori tidak ditemukan.');
    return NextResponse.json({ id, ...input });
  });
}

/** Hapus kategori beserta anggarannya. Transaksi lama tetap ada (tampil sebagai "Tanpa kategori"). */
export function DELETE(_req: Request, { params }: Ctx) {
  return handle(async () => {
    const { id } = await params;
    const { db } = await getDb();
    if (!(await deleteCategory(db, id))) throw new HttpError(404, 'Kategori tidak ditemukan.');
    const budgets = (await listBudgets(db)).filter(b => b.categoryId === id).map(b => b.id);
    await deleteBudgets(db, budgets);
    return NextResponse.json({ ok: true });
  });
}
