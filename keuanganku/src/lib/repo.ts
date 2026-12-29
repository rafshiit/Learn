import 'server-only';
import { NextResponse } from 'next/server';
import { connection } from 'next/server';
import { ZodError } from 'zod';
import { decrypt, encrypt, randomId } from './crypto';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './defaults';
import { GoogleAuthError, GoogleApiError, refreshAccessToken, type TokenResponse } from './google';
import { clearSession, getSession, saveSession, type Session } from './session';
import { appendRows, deleteRows, findOrCreateDatabase, readAll, replaceTables, updateRows, upsertRows, type Db, type Row } from './sheets';
import type {
  AccountStatus, AiProvider, Budget, Category, ConnectedAccountPublic, Settings, SettingsPublic, Transaction, TxStatus, TxType,
} from './types';
import { MAX_GMAIL_ACCOUNTS } from './types';

// ================================================================ HTTP helpers

export class HttpError extends Error {
  constructor(public readonly status: number, message: string) { super(message); }
}

/** Bungkus route handler: tangkap error → JSON { error } dengan status yang sesuai. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  await connection();
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return NextResponse.json({ error: e.message }, { status: e.status });
    if (e instanceof ZodError) {
      return NextResponse.json({ error: 'Input tidak valid: ' + e.issues.map(i => `${i.path.join('.') || 'data'} ${i.message}`).join('; ') }, { status: 400 });
    }
    if (e instanceof GoogleApiError) return NextResponse.json({ error: 'Google: ' + e.message }, { status: 502 });
    console.error(e);
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Terjadi kesalahan.' }, { status: 500 });
  }
}

export async function readJson<T>(req: Request): Promise<T> {
  try { return await req.json(); } catch { throw new HttpError(400, 'Body harus JSON.'); }
}

// ================================================================ Konteks DB (sesi login)

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new HttpError(401, 'Silakan login dulu.');
  return s;
}

/** Ambil akses ke Sheet database: refresh token login kalau kedaluwarsa, buat Sheet kalau belum ada. */
export async function getDb(): Promise<{ db: Db; session: Session }> {
  const session = await requireSession();
  let changed = false;

  if (!session.accessToken || session.expiresAt < Date.now() + 60_000) {
    try {
      const t = await refreshAccessToken(session.refreshToken);
      session.accessToken = t.access_token;
      session.expiresAt = Date.now() + t.expires_in * 1000;
      changed = true;
    } catch (e) {
      if (e instanceof GoogleAuthError && e.revoked) {
        await clearSession();
        throw new HttpError(401, 'Sesi Google berakhir. Silakan login lagi.');
      }
      throw e;
    }
  }
  if (!session.sheetId) {
    session.sheetId = await findOrCreateDatabase(session.accessToken, seedDatabase);
    changed = true;
  }
  if (changed) await saveSession(session);
  return { db: { token: session.accessToken, sheetId: session.sheetId }, session };
}

async function seedDatabase(db: Db) {
  await appendRows(db, 'categories', DEFAULT_CATEGORIES.map(c => catToRow({ ...c, id: randomId() })));
  await appendRows(db, 'settings', Object.entries(DEFAULT_SETTINGS).map(([key, value]) => ({ key, value: JSON.stringify(value) })));
}

// ================================================================ Transaksi

const str = (v: unknown) => (v === undefined || v === null ? '' : String(v));

function rowToTx(r: Row): Transaction {
  return {
    id: str(r.id), date: str(r.date), type: (str(r.type) as TxType) || 'expense', amount: Number(r.amount) || 0,
    categoryId: str(r.categoryId), description: str(r.description), merchant: str(r.merchant),
    source: str(r.source) || 'manual', sourceEmail: str(r.sourceEmail), status: (str(r.status) as TxStatus) || 'approved',
    messageId: str(r.messageId), subject: str(r.subject), parser: (str(r.parser) as Transaction['parser']) || 'manual',
    createdAt: str(r.createdAt),
  };
}
const txToRow = (t: Transaction): Row => ({ ...t });

export async function listTransactions(db: Db): Promise<Transaction[]> {
  return (await readAll(db, 'transactions')).map(rowToTx).sort((a, b) => b.date.localeCompare(a.date));
}
export const addTransactions = (db: Db, txs: Transaction[]) => appendRows(db, 'transactions', txs.map(txToRow));
export const updateTransactions = (db: Db, txs: Transaction[]) => updateRows(db, 'transactions', txs.map(txToRow));
export const deleteTransactions = (db: Db, ids: string[]) => deleteRows(db, 'transactions', ids);

// ================================================================ Kategori

function rowToCat(r: Row): Category {
  return {
    id: str(r.id), type: (str(r.type) as TxType) || 'expense', name: str(r.name), icon: str(r.icon) || '🏷️',
    color: str(r.color) || '#6b7280',
    keywords: str(r.keywords).split(',').map(s => s.trim()).filter(Boolean),
  };
}
function catToRow(c: Category): Row {
  return { ...c, keywords: c.keywords.join(', ') };
}

export async function listCategories(db: Db): Promise<Category[]> {
  return (await readAll(db, 'categories')).map(rowToCat);
}
export const addCategory = (db: Db, c: Category) => appendRows(db, 'categories', [catToRow(c)]);
export const addCategories = (db: Db, cs: Category[]) => appendRows(db, 'categories', cs.map(catToRow));
export const updateCategory = (db: Db, c: Category) => updateRows(db, 'categories', [catToRow(c)]);
export const deleteCategory = (db: Db, id: string) => deleteRows(db, 'categories', [id]);

// ================================================================ Anggaran

export async function listBudgets(db: Db): Promise<Budget[]> {
  return (await readAll(db, 'budgets')).map(r => ({ id: str(r.id), categoryId: str(r.categoryId), amount: Number(r.amount) || 0 }));
}
export const upsertBudget = (db: Db, b: Budget) => upsertRows(db, 'budgets', [{ ...b }]);
export const upsertBudgets = (db: Db, bs: Budget[]) => upsertRows(db, 'budgets', bs.map(b => ({ ...b })));
export const deleteBudgets = (db: Db, ids: string[]) => deleteRows(db, 'budgets', ids);

// ================================================================ Pengaturan

export async function getSettingsRaw(db: Db): Promise<Settings & { aiApiKeyEnc: string }> {
  const rows = await readAll(db, 'settings');
  const map: Record<string, unknown> = {};
  for (const r of rows) {
    try { map[str(r.key)] = JSON.parse(str(r.value)); } catch { map[str(r.key)] = str(r.value); }
  }
  return {
    aiProvider: (['none', 'gemini', 'openai'].includes(map.aiProvider as string) ? map.aiProvider : 'none') as AiProvider,
    aiModel: typeof map.aiModel === 'string' ? map.aiModel : '',
    senderWhitelist: Array.isArray(map.senderWhitelist) ? (map.senderWhitelist as string[]) : DEFAULT_SETTINGS.senderWhitelist,
    subjectKeywords: Array.isArray(map.subjectKeywords) ? (map.subjectKeywords as string[]) : [],
    openingBalance: Number(map.openingBalance) || 0,
    syncDays: Math.min(Math.max(Number(map.syncDays) || 30, 1), 365),
    nickname: typeof map.nickname === 'string' ? map.nickname : String(map.nickname ?? ''),
    monthlyBudget: Math.max(Number(map.monthlyBudget) || 0, 0),
    dailyBudget: Math.max(Number(map.dailyBudget) || 0, 0),
    payday: Math.min(Math.max(Math.round(Number(map.payday)) || 1, 1), 31),
    fixedCategoryIds: Array.isArray(map.fixedCategoryIds) ? (map.fixedCategoryIds as string[]) : null,
    goals: Array.isArray(map.goals) ? (map.goals as Settings['goals']) : [],
    bills: Array.isArray(map.bills) ? (map.bills as Settings['bills']) : [],
    aiApiKeyEnc: typeof map.aiApiKey === 'string' ? map.aiApiKey : '',
  };
}

export async function getSettingsPublic(db: Db): Promise<SettingsPublic> {
  const { aiApiKeyEnc, ...rest } = await getSettingsRaw(db);
  let hint = '';
  if (aiApiKeyEnc) {
    try { const k = await decrypt(aiApiKeyEnc); hint = k.length > 8 ? `${k.slice(0, 4)}…${k.slice(-4)}` : '••••'; } catch { hint = '(tidak bisa dibaca)'; }
  }
  return { ...rest, hasApiKey: !!aiApiKeyEnc, apiKeyHint: hint };
}

export async function getAiApiKey(db: Db): Promise<string> {
  const { aiApiKeyEnc } = await getSettingsRaw(db);
  return aiApiKeyEnc ? decrypt(aiApiKeyEnc) : '';
}

/** apiKey: undefined = jangan diubah, '' = hapus, string = simpan baru (terenkripsi). */
export async function saveSettings(db: Db, s: Partial<Settings>, apiKey?: string): Promise<void> {
  const rows: Row[] = Object.entries(s).map(([key, value]) => ({ key, value: JSON.stringify(value) }));
  if (apiKey !== undefined) rows.push({ key: 'aiApiKey', value: JSON.stringify(apiKey ? await encrypt(apiKey) : '') });
  await upsertRows(db, 'settings', rows);
}

// ================================================================ Akun Gmail terhubung

export interface ConnectedAccount extends ConnectedAccountPublic {
  refreshToken: string; // terenkripsi
  accessToken: string;  // terenkripsi
  expiresAt: number;
}

function rowToAccount(r: Row): ConnectedAccount {
  return {
    id: str(r.id), email: str(r.email), refreshToken: str(r.refreshToken), accessToken: str(r.accessToken),
    expiresAt: Number(r.expiresAt) || 0, status: (str(r.status) as AccountStatus) || 'active', lastSync: str(r.lastSync),
    connectedAt: str(r.connectedAt), lastError: str(r.lastError),
  };
}

export async function listAccounts(db: Db): Promise<ConnectedAccount[]> {
  return (await readAll(db, 'accounts')).map(rowToAccount);
}
export function toPublic(a: ConnectedAccount): ConnectedAccountPublic {
  return { id: a.id, email: a.email, status: a.status, lastSync: a.lastSync, connectedAt: a.connectedAt, lastError: a.lastError };
}
export const saveAccount = (db: Db, a: ConnectedAccount) => upsertRows(db, 'accounts', [{ ...a }]);
/** Simpan (atau perbarui) akun Gmail dari hasil OAuth. false = batas akun tercapai. */
export async function connectGmail(db: Db, email: string, t: TokenResponse): Promise<boolean> {
  const accounts = await listAccounts(db);
  const existing = accounts.find(a => a.email === email);
  if (!existing && accounts.length >= MAX_GMAIL_ACCOUNTS) return false;
  await saveAccount(db, {
    id: existing?.id || randomId(),
    email,
    refreshToken: await encrypt(t.refresh_token || ''),
    accessToken: await encrypt(t.access_token),
    expiresAt: Date.now() + t.expires_in * 1000,
    status: 'active',
    lastSync: existing?.lastSync || '',
    connectedAt: existing?.connectedAt || new Date().toISOString(),
    lastError: '',
  });
  return true;
}
export const deleteAccount = (db: Db, id: string) => deleteRows(db, 'accounts', [id]);

// ================================================================ Email yang sudah diproses (anti duplikat)

export async function processedMessageIds(db: Db): Promise<Set<string>> {
  return new Set((await readAll(db, 'processed')).map(r => str(r.messageId)));
}
export const markProcessed = (db: Db, rows: { messageId: string; accountId: string; result: string }[]) =>
  appendRows(db, 'processed', rows.map(r => ({ ...r, processedAt: new Date().toISOString() })));

/** Lupakan email yang tidak ada di `keep` supaya dibaca lagi pada sync berikutnya. */
export async function forgetProcessed(db: Db, keep: Set<string>): Promise<number> {
  const rows = await readAll(db, 'processed');
  const kept = rows.filter(r => keep.has(str(r.messageId)));
  if (kept.length < rows.length) await replaceTables(db, { processed: kept });
  return rows.length - kept.length;
}

// ================================================================ Ganti data (pulihkan backup, data contoh, hapus semua)

export function replaceData(db: Db, d: { transactions: Transaction[]; categories?: Category[]; budgets?: Budget[] }): Promise<void> {
  return replaceTables(db, {
    transactions: d.transactions.map(txToRow),
    ...(d.categories ? { categories: d.categories.map(catToRow) } : {}),
    ...(d.budgets ? { budgets: d.budgets.map(b => ({ ...b })) } : {}),
  });
}
