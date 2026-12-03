import 'server-only';
import { env } from './env';

/**
 * Enkripsi AES-256-GCM untuk data rahasia yang disimpan di Google Sheet
 * (refresh token Gmail, API key AI). Format: "v1.<iv base64url>.<ciphertext base64url>".
 */

let keyPromise: Promise<CryptoKey> | null = null;

function getKey(): Promise<CryptoKey> {
  if (!keyPromise) {
    const raw = Buffer.from(env.encryptionKey, 'base64');
    if (raw.length !== 32) throw new Error('ENCRYPTION_KEY harus 32 byte dalam format base64.');
    keyPromise = crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  }
  return keyPromise;
}

export async function encrypt(plain: string): Promise<string> {
  if (!plain) return '';
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await getKey(), new TextEncoder().encode(plain));
  return `v1.${Buffer.from(iv).toString('base64url')}.${Buffer.from(ct).toString('base64url')}`;
}

export async function decrypt(enc: string): Promise<string> {
  if (!enc) return '';
  const [v, iv, ct] = enc.split('.');
  if (v !== 'v1' || !iv || !ct) throw new Error('Format data terenkripsi tidak dikenal.');
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: Buffer.from(iv, 'base64url') }, await getKey(), Buffer.from(ct, 'base64url'));
  return new TextDecoder().decode(pt);
}

export function randomId(): string {
  return crypto.randomUUID();
}

export function randomState(): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
}
