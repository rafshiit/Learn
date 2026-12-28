import 'server-only';
import { env } from './env';

/** Helper Google OAuth 2.0 & REST API (tanpa library googleapis yang besar). */

export const LOGIN_SCOPES = [
  'openid', 'email', 'profile',
  // Hanya file yang DIBUAT aplikasi ini (Sheet database), bukan seluruh Drive.
  'https://www.googleapis.com/auth/drive.file',
  // Sekalian menghubungkan Gmail akun ini; boleh tidak dicentang di layar izin Google.
  'https://www.googleapis.com/auth/gmail.readonly',
];

export const GMAIL_SCOPES = ['openid', 'email', 'https://www.googleapis.com/auth/gmail.readonly'];

export type OAuthKind = 'login' | 'gmail';

export function redirectUri(origin: string, kind: OAuthKind): string {
  return `${env.appUrl(origin)}/api/${kind === 'login' ? 'auth' : 'gmail'}/callback`;
}

export function buildAuthUrl(origin: string, kind: OAuthKind, state: string, loginHint?: string): string {
  const p = new URLSearchParams({
    client_id: env.googleClientId,
    redirect_uri: redirectUri(origin, kind),
    response_type: 'code',
    scope: (kind === 'login' ? LOGIN_SCOPES : GMAIL_SCOPES).join(' '),
    access_type: 'offline',
    include_granted_scopes: 'false',
    // select_account: selalu tampilkan pemilih akun → bisa menghubungkan akun Gmail ke-2.
    prompt: 'consent select_account',
    state,
  });
  if (loginHint) p.set('login_hint', loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  id_token?: string;
  scope: string;
}

export class GoogleAuthError extends Error {
  constructor(message: string, public readonly revoked: boolean) { super(message); }
}

async function tokenRequest(body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env.googleClientId, client_secret: env.googleClientSecret, ...body }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new GoogleAuthError(data.error_description || data.error || 'Gagal meminta token Google.', data.error === 'invalid_grant');
  }
  return data;
}

export function exchangeCode(code: string, origin: string, kind: OAuthKind) {
  return tokenRequest({ code, grant_type: 'authorization_code', redirect_uri: redirectUri(origin, kind) });
}

export function refreshAccessToken(refreshToken: string) {
  return tokenRequest({ refresh_token: refreshToken, grant_type: 'refresh_token' });
}

export async function revokeToken(token: string): Promise<void> {
  await fetch('https://oauth2.googleapis.com/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ token }),
  }).catch(() => undefined);
}

/** id_token didapat langsung dari endpoint token Google lewat TLS, jadi payload-nya dapat dipercaya. */
export function decodeIdToken(idToken: string): { email: string; email_verified?: boolean; name?: string; picture?: string } {
  const payload = idToken.split('.')[1];
  return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
}

export class GoogleApiError extends Error {
  constructor(message: string, public readonly status: number) { super(message); }
}

export async function gfetch<T = unknown>(url: string, accessToken: string, init: RequestInit = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      ...init,
      headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
      cache: 'no-store',
    });
    // Kuota per menit habis → tunggu sebentar lalu coba lagi (maks. 3x).
    if (res.status === 429 && attempt < 3) {
      const retryAfter = Number(res.headers.get('retry-after')) * 1000;
      await new Promise(r => setTimeout(r, Math.min(retryAfter || 2000 * 2 ** attempt, 15_000)));
      continue;
    }
    if (!res.ok) {
      let msg = `Google API ${res.status}`;
      try { const j = await res.json(); msg = j.error?.message || msg; } catch { /* abaikan */ }
      if (res.status === 429) msg = 'Batas akses Google Sheets per menit tercapai. Tunggu ±1 menit lalu muat ulang.';
      throw new GoogleApiError(msg, res.status);
    }
    return (res.status === 204 ? undefined : await res.json()) as T;
  }
}
