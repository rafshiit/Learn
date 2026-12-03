import { NextResponse } from 'next/server';
import { z } from 'zod';
import { AccountExpiredError, syncAccount, type SyncResult } from '@/lib/gmail';
import {
  getAiApiKey, getDb, getSettingsRaw, handle, listAccounts, listCategories, processedMessageIds, readJson, saveAccount,
} from '@/lib/repo';

const Body = z.object({ accountId: z.string().optional() });

export function POST(req: Request) {
  return handle(async () => {
    const { accountId } = Body.parse(await readJson(req).catch(() => ({})));
    const { db } = await getDb();
    const [accounts, settings, categories, processed, apiKey] = await Promise.all([
      listAccounts(db), getSettingsRaw(db), listCategories(db), processedMessageIds(db), getAiApiKey(db),
    ]);
    const targets = accountId ? accounts.filter(a => a.id === accountId) : accounts;
    if (!targets.length) return NextResponse.json({ error: 'Belum ada akun Gmail yang terhubung.' }, { status: 400 });

    const results: SyncResult[] = [];
    for (const acc of targets) {
      try {
        results.push(await syncAccount(db, acc, { settings, categories, processed, apiKey }));
      } catch (e) {
        const error = e instanceof Error ? e.message : 'Sinkronisasi gagal.';
        if (!(e instanceof AccountExpiredError)) {
          acc.status = 'error';
          acc.lastError = error;
          await saveAccount(db, acc).catch(() => undefined);
        }
        results.push({ accountId: acc.id, email: acc.email, added: 0, skipped: 0, remaining: 0, error });
      }
    }
    return NextResponse.json({ results });
  });
}
