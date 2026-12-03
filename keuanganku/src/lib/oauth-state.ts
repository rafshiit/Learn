import 'server-only';
import { cookies } from 'next/headers';
import { randomState } from './crypto';

/** Parameter `state` OAuth (anti-CSRF), disimpan sementara di cookie terpisah per jenis alur. */
const name = (kind: 'login' | 'gmail') => `kk_oauth_${kind}`;

export async function createState(kind: 'login' | 'gmail'): Promise<string> {
  const state = randomState();
  (await cookies()).set(name(kind), state, {
    httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 600,
  });
  return state;
}

export async function consumeState(kind: 'login' | 'gmail', received: string | null): Promise<boolean> {
  const store = await cookies();
  const expected = store.get(name(kind))?.value;
  store.delete(name(kind));
  return !!expected && !!received && expected === received;
}
