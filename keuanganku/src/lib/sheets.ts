import 'server-only';
import { gfetch } from './google';

/**
 * Google Sheet sebagai database. Setiap tab = satu tabel, baris 1 = header,
 * kolom pertama = kunci unik. Semua penulisan memakai valueInputOption=RAW
 * supaya teks dari email (mis. diawali "=") TIDAK dieksekusi sebagai rumus.
 */

export const TABLES = {
  transactions: ['id', 'date', 'type', 'amount', 'categoryId', 'description', 'merchant', 'source',
    'sourceEmail', 'status', 'messageId', 'subject', 'parser', 'createdAt'],
  categories: ['id', 'type', 'name', 'icon', 'color', 'keywords'],
  budgets: ['id', 'categoryId', 'amount'],
  accounts: ['id', 'email', 'refreshToken', 'accessToken', 'expiresAt', 'status', 'lastSync', 'connectedAt', 'lastError'],
  settings: ['key', 'value'],
  processed: ['messageId', 'accountId', 'processedAt', 'result'],
} as const;

export type TableName = keyof typeof TABLES;
export type Row = Record<string, string | number>;

const SHEETS = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const APP_PROP = { key: 'keuanganku', value: 'db-v1' };

const col = (n: number) => String.fromCharCode(64 + n); // 1 → A (cukup untuk ≤ 26 kolom)
const lastCol = (t: TableName) => col(TABLES[t].length);
const enc = encodeURIComponent;

export interface Db {
  token: string;
  sheetId: string;
  /** Cache baca per-request: semua tab diambil sekali lewat batchGet (hemat kuota "read requests per minute"). */
  cache?: Promise<Record<string, (string | number)[][]>>;
}

// ---------------------------------------------------------------- setup

/** Cari Sheet database milik aplikasi (dibuat dengan scope drive.file); buat kalau belum ada. */
export async function findOrCreateDatabase(token: string, seed: (db: Db) => Promise<void>): Promise<string> {
  const q = `appProperties has { key='${APP_PROP.key}' and value='${APP_PROP.value}' } and trashed=false`;
  const found = await gfetch<{ files: { id: string }[] }>(
    `${DRIVE}?q=${enc(q)}&fields=files(id)&pageSize=1&spaces=drive`, token);
  if (found.files?.length) return found.files[0].id;

  const file = await gfetch<{ id: string }>(DRIVE, token, {
    method: 'POST',
    body: JSON.stringify({
      name: 'Keuanganku DB',
      mimeType: 'application/vnd.google-apps.spreadsheet',
      appProperties: { [APP_PROP.key]: APP_PROP.value },
      description: 'Database aplikasi Keuanganku. Jangan ubah nama tab atau baris header.',
    }),
  });

  const meta = await gfetch<{ sheets: { properties: { sheetId: number } }[] }>(
    `${SHEETS}/${file.id}?fields=sheets.properties.sheetId`, token);
  const names = Object.keys(TABLES) as TableName[];
  await gfetch(`${SHEETS}/${file.id}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        { updateSheetProperties: { properties: { sheetId: meta.sheets[0].properties.sheetId, title: names[0], gridProperties: { frozenRowCount: 1 } }, fields: 'title,gridProperties.frozenRowCount' } },
        ...names.slice(1).map(title => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })),
      ],
    }),
  });
  await gfetch(`${SHEETS}/${file.id}/values:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      valueInputOption: 'RAW',
      data: names.map(t => ({ range: `${t}!A1:${lastCol(t)}1`, values: [TABLES[t]] })),
    }),
  });

  await seed({ token, sheetId: file.id });
  return file.id;
}

// ---------------------------------------------------------------- CRUD

/** Ambil semua tab dalam SATU request batchGet, lalu dipakai ulang selama request ini. */
function loadAll(db: Db) {
  if (!db.cache) {
    const names = Object.keys(TABLES) as TableName[];
    const qs = names.map(t => `ranges=${enc(`${t}!A2:${lastCol(t)}`)}`).join('&');
    const p = gfetch<{ valueRanges?: { values?: (string | number)[][] }[] }>(
      `${SHEETS}/${db.sheetId}/values:batchGet?${qs}&valueRenderOption=UNFORMATTED_VALUE`, db.token)
      .then(r => Object.fromEntries(names.map((t, i) => [t, r.valueRanges?.[i]?.values || []])));
    p.catch(() => { if (db.cache === p) db.cache = undefined; });
    db.cache = p;
  }
  return db.cache;
}

export async function readAll(db: Db, table: TableName): Promise<Row[]> {
  const cols = TABLES[table];
  const values = (await loadAll(db))[table] || [];
  return values
    .filter(row => row[0] !== undefined && row[0] !== '')
    .map(row => Object.fromEntries(cols.map((c, i) => [c, row[i] ?? ''])));
}

function toRow(table: TableName, obj: Row): (string | number)[] {
  return TABLES[table].map(c => {
    const v = obj[c];
    return v === undefined || v === null ? '' : v;
  });
}

export async function appendRows(db: Db, table: TableName, rows: Row[]): Promise<void> {
  if (!rows.length) return;
  db.cache = undefined;
  await gfetch(
    `${SHEETS}/${db.sheetId}/values/${enc(`${table}!A1:${lastCol(table)}1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    db.token,
    { method: 'POST', body: JSON.stringify({ values: rows.map(r => toRow(table, r)) }) });
}

async function keyColumn(db: Db, table: TableName): Promise<string[]> {
  const r = await gfetch<{ values?: string[][] }>(
    `${SHEETS}/${db.sheetId}/values/${enc(`${table}!A:A`)}?valueRenderOption=UNFORMATTED_VALUE`, db.token);
  return (r.values || []).map(v => String(v[0] ?? ''));
}

/** Ubah beberapa baris sekaligus berdasarkan kunci (kolom pertama). Return jumlah baris yang ketemu. */
export async function updateRows(db: Db, table: TableName, rows: Row[]): Promise<number> {
  if (!rows.length) return 0;
  db.cache = undefined;
  const keys = await keyColumn(db, table);
  const keyName = TABLES[table][0];
  const data = rows.flatMap(r => {
    const idx = keys.indexOf(String(r[keyName]));
    if (idx < 1) return []; // idx 0 = header
    return [{ range: `${table}!A${idx + 1}:${lastCol(table)}${idx + 1}`, values: [toRow(table, r)] }];
  });
  if (data.length) {
    await gfetch(`${SHEETS}/${db.sheetId}/values:batchUpdate`, db.token, {
      method: 'POST', body: JSON.stringify({ valueInputOption: 'RAW', data }),
    });
  }
  return data.length;
}

/** Tambah atau timpa berdasarkan kunci. */
export async function upsertRows(db: Db, table: TableName, rows: Row[]): Promise<void> {
  if (!rows.length) return;
  const keys = new Set(await keyColumn(db, table));
  const keyName = TABLES[table][0];
  const existing = rows.filter(r => keys.has(String(r[keyName])));
  const fresh = rows.filter(r => !keys.has(String(r[keyName])));
  await updateRows(db, table, existing);
  await appendRows(db, table, fresh);
}

const tabIdCache = new Map<string, Record<string, number>>();

async function tabIds(db: Db): Promise<Record<string, number>> {
  const cached = tabIdCache.get(db.sheetId);
  if (cached) return cached;
  const meta = await gfetch<{ sheets: { properties: { sheetId: number; title: string } }[] }>(
    `${SHEETS}/${db.sheetId}?fields=sheets.properties(sheetId,title)`, db.token);
  const map = Object.fromEntries(meta.sheets.map(s => [s.properties.title, s.properties.sheetId]));
  tabIdCache.set(db.sheetId, map);
  return map;
}

export async function deleteRows(db: Db, table: TableName, ids: string[]): Promise<number> {
  if (!ids.length) return 0;
  db.cache = undefined;
  const keys = await keyColumn(db, table);
  const want = new Set(ids);
  const indexes = keys.map((k, i) => (i > 0 && want.has(k) ? i : -1)).filter(i => i > 0).sort((a, b) => b - a);
  if (!indexes.length) return 0;
  const sheetTabId = (await tabIds(db))[table];
  await gfetch(`${SHEETS}/${db.sheetId}:batchUpdate`, db.token, {
    method: 'POST',
    body: JSON.stringify({
      // hapus dari bawah ke atas supaya indeks baris tidak bergeser
      requests: indexes.map(i => ({ deleteDimension: { range: { sheetId: sheetTabId, dimension: 'ROWS', startIndex: i, endIndex: i + 1 } } })),
    }),
  });
  return indexes.length;
}

/**
 * Ganti seluruh isi beberapa tab (header tetap) dalam SATU batchUpdate: Sheets menjalankannya atomik,
 * jadi kalau gagal, data lama tetap utuh. stringValue tidak pernah dibaca sebagai rumus.
 */
export async function replaceTables(db: Db, tables: Partial<Record<TableName, Row[]>>): Promise<void> {
  db.cache = undefined;
  const ids = await tabIds(db);
  const requests = (Object.entries(tables) as [TableName, Row[]][]).flatMap(([t, rows]) => [
    { updateSheetProperties: { properties: { sheetId: ids[t], gridProperties: { rowCount: Math.max(1000, rows.length + 100) } }, fields: 'gridProperties.rowCount' } },
    {
      updateCells: {
        range: { sheetId: ids[t], startRowIndex: 1, startColumnIndex: 0, endColumnIndex: TABLES[t].length },
        fields: 'userEnteredValue', // sel dalam range yang tidak diisi `rows` ikut dikosongkan
        rows: rows.map(r => ({
          values: toRow(t, r).map(v => (v === '' ? {} : { userEnteredValue: typeof v === 'number' ? { numberValue: v } : { stringValue: v } })),
        })),
      },
    },
  ]);
  await gfetch(`${SHEETS}/${db.sheetId}:batchUpdate`, db.token, { method: 'POST', body: JSON.stringify({ requests }) });
}

export function sheetUrl(sheetId: string) {
  return `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
}
