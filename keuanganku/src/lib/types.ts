export type TxType = 'income' | 'expense';
export type TxStatus = 'pending' | 'approved' | 'ignored';

export interface Transaction {
  id: string;
  date: string; // ISO 8601
  type: TxType;
  amount: number;
  categoryId: string;
  description: string;
  merchant: string;
  source: string; // 'manual' atau id akun Gmail
  sourceEmail: string;
  status: TxStatus;
  messageId: string;
  subject: string;
  parser: 'manual' | 'regex' | 'ai';
  createdAt: string;
}

export interface Category {
  id: string;
  type: TxType;
  name: string;
  icon: string;
  color: string;
  keywords: string[];
}

export interface Budget {
  id: string;
  categoryId: string;
  amount: number;
}

/** Target tabungan. Terkumpul = jumlah semua setoran. */
export interface Goal {
  id: string;
  name: string;
  icon: string;
  target: number;
  monthly: number; // rencana setoran per bulan
  deposits: { day: string; amount: number }[]; // day = YYYY-MM-DD
}

/** Tagihan bulanan. Lunas atau belum dibaca dari transaksi yang membawa penanda billRef(). */
export interface Bill {
  id: string;
  name: string;
  amount: number;
  day: number; // 1–31; bulan pendek memakai hari terakhirnya
  categoryId: string;
  since: string; // YYYY-MM-DD; jatuh tempo sebelum ini tidak dianggap telat
}

export type AccountStatus = 'active' | 'expired' | 'error';

/** Akun Gmail yang terhubung — versi aman untuk dikirim ke browser (tanpa token). */
export interface ConnectedAccountPublic {
  id: string;
  email: string;
  status: AccountStatus;
  lastSync: string;
  connectedAt: string;
  lastError: string;
}

export type AiProvider = 'none' | 'gemini' | 'openai';

export interface Settings {
  aiProvider: AiProvider;
  aiModel: string;
  senderWhitelist: string[];
  subjectKeywords: string[];
  openingBalance: number;
  syncDays: number;
  nickname: string;
  monthlyBudget: number; // 0 = tidak dipakai
  dailyBudget: number;   // 0 = tidak dipakai
  payday: number;        // 1–31; 1 = bulan kalender
  fixedCategoryIds: string[] | null; // sewa & tagihan; null = ditebak dari nama
  goals: Goal[];
  bills: Bill[];
}

export interface SettingsPublic extends Settings {
  hasApiKey: boolean;
  apiKeyHint: string;
}

export const MAX_GMAIL_ACCOUNTS = 2;
