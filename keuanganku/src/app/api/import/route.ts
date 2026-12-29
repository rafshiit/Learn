import { NextResponse } from 'next/server';
import { randomId } from '@/lib/crypto';
import { DEFAULT_SETTINGS } from '@/lib/defaults';
import {
  addCategories, addTransactions, getDb, getSettingsRaw, handle, listBudgets, listCategories, listTransactions, readJson, saveSettings, upsertBudgets,
} from '@/lib/repo';
import { BackupInput } from '@/lib/schemas';
import type { Settings } from '@/lib/types';

const CARRY = ['nickname', 'monthlyBudget', 'dailyBudget', 'payday', 'openingBalance'] as const;

/**
 * Gabungkan data dari perangkat (mode tanpa login) ke Sheet. Yang sudah ada di Sheet tidak pernah ditimpa,
 * dan aman diulang: transaksi dikenali dari id, kategori dari jenis + nama.
 */
export function POST(req: Request) {
  return handle(async () => {
    const input = BackupInput.parse(await readJson(req));
    const { db } = await getDb();
    const [cats, txs, budgets, settings] = await Promise.all([listCategories(db), listTransactions(db), listBudgets(db), getSettingsRaw(db)]);

    const nameKey = (c: { type: string; name: string }) => `${c.type}:${c.name.trim().toLowerCase()}`;
    const byName = new Map(cats.map(c => [nameKey(c), c.id]));
    const fresh = input.categories.filter(c => !byName.has(nameKey(c)));
    const catId = new Map(input.categories.map(c => [c.id, byName.get(nameKey(c)) || c.id]));
    await addCategories(db, fresh);

    const known = new Set(txs.map(t => t.id));
    const added = input.transactions.filter(t => !known.has(t.id)).map(t => ({ ...t, categoryId: catId.get(t.categoryId) || '' }));
    await addTransactions(db, added);

    const budgeted = new Set(budgets.map(b => b.categoryId));
    await upsertBudgets(db, input.budgets.flatMap(b => {
      const categoryId = catId.get(b.categoryId);
      return categoryId && !budgeted.has(categoryId) ? [{ id: randomId(), categoryId, amount: b.amount }] : [];
    }));

    const patch: Partial<Settings> = {};
    for (const k of CARRY) {
      const v = input.settings[k];
      if (v !== undefined && v !== DEFAULT_SETTINGS[k] && settings[k] === DEFAULT_SETTINGS[k]) Object.assign(patch, { [k]: v });
    }
    if (input.settings.fixedCategoryIds && !settings.fixedCategoryIds) {
      patch.fixedCategoryIds = input.settings.fixedCategoryIds.flatMap(id => catId.get(id) || []);
    }
    if (!settings.goals.length && input.settings.goals?.length) patch.goals = input.settings.goals;
    if (!settings.bills.length && input.settings.bills?.length) {
      patch.bills = input.settings.bills.map(b => ({ ...b, categoryId: catId.get(b.categoryId) || '' }));
    }
    await saveSettings(db, patch);
    return NextResponse.json({ transactions: added.length });
  });
}
