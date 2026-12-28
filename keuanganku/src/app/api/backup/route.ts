import { NextResponse } from 'next/server';
import { todayLocal } from '@/lib/format';
import {
  getDb, getSettingsPublic, handle, listBudgets, listCategories, listTransactions, readJson, replaceData, saveSettings,
} from '@/lib/repo';
import { BackupInput } from '@/lib/schemas';

/** Unduh backup JSON. Token Gmail dan API key tidak pernah ikut. */
export function GET() {
  return handle(async () => {
    const { db } = await getDb();
    const [transactions, categories, budgets, settings] = await Promise.all([
      listTransactions(db), listCategories(db), listBudgets(db), getSettingsPublic(db),
    ]);
    // `settings` disaring ulang oleh skema: petunjuk API key terbuang.
    const body = BackupInput.parse({ app: 'keuanganku', version: 1, transactions, categories, budgets, settings });
    return NextResponse.json({ ...body, exportedAt: new Date().toISOString() }, {
      headers: { 'Content-Disposition': `attachment; filename="keuanganku_backup_${todayLocal()}.json"` },
    });
  });
}

/** Pulihkan backup: mengganti transaksi, kategori, anggaran, dan pengaturan. Akun Gmail & API key tetap. */
export function POST(req: Request) {
  return handle(async () => {
    const { transactions, categories, budgets, settings } = BackupInput.parse(await readJson(req));
    const { db } = await getDb();
    await replaceData(db, { transactions, categories, budgets });
    await saveSettings(db, settings);
    return NextResponse.json({ transactions: transactions.length });
  });
}
