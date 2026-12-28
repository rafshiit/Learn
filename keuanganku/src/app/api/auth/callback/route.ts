import { NextResponse, type NextRequest } from 'next/server';
import { connection } from 'next/server';
import { env } from '@/lib/env';
import { decodeIdToken, exchangeCode } from '@/lib/google';
import { consumeState } from '@/lib/oauth-state';
import { connectGmail, getDb } from '@/lib/repo';
import { saveSession } from '@/lib/session';

export async function GET(req: NextRequest) {
  await connection();
  const origin = req.nextUrl.origin;
  const fail = (msg: string) => NextResponse.redirect(`${env.appUrl(origin)}/pengaturan?error=${encodeURIComponent(msg)}`);
  const p = req.nextUrl.searchParams;

  if (p.get('error')) return fail('Login dibatalkan.');
  if (!(await consumeState('login', p.get('state')))) return fail('Sesi login tidak valid, coba lagi.');

  try {
    const t = await exchangeCode(p.get('code') || '', origin, 'login');
    if (!t.id_token) return fail('Google tidak mengirim identitas akun.');
    const id = decodeIdToken(t.id_token);
    const email = (id.email || '').toLowerCase();

    if (!id.email_verified) return fail('Email Google belum terverifikasi.');
    if (!env.allowedEmails.includes(email)) return fail(`Akun ${email} tidak diizinkan masuk ke aplikasi ini.`);
    if (!t.refresh_token) return fail('Google tidak memberi izin offline. Coba login lagi.');
    if (!t.scope.includes('drive.file')) return fail('Izin akses Google Drive (file aplikasi) diperlukan untuk menyimpan data.');

    await saveSession({
      email, name: id.name || email, picture: id.picture || '',
      refreshToken: t.refresh_token, accessToken: t.access_token,
      expiresAt: Date.now() + t.expires_in * 1000, sheetId: '',
    });

    // Login tetap berhasil walau Gmail tidak ikut terhubung.
    let gmail = '';
    if (t.scope.includes('gmail.readonly')) {
      try { if (await connectGmail((await getDb()).db, email, t)) gmail = '&gmail=1'; }
      catch (e) { console.error('Gmail tidak ikut terhubung:', e); }
    }
    return NextResponse.redirect(`${env.appUrl(origin)}/pengaturan?login=${encodeURIComponent(email)}${gmail}`);
  } catch (e) {
    console.error(e);
    return fail(e instanceof Error ? e.message : 'Login gagal.');
  }
}
