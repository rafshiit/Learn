import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE, unsealSession } from './lib/session-token';

/**
 * Penjaga semua halaman & API:
 * 1. Wajib sesi login yang valid (dan email ada di ALLOWED_EMAILS).
 * 2. Request yang mengubah data (POST/PUT/PATCH/DELETE) harus berasal dari origin yang sama (anti-CSRF).
 */
const PUBLIC = ['/login', '/api/auth/login', '/api/auth/callback'];

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const isApi = pathname.startsWith('/api/');

  if (isApi && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).host !== req.nextUrl.host) {
      return NextResponse.json({ error: 'Origin tidak diizinkan.' }, { status: 403 });
    }
  }

  if (PUBLIC.includes(pathname)) return NextResponse.next();

  const session = await unsealSession(req.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    if (isApi) return NextResponse.json({ error: 'Silakan login dulu.' }, { status: 401 });
    const url = req.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)'],
};
