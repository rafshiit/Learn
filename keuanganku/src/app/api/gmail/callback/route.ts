import { NextResponse, type NextRequest } from 'next/server';
import { connection } from 'next/server';
import { encrypt, randomId } from '@/lib/crypto';
import { env } from '@/lib/env';
import { decodeIdToken, exchangeCode } from '@/lib/google';
import { consumeState } from '@/lib/oauth-state';
import { getDb, HttpError, listAccounts, saveAccount, type ConnectedAccount } from '@/lib/repo';
import { MAX_GMAIL_ACCOUNTS } from '@/lib/types';

export async function GET(req: NextRequest) {
  await connection();
  const base = `${env.appUrl(req.nextUrl.origin)}/pengaturan`;
  const go = (key: 'connected' | 'error', msg: string) => NextResponse.redirect(`${base}?${key}=${encodeURIComponent(msg)}`);
  const p = req.nextUrl.searchParams;

  if (p.get('error')) return go('error', 'Koneksi Gmail dibatalkan.');
  if (!(await consumeState('gmail', p.get('state')))) return go('error', 'Sesi koneksi tidak valid, coba lagi.');

  try {
    // Sesi login aplikasi tetap dipakai apa adanya — token Gmail TIDAK disimpan di sesi.
    const { db } = await getDb();
    const t = await exchangeCode(p.get('code') || '', req.nextUrl.origin, 'gmail');
    if (!t.scope.includes('gmail.readonly')) return go('error', 'Izin "Lihat email" (gmail.readonly) wajib dicentang.');
    if (!t.refresh_token) return go('error', 'Google tidak memberi refresh token. Coba hubungkan lagi.');
    if (!t.id_token) return go('error', 'Google tidak mengirim alamat email akun.');
    const email = decodeIdToken(t.id_token).email.toLowerCase();

    const accounts = await listAccounts(db);
    const existing = accounts.find(a => a.email === email);
    if (!existing && accounts.length >= MAX_GMAIL_ACCOUNTS) {
      return go('error', `Maksimal ${MAX_GMAIL_ACCOUNTS} akun Gmail.`);
    }

    const acc: ConnectedAccount = {
      id: existing?.id || randomId(),
      email,
      refreshToken: await encrypt(t.refresh_token),
      accessToken: await encrypt(t.access_token),
      expiresAt: Date.now() + t.expires_in * 1000,
      status: 'active',
      lastSync: existing?.lastSync || '',
      connectedAt: existing?.connectedAt || new Date().toISOString(),
      lastError: '',
    };
    await saveAccount(db, acc);
    return go('connected', email);
  } catch (e) {
    if (e instanceof HttpError && e.status === 401) {
      return NextResponse.redirect(`${env.appUrl(req.nextUrl.origin)}/login`);
    }
    console.error(e);
    return go('error', e instanceof Error ? e.message : 'Gagal menghubungkan Gmail.');
  }
}
