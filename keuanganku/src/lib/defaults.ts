import type { Category, Settings } from './types';

/**
 * Palet kategorikal tervalidasi (aman buta warna untuk pasangan bersebelahan).
 * Urutan slot TETAP — kategori baru mengambil slot berikutnya, tidak diacak.
 */
export const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

/** Warna seri untuk grafik Pemasukan vs Pengeluaran (slot 1 & 2). */
export const SERIES = { income: '#257de0', expense: '#f47230' };

type Seed = Omit<Category, 'id'>;

export const DEFAULT_CATEGORIES: Seed[] = [
  // ---- Pengeluaran ----
  { type: 'expense', name: 'Makanan & Minuman', icon: '🍔', color: PALETTE[0],
    keywords: ['gofood', 'grabfood', 'shopeefood', 'resto', 'cafe', 'kopi', 'coffee', 'makan', 'warung', 'bakery', 'mcd', 'kfc'] },
  { type: 'expense', name: 'Transportasi', icon: '🚗', color: PALETTE[1],
    keywords: ['goride', 'gocar', 'grab', 'gojek', 'maxim', 'krl', 'mrt', 'transjakarta', 'kai', 'bensin', 'pertamina', 'parkir', 'tol'] },
  { type: 'expense', name: 'Belanja', icon: '🛍️', color: PALETTE[2],
    keywords: ['tokopedia', 'shopee', 'lazada', 'blibli', 'tiktok shop', 'indomaret', 'alfamart', 'supermarket', 'minimarket'] },
  { type: 'expense', name: 'Tagihan', icon: '🧾', color: PALETTE[3],
    keywords: ['pln', 'listrik', 'pdam', 'pulsa', 'paket data', 'telkomsel', 'indosat', 'xl', 'indihome', 'bpjs', 'internet'] },
  { type: 'expense', name: 'Hiburan', icon: '🎬', color: PALETTE[4],
    keywords: ['netflix', 'spotify', 'youtube', 'steam', 'bioskop', 'cgv', 'xxi', 'disney'] },
  { type: 'expense', name: 'Kesehatan', icon: '💊', color: PALETTE[5],
    keywords: ['apotek', 'kimia farma', 'halodoc', 'klinik', 'rumah sakit', 'dokter'] },
  { type: 'expense', name: 'Top Up & Transfer', icon: '🔁', color: PALETTE[6],
    keywords: ['top up', 'topup', 'isi saldo', 'transfer ke'] },
  { type: 'expense', name: 'Lainnya', icon: '📦', color: PALETTE[7], keywords: [] },
  // ---- Pemasukan ----
  { type: 'income', name: 'Gaji', icon: '💼', color: PALETTE[0], keywords: ['gaji', 'salary', 'payroll', 'honor'] },
  { type: 'income', name: 'Transfer Masuk', icon: '💸', color: PALETTE[1],
    keywords: ['dana masuk', 'transfer masuk', 'menerima transfer', 'kamu menerima', 'anda menerima'] },
  { type: 'income', name: 'Cashback & Refund', icon: '🎁', color: PALETTE[2], keywords: ['cashback', 'refund', 'pengembalian dana'] },
  { type: 'income', name: 'Bunga & Investasi', icon: '📈', color: PALETTE[3], keywords: ['bunga', 'dividen', 'interest'] },
  { type: 'income', name: 'Pemasukan Lain', icon: '➕', color: PALETTE[4], keywords: [] },
];

export const DEFAULT_SENDERS = [
  'bca.co.id', 'klikbca.com', 'blubybcadigital.id', 'jago.com', 'seabank.co.id',
  'cimbniaga.co.id', 'cimbniaga.com', 'gojek.com', 'gopay.co.id', 'ovo.id', 'dana.id',
  'shopee.co.id', 'shopeepay.co.id',
];

export const DEFAULT_SETTINGS: Settings = {
  aiProvider: 'none',
  aiModel: '',
  senderWhitelist: DEFAULT_SENDERS,
  subjectKeywords: [],
  openingBalance: 0,
  syncDays: 30,
  nickname: '',
  monthlyBudget: 0,
  dailyBudget: 0,
  payday: 1,
  fixedCategoryIds: null,
  goals: [],
  bills: [],
};

export const DEFAULT_AI_MODEL: Record<'gemini' | 'openai', string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4.1-mini',
};
