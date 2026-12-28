import { NextResponse } from 'next/server';
import { countMatches } from '@/lib/gmail';
import { parseWithAi } from '@/lib/parser';
import { getAiApiKey, getDb, getSettingsRaw, handle, listAccounts, listCategories } from '@/lib/repo';

const SAMPLE = {
  subject: 'Pembayaran berhasil', from: 'noreply@bank.example', date: '',
  body: 'Pembayaran QRIS sebesar Rp25.000 ke Kopi Contoh berhasil.',
};

/** Uji koneksi tanpa mencatat apa pun: akses tiap Gmail + parser AI (kalau aktif). */
export function POST() {
  return handle(async () => {
    const { db } = await getDb();
    const [accounts, settings, categories, apiKey] = await Promise.all([
      listAccounts(db), getSettingsRaw(db), listCategories(db), getAiApiKey(db),
    ]);
    const results: { name: string; ok: boolean; message: string }[] = [];
    const run = async (name: string, fn: () => Promise<string>) => {
      try { results.push({ name, ok: true, message: await fn() }); }
      catch (e) { results.push({ name, ok: false, message: e instanceof Error ? e.message : 'Gagal.' }); }
    };
    // Berurutan: refresh token bisa menulis ke tab yang sama.
    for (const acc of accounts) {
      await run(acc.email, async () => {
        const { count, more } = await countMatches(db, acc, settings);
        return `terhubung, ${count}${more ? '+' : ''} email cocok dengan aturan`;
      });
    }
    if (settings.aiProvider !== 'none') {
      await run('Parser AI', async () => {
        if (!apiKey) throw new Error('API key belum diisi.');
        const p = await parseWithAi(settings.aiProvider as 'gemini' | 'openai', apiKey, settings.aiModel, SAMPLE, categories);
        if (p.amount !== 25000) throw new Error('AI menjawab, tetapi nominal contoh salah dibaca.');
        return 'berfungsi';
      });
    }
    return NextResponse.json({ results });
  });
}
