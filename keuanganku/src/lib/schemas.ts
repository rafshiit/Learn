import { z } from 'zod';

export const TxInput = z.object({
  date: z.string().refine(s => !Number.isNaN(Date.parse(s)), 'tanggal tidak valid'),
  type: z.enum(['income', 'expense']),
  amount: z.number().positive().max(1e13),
  categoryId: z.string().max(64),
  description: z.string().max(200).default(''),
  merchant: z.string().max(100).default(''),
});

/** Tambah transaksi; billRef menandai pembayaran tagihan (lihat plan.ts). */
export const TxCreate = TxInput.extend({ billRef: z.string().regex(/^bill:[\w-]{1,64}:\d{4}-\d{2}$/).optional() });

export const TxPatch = TxInput.partial().extend({
  status: z.enum(['pending', 'approved', 'ignored']).optional(),
});

export const BulkInput = z.object({
  ids: z.array(z.string()).min(1).max(500),
  action: z.enum(['approve', 'ignore', 'delete']),
});

export const CategoryInput = z.object({
  type: z.enum(['income', 'expense']),
  name: z.string().trim().min(1).max(40),
  icon: z.string().trim().min(1).max(8),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'warna harus hex #rrggbb'),
  keywords: z.array(z.string().trim().min(1).max(40)).max(100).default([]),
});

export const BudgetInput = z.object({
  categoryId: z.string().min(1),
  amount: z.number().min(0).max(1e13),
});

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'tanggal tidak valid').refine(s => !Number.isNaN(Date.parse(s)), 'tanggal tidak valid');
const rupiahAmount = z.number().int().positive().max(1e13);
const planId = z.string().regex(/^[\w-]{1,64}$/);
// Satu sel Google Sheet memuat paling banyak 50.000 karakter.
const fitsCell = (v: unknown) => JSON.stringify(v).length < 45_000;

const Goals = z.array(z.object({
  id: planId, name: z.string().trim().min(1).max(40), icon: z.string().trim().min(1).max(8), target: rupiahAmount, monthly: rupiahAmount,
  deposits: z.array(z.object({ day, amount: rupiahAmount })),
})).max(30).refine(fitsCell, 'terlalu banyak setoran; hapus target yang sudah selesai');

const Bills = z.array(z.object({
  id: planId, name: z.string().trim().min(1).max(60), amount: rupiahAmount, day: z.number().int().min(1).max(31),
  categoryId: z.string().max(64), since: day,
})).max(100).refine(fitsCell, 'terlalu banyak tagihan');

export const SettingsInput = z.object({
  aiProvider: z.enum(['none', 'gemini', 'openai']).optional(),
  aiModel: z.string().max(80).optional(),
  apiKey: z.string().max(400).optional(), // undefined = tidak diubah, '' = hapus
  senderWhitelist: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  subjectKeywords: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  openingBalance: z.number().min(-1e13).max(1e13).optional(),
  syncDays: z.number().int().min(1).max(365).optional(),
  nickname: z.string().trim().max(30).optional(),
  monthlyBudget: z.number().int().min(0).max(1e13).optional(),
  dailyBudget: z.number().int().min(0).max(1e13).optional(),
  payday: z.number().int().min(1).max(31).optional(),
  fixedCategoryIds: z.array(z.string().max(64)).max(200).nullable().optional(),
  goals: Goals.optional(),
  bills: Bills.optional(),
});

const id = z.string().min(1).max(64);
const text = z.string().max(1000).default('');
const uniqueIds = (rows: { id: string }[]) => new Set(rows.map(r => r.id)).size === rows.length;

/** File backup. Batasnya sengaja lebih longgar dari input form karena isi email bisa panjang. */
export const BackupInput = z.object({
  app: z.literal('keuanganku', { error: 'bukan file backup Keuanganku' }),
  version: z.literal(1),
  transactions: z.array(z.object({
    id, date: z.string().refine(s => !Number.isNaN(Date.parse(s)), 'tanggal tidak valid'),
    type: z.enum(['income', 'expense']), amount: z.number().min(0).max(1e13), categoryId: z.string().max(64),
    description: text, merchant: text, source: z.string().max(200).default('manual'), sourceEmail: text,
    status: z.enum(['pending', 'approved', 'ignored']), messageId: text, subject: text,
    parser: z.enum(['manual', 'regex', 'ai']).default('manual'), createdAt: text,
  })).max(50_000).refine(uniqueIds, 'ada id ganda'),
  categories: z.array(z.object({
    id, type: z.enum(['income', 'expense']), name: z.string().min(1).max(200), icon: z.string().max(40), color: z.string().max(20),
    keywords: z.array(z.string().max(200)).max(1000),
  })).min(1).max(1000).refine(uniqueIds, 'ada id ganda'),
  budgets: z.array(z.object({ id, categoryId: id, amount: z.number().min(0).max(1e13) })).max(1000).refine(uniqueIds, 'ada id ganda'),
  settings: SettingsInput.omit({ apiKey: true }),
});
