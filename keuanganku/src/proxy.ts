import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, unsealSession } from './lib/session-token';

/**
 * Penjaga API. Halaman boleh dibuka siapa saja (tanpa login, data ada di browser masing-masing);
 * data di Google Sheet hanya keluar lewat API ini:
 * 1. Wajib sesi login yang valid (dan email ada di ALLOWED_EMAILS).
 * 2. Request yang mengubah data (POST/PUT/PATCH/DELETE) harus berasal dari origin yang sama (anti-CSRF).
 */
// Callback Gmail memeriksa sesinya sendiri, supaya bisa mengarahkan ke Pengaturan alih-alih menampilkan JSON.
const PUBLIC = ['/api/auth/login', '/api/auth/callback', '/api/gmail/callback'];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== req.nextUrl.host) {
      return NextResponse.json({ error: 'Origin tidak diizinkan.' }, { status: 403 });
    }
  }

  if (PUBLIC.includes(pathname)) return NextResponse.next();

  if (!(await unsealSession(req.cookies.get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: 'Silakan login dulu.' }, { status: 401 });
  }
  return NextResponse.next();
}

export const config = { matcher: ['/api/:path*'] };
