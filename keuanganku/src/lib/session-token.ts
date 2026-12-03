import { EncryptJWT, jwtDecrypt } from 'jose';
import { env } from './env';

/** Enkripsi/dekripsi isi cookie sesi (JWE dir + A256GCM). Dipakai oleh session.ts dan proxy.ts. */

export interface Session {
  email: string;
  name: string;
  picture: string;
  refreshToken: string; // akun login → akses Google Sheet database (drive.file)
  accessToken: string;
  expiresAt: number; // epoch ms
  sheetId: string;
}

export const SESSION_COOKIE = 'kk_session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 hari

let keyCache: Uint8Array | null = null;
async function key(): Promise<Uint8Array> {
  if (!keyCache) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(env.sessionSecret));
    keyCache = new Uint8Array(digest);
  }
  return keyCache;
}

export async function sealSession(s: Session): Promise<string> {
  return new EncryptJWT({ ...s })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .encrypt(await key());
}

export async function unsealSession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtDecrypt(token, await key());
    if (typeof payload.email !== 'string' || typeof payload.refreshToken !== 'string') return null;
    if (!env.allowedEmails.includes(payload.email.toLowerCase())) return null;
    return payload as unknown as Session;
  } catch {
    return null;
  }
}
