import 'server-only';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, SESSION_MAX_AGE, sealSession, unsealSession, type Session } from './session-token';

/**
 * Sesi LOGIN APLIKASI. Disimpan terenkripsi (JWE) di cookie httpOnly.
 * Sengaja TERPISAH dari token akun Gmail yang terhubung (disimpan terenkripsi di Sheet),
 * jadi menghubungkan akun Gmail ke-2 tidak menimpa/mengeluarkan sesi ini.
 */
export type { Session };

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return unsealSession(store.get(SESSION_COOKIE)?.value);
}

export async function saveSession(s: Session): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, await sealSession(s), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}
