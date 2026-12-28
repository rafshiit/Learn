import type { AiProvider, Category, Transaction, TxType } from './types';
import { DEFAULT_AI_MODEL } from './defaults';

export interface ParsedTx {
  isTransaction: boolean;
  amount: number;
  type: TxType | null; // null = tidak yakin
  date: string | null; // YYYY-MM-DD
  merchant: string;
  description: string;
  categoryName?: string | null;
}

// ================================================================ Parser regex (tanpa AI)

const INCOME_KEYWORDS = [
  'dana masuk', 'transfer masuk', 'uang masuk', 'kamu menerima', 'anda menerima', 'telah menerima',
  'menerima transfer', 'menerima dana', 'incoming transfer', 'you received', 'received from', 'cashback',
  'refund', 'pengembalian dana', 'bunga', 'gaji', 'salary',
];
const EXPENSE_KEYWORDS = [
  'pembayaran', 'payment', 'transfer ke', 'transfer keluar', 'transfer berhasil', 'kirim uang', 'kamu mengirim',
  'anda mengirim', 'pembelian', 'purchase', 'tarik tunai', 'penarikan', 'debit', 'qris', 'bayar', 'top up',
  'topup', 'isi saldo', 'tagihan', 'cicilan', 'biaya',
];

/** "1.250.000,00" / "1,250,000.00" / "25.000" → 1250000 / 1250000 / 25000 */
export function toNumber(s: string): number {
  s = s.replace(/[.,]$/, '');
  const dec = s.match(/[.,](\d{1,2})$/);
  if (dec) s = s.slice(0, -dec[0].length);
  return Number(s.replace(/[.,]/g, '')) || 0;
}

function findAmount(text: string): number {
  const money = '(?:Rp\\.?|IDR)\\s?([0-9][0-9.,]*)';
  const preferred = new RegExp('(?:nominal|jumlah|total(?: bayar| pembayaran)?|amount|nilai transaksi|sebesar)[^0-9]{0,25}' + money, 'i');
  let m: RegExpMatchArray | null | undefined = text.match(preferred);
  if (!m) {
    const all = [...text.matchAll(new RegExp(money, 'gi'))];
    const good = all.find(x => !/(saldo|balance|biaya admin|fee)\W{0,15}$/i.test(text.slice(Math.max(0, (x.index ?? 0) - 25), x.index)));
    m = good || all[0];
  }
  return m ? toNumber(m[1]) : 0;
}

function findMerchant(text: string): string {
  const m = text.match(/\b(?:nama merchant|merchant|penerima|kepada|ke|dari|pengirim)\b\s*:?\s*([A-Za-z0-9 .&'\-]{3,40})/i);
  if (!m) return '';
  return m[1].split(/\b(?:saldo|jumlah|nominal|total|rp|idr|tanggal|waktu|tgl|pada|sebesar)\b/i)[0]
    .replace(/[\s.\-]+$/, '').trim();
}

export function parseWithRegex(text: string): ParsedTx {
  const clean = text.replace(/\s+/g, ' ');
  const lower = clean.toLowerCase();
  const empty: ParsedTx = { isTransaction: false, amount: 0, type: null, date: null, merchant: '', description: '' };

  if (/(kode otp|one time password|promo|diskon s\.?d|voucher spesial|newsletter)/.test(lower)
    && !/(berhasil|sukses|successful)/.test(lower)) return empty;

  const amount = findAmount(clean);
  if (!amount) return empty;

  let type: TxType | null = null;
  if (INCOME_KEYWORDS.some(k => lower.includes(k))) type = 'income';
  else if (EXPENSE_KEYWORDS.some(k => lower.includes(k))) type = 'expense';

  const merchant = findMerchant(clean);
  return { isTransaction: true, amount, type, date: null, merchant, description: merchant };
}

// ================================================================ Auto-tagging kategori

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Cari kategori pertama yang kata kuncinya muncul di teks (dicocokkan per kata utuh, tanpa beda huruf besar/kecil). */
export function autoCategory(text: string, type: TxType, categories: Category[]): Category | undefined {
  const lower = text.toLowerCase();
  return categories
    .filter(c => c.type === type)
    .find(c => c.keywords.some(k => k && new RegExp(`(^|[^\\p{L}\\p{N}])${escapeRe(k.toLowerCase())}($|[^\\p{L}\\p{N}])`, 'u').test(lower)));
}

export const merchantKey = (type: TxType, merchant: string) => `${type}:${merchant.trim().toLowerCase()}`;

/** Ingatan merchant: kategori terakhir yang kamu setujui untuk tiap merchant. `txs` urut dari yang terbaru. */
export function merchantMemory(txs: Transaction[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const t of txs) {
    if (t.status !== 'approved' || !t.merchant.trim() || !t.categoryId) continue;
    const k = merchantKey(t.type, t.merchant);
    if (!map.has(k)) map.set(k, t.categoryId);
  }
  return map;
}

export function fallbackCategory(type: TxType, categories: Category[]): Category | undefined {
  const ofType = categories.filter(c => c.type === type);
  return ofType.find(c => c.keywords.length === 0) || ofType[ofType.length - 1];
}

// ================================================================ Parser AI

const MAX_CHARS = 6000;

/** Samarkan nomor rekening/kartu (sisakan 4 digit akhir) sebelum teks dikirim ke AI. Nominal "Rp…" dibiarkan. */
export function maskNumbers(text: string): string {
  return text.replace(/(?<!(?:Rp\.?|IDR)\s?)(?<![\d.,])(?:\d{4}(?:[ -]\d{4}){2,3}(?:[ -]\d{1,3})?|\d{10,19})(?![\d]|[.,]\d)/gi,
    m => '*'.repeat(6) + m.replace(/\D/g, '').slice(-4));
}

function buildPrompt(email: { subject: string; from: string; date: string; body: string }, categories: Category[]) {
  const cats = (t: TxType) => categories.filter(c => c.type === t).map(c => c.name).join(', ');
  return `Kamu mengekstrak data transaksi dari email notifikasi bank/e-wallet Indonesia.
Balas HANYA dengan JSON valid berbentuk:
{"isTransaction": boolean, "amount": number, "type": "income"|"expense", "date": "YYYY-MM-DD"|null, "merchant": string, "description": string, "category": string|null}

Aturan:
- isTransaction=false untuk promo, OTP, newsletter, info akun, atau email tanpa transaksi uang yang sudah terjadi.
- amount = nominal transaksi dalam Rupiah (angka bulat, tanpa titik/koma). JANGAN pakai saldo akhir atau biaya admin.
- type "income" bila uang MASUK ke pemilik akun, "expense" bila uang KELUAR.
- merchant = nama toko/penerima/pengirim (singkat). description = ringkasan 3-8 kata.
- category: pilih SATU dari daftar sesuai type, atau null.
  Kategori pengeluaran: ${cats('expense')}
  Kategori pemasukan: ${cats('income')}

EMAIL
Dari: ${email.from}
Tanggal: ${email.date}
Subjek: ${email.subject}
Isi:
${email.body.slice(0, MAX_CHARS)}`;
}

function normalizeAi(raw: unknown): ParsedTx {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const amount = typeof o.amount === 'number' ? Math.round(o.amount) : toNumber(String(o.amount ?? '0'));
  const date = typeof o.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : null;
  return {
    isTransaction: o.isTransaction === true && amount > 0,
    amount,
    type: o.type === 'income' || o.type === 'expense' ? o.type : null,
    date,
    merchant: String(o.merchant ?? '').slice(0, 80),
    description: String(o.description ?? '').slice(0, 120),
    categoryName: typeof o.category === 'string' ? o.category : null,
  };
}

function extractJson(text: string): unknown {
  const m = text.match(/\{[\s\S]*\}/);
  return JSON.parse(m ? m[0] : text);
}

export async function parseWithAi(
  provider: Exclude<AiProvider, 'none'>, apiKey: string, model: string,
  email: { subject: string; from: string; date: string; body: string }, categories: Category[],
): Promise<ParsedTx> {
  const prompt = buildPrompt(email, categories);
  const m = model || DEFAULT_AI_MODEL[provider];

  if (provider === 'gemini') {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(m)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0 },
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error('Gemini: ' + (data.error?.message || res.status));
    const text = data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text || '').join('') || '{}';
    return normalizeAi(extractJson(text));
  }

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: m,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You extract structured transaction data from emails and reply with JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error('OpenAI: ' + (data.error?.message || res.status));
  return normalizeAi(extractJson(data.choices?.[0]?.message?.content || '{}'));
}
