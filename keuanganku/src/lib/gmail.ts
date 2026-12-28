import 'server-only';
import { decrypt, encrypt, randomId } from './crypto';
import { GoogleAuthError, gfetch, refreshAccessToken } from './google';
import { autoCategory, fallbackCategory, maskNumbers, merchantKey, parseWithAi, parseWithRegex, type ParsedTx } from './parser';
import { addTransactions, markProcessed, saveAccount, type ConnectedAccount } from './repo';
import type { Db } from './sheets';
import type { Category, Settings, Transaction } from './types';

const GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me';
const MAX_NEW_PER_SYNC = 25;   // batas email baru per akun per klik Sync (supaya tidak timeout)
const MAX_LIST = 200;

export class AccountExpiredError extends Error {}

/** Access token Gmail yang masih berlaku; refresh otomatis bila kedaluwarsa. */
export async function gmailAccessToken(db: Db, acc: ConnectedAccount): Promise<string> {
  if (acc.accessToken && acc.expiresAt > Date.now() + 60_000) return decrypt(acc.accessToken);
  try {
    const t = await refreshAccessToken(await decrypt(acc.refreshToken));
    acc.accessToken = await encrypt(t.access_token);
    acc.expiresAt = Date.now() + t.expires_in * 1000;
    acc.status = 'active';
    acc.lastError = '';
    await saveAccount(db, acc);
    return t.access_token;
  } catch (e) {
    if (e instanceof GoogleAuthError && e.revoked) {
      acc.status = 'expired';
      acc.lastError = 'Izin dicabut atau token kedaluwarsa. Hubungkan ulang akun ini.';
      await saveAccount(db, acc);
      throw new AccountExpiredError(acc.lastError);
    }
    throw e;
  }
}

// ---------------------------------------------------------------- query

const quote = (s: string) => {
  const clean = s.replace(/["()]/g, ' ').trim();
  return /\s/.test(clean) ? `"${clean}"` : clean;
};

export function buildQuery(settings: Settings): string {
  const parts: string[] = [];
  const senders = settings.senderWhitelist.map(quote).filter(Boolean);
  if (senders.length) parts.push(`from:(${senders.join(' OR ')})`);
  const subjects = settings.subjectKeywords.map(quote).filter(Boolean);
  if (subjects.length) parts.push(`subject:(${subjects.join(' OR ')})`);
  parts.push(`newer_than:${settings.syncDays}d`);
  return parts.join(' ');
}

// ---------------------------------------------------------------- isi email

interface Part { mimeType?: string; body?: { data?: string }; parts?: Part[]; headers?: { name: string; value: string }[] }
interface GmailMessage { id: string; internalDate: string; payload: Part }

const b64 = (d?: string) => (d ? Buffer.from(d, 'base64url').toString('utf8') : '');

function collect(part: Part, out: { plain: string[]; html: string[] }) {
  if (part.mimeType === 'text/plain') out.plain.push(b64(part.body?.data));
  else if (part.mimeType === 'text/html') out.html.push(b64(part.body?.data));
  part.parts?.forEach(p => collect(p, out));
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(style|script|head)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|div|tr|li|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"')
    .replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}

function readMessage(m: GmailMessage) {
  const h = (name: string) => m.payload.headers?.find(x => x.name.toLowerCase() === name)?.value || '';
  const out = { plain: [] as string[], html: [] as string[] };
  collect(m.payload, out);
  const body = out.plain.join('\n').trim() || htmlToText(out.html.join('\n'));
  return { subject: h('subject'), from: h('from'), date: h('date'), body, when: new Date(Number(m.internalDate)) };
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) { const idx = i++; out[idx] = await fn(items[idx]); }
  }));
  return out;
}

/** Hitung email yang cocok dengan aturan (untuk tombol Tes), tanpa membaca isinya. */
export async function countMatches(db: Db, acc: ConnectedAccount, settings: Settings) {
  const token = await gmailAccessToken(db, acc);
  const q = new URLSearchParams({ q: buildQuery(settings), maxResults: '100' });
  const r = await gfetch<{ messages?: unknown[]; nextPageToken?: string }>(`${GMAIL}/messages?${q}`, token);
  return { count: r.messages?.length || 0, more: !!r.nextPageToken };
}

// ---------------------------------------------------------------- sync

export interface SyncContext {
  settings: Settings;
  categories: Category[];
  processed: Set<string>;
  /** merchantKey → categoryId dari transaksi yang sudah disetujui */
  merchants: Map<string, string>;
  apiKey: string;
}

export interface SyncResult { accountId: string; email: string; added: number; skipped: number; remaining: number; error?: string }

export async function syncAccount(db: Db, acc: ConnectedAccount, ctx: SyncContext): Promise<SyncResult> {
  const result: SyncResult = { accountId: acc.id, email: acc.email, added: 0, skipped: 0, remaining: 0 };
  const token = await gmailAccessToken(db, acc);

  // 1. Daftar ID email yang cocok dengan filter
  const ids: string[] = [];
  let pageToken = '';
  do {
    const q = new URLSearchParams({ q: buildQuery(ctx.settings), maxResults: '100' });
    if (pageToken) q.set('pageToken', pageToken);
    const r = await gfetch<{ messages?: { id: string }[]; nextPageToken?: string }>(`${GMAIL}/messages?${q}`, token);
    ids.push(...(r.messages || []).map(m => m.id));
    pageToken = r.nextPageToken || '';
  } while (pageToken && ids.length < MAX_LIST);

  // 2. Hanya yang belum pernah diproses (messageId = kunci unik)
  const fresh = ids.filter(id => !ctx.processed.has(id));
  const batch = fresh.slice(0, MAX_NEW_PER_SYNC);
  result.remaining = fresh.length - batch.length;

  // 3. Ambil isi & parse
  const useAi = ctx.settings.aiProvider !== 'none' && !!ctx.apiKey;
  const parsed = await mapLimit(batch, 5, async id => {
    const msg = readMessage(await gfetch<GmailMessage>(`${GMAIL}/messages/${id}?format=full`, token));
    let p: ParsedTx;
    let parser: Transaction['parser'] = 'regex';
    if (useAi) {
      try {
        p = await parseWithAi(ctx.settings.aiProvider as 'gemini' | 'openai', ctx.apiKey, ctx.settings.aiModel, { ...msg, body: maskNumbers(msg.body) }, ctx.categories);
        parser = 'ai';
      } catch (e) {
        console.warn('AI parser gagal, pakai regex:', e);
        p = parseWithRegex(`${msg.subject}\n${msg.body}`);
      }
    } else {
      p = parseWithRegex(`${msg.subject}\n${msg.body}`);
    }
    return { id, msg, p, parser };
  });

  const txs: Transaction[] = [];
  const processedRows: { messageId: string; accountId: string; result: string }[] = [];
  for (const { id, msg, p, parser } of parsed) {
    if (!p.isTransaction) {
      processedRows.push({ messageId: id, accountId: acc.id, result: 'skip' });
      result.skipped++;
      continue;
    }
    const type = p.type || 'expense';
    const text = `${msg.subject}\n${p.merchant}\n${msg.body}`;
    const remembered = p.merchant ? ctx.merchants.get(merchantKey(type, p.merchant)) : undefined;
    const cat = ctx.categories.find(c => c.id === remembered)
      || autoCategory(text, type, ctx.categories)
      || ctx.categories.find(c => c.type === type && c.name.toLowerCase() === (p.categoryName || '').toLowerCase())
      || fallbackCategory(type, ctx.categories);

    txs.push({
      id: randomId(),
      date: msg.when.toISOString(),
      type,
      amount: p.amount,
      categoryId: cat?.id || '',
      description: p.description || p.merchant || msg.subject,
      merchant: p.merchant,
      source: acc.id,
      sourceEmail: acc.email,
      status: 'pending', // masuk tab "Perlu Konfirmasi" dulu
      messageId: id,
      subject: msg.subject,
      parser,
      createdAt: new Date().toISOString(),
    });
    processedRows.push({ messageId: id, accountId: acc.id, result: 'pending' });
    ctx.processed.add(id);
  }

  await addTransactions(db, txs);
  await markProcessed(db, processedRows);
  result.added = txs.length;

  acc.lastSync = new Date().toISOString();
  acc.status = 'active';
  acc.lastError = '';
  await saveAccount(db, acc);
  return result;
}
