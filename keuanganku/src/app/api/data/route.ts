import { NextResponse } from 'next/server';
import {
  getDb, getSettingsPublic, handle, listAccounts, listBudgets, listCategories, listTransactions, replaceData, toPublic,
} from '@/lib/repo';
import { sheetUrl } from '@/lib/sheets';

/** Semua data yang dibutuhkan UI dalam satu panggilan. */
export function GET() {
  return handle(async () => {
    const { db, session } = await getDb();
    const [transactions, categories, budgets, accounts, settings] = await Promise.all([
      listTransactions(db), listCategories(db), listBudgets(db), listAccounts(db), getSettingsPublic(db),
    ]);
    return NextResponse.json({
      me: { email: session.email, name: session.name, picture: session.picture, sheetUrl: sheetUrl(db.sheetId) },
      transactions, categories, budgets, settings,
      accounts: accounts.map(toPublic),
    });
  });
}

/** Hapus semua transaksi & anggaran. Kategori, akun Gmail, dan pengaturan tetap. */
export function DELETE() {
  return handle(async () => {
    const { db } = await getDb();
    await replaceData(db, { transactions: [], budgets: [] });
    return NextResponse.json({ ok: true });
  });
}
