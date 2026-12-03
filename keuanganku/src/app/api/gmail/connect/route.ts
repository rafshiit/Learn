import { NextResponse, type NextRequest } from 'next/server';
import { env } from '@/lib/env';
import { buildAuthUrl } from '@/lib/google';
import { createState } from '@/lib/oauth-state';
import { getDb, handle, listAccounts } from '@/lib/repo';
import { MAX_GMAIL_ACCOUNTS } from '@/lib/types';

/** Mulai alur OAuth gmail.readonly untuk akun Gmail (terpisah dari login aplikasi). */
export function GET(req: NextRequest) {
  return handle(async () => {
    const { db } = await getDb();
    const accounts = await listAccounts(db);
    const reconnect = req.nextUrl.searchParams.get('reconnect') || '';
    const existing = accounts.find(a => a.id === reconnect);

    if (!existing && accounts.length >= MAX_GMAIL_ACCOUNTS) {
      return NextResponse.redirect(`${env.appUrl(req.nextUrl.origin)}/pengaturan?error=${encodeURIComponent(
        `Maksimal ${MAX_GMAIL_ACCOUNTS} akun Gmail. Putuskan salah satu dulu.`)}`);
    }
    const state = await createState('gmail');
    return NextResponse.redirect(buildAuthUrl(req.nextUrl.origin, 'gmail', state, existing?.email));
  });
}
