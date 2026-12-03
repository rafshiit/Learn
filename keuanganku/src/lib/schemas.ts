import { z } from 'zod';

export const TxInput = z.object({
  date: z.string().refine(s => !Number.isNaN(Date.parse(s)), 'tanggal tidak valid'),
  type: z.enum(['income', 'expense']),
  amount: z.number().positive().max(1e13),
  categoryId: z.string().max(64),
  description: z.string().max(200).default(''),
  merchant: z.string().max(100).default(''),
});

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

export const SettingsInput = z.object({
  aiProvider: z.enum(['none', 'gemini', 'openai']).optional(),
  aiModel: z.string().max(80).optional(),
  apiKey: z.string().max(400).optional(), // undefined = tidak diubah, '' = hapus
  senderWhitelist: z.array(z.string().trim().min(1).max(120)).max(100).optional(),
  subjectKeywords: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  openingBalance: z.number().min(-1e13).max(1e13).optional(),
  syncDays: z.number().int().min(1).max(365).optional(),
});
