import { ZodError } from 'zod';
import type { AppData } from '@/components/data';
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS } from './defaults';
import { LOCAL_KEY } from './local-store';
import { sampleTransactions } from './sample';
import { BackupInput, BudgetInput, BulkInput, CategoryInput, SettingsInput, TxCreate, TxPatch } from './schemas';
import type { Budget, Category, Settings, Transaction } from './types';

/**
 * Mode tanpa login: endpoint /api yang sama, dijalankan di browser dengan localStorage sebagai database.
 * Validasinya memakai skema yang sama dengan server.
 */
interface Store { transactions: Transaction[]; categories: Category[]; budgets: Budget[]; settings: Settings; dirty: boolean }

const newId = () => crypto.randomUUID();

function read(): Store {
  const raw = localStorage.getItem(LOCAL_KEY);
  if (!raw) {
    const fresh: Store = {
      transactions: [], budgets: [], dirty: false,
      categories: DEFAULT_CATEGORIES.map(c => ({ ...c, id: newId() })), settings: DEFAULT_SETTINGS,
    };
    write(fresh);
    return fresh;
  }
  try {
    const s = JSON.parse(raw) as Store;
    return { ...s, settings: { ...DEFAULT_SETTINGS, ...s.settings } };
  } catch { throw new Error('Data di browser ini rusak dan tidak bisa dibaca.'); }
}

function write(s: Store) {
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(s)); }
  catch { throw new Error('Penyimpanan browser penuh atau diblokir. Unduh backup, lalu hubungkan Google.'); }
}

function route(method: string, path: string, json: unknown): unknown {
  const s = read();
  const save = () => {
    write({ ...s, dirty: true });
    // Minta browser tidak menghapus data ini saat ruang menipis.
    void navigator.storage?.persist?.().catch(() => undefined);
  };
  const [, , resource, id] = path.split('/');
  const key = `${method} ${resource}${id ? '/:id' : ''}`;

  switch (id === 'bulk' ? 'POST bulk' : key) {
    case 'GET data': {
      const data: AppData = {
        me: { email: '', name: '', picture: '', sheetUrl: '' }, accounts: [],
        transactions: [...s.transactions].sort((a, b) => b.date.localeCompare(a.date)),
        categories: s.categories, budgets: s.budgets, settings: { ...s.settings, hasApiKey: false, apiKeyHint: '' },
      };
      return data;
    }
    case 'DELETE data': s.transactions = []; s.budgets = []; save(); return { ok: true };
    case 'POST transactions': {
      const { billRef, ...i } = TxCreate.parse(json);
      const now = new Date().toISOString();
      s.transactions.push({
        ...i, id: newId(), date: new Date(i.date).toISOString(), amount: Math.round(i.amount), source: 'manual', sourceEmail: '',
        status: 'approved', messageId: billRef || '', subject: '', parser: 'manual', createdAt: now,
      });
      save();
      return { ok: true };
    }
    case 'PATCH transactions/:id': {
      const patch = TxPatch.parse(json);
      const at = s.transactions.findIndex(t => t.id === id);
      if (at < 0) throw new Error('Transaksi tidak ditemukan.');
      const given = Object.fromEntries(Object.keys(json as object).filter(k => k in patch).map(k => [k, patch[k as keyof typeof patch]]));
      s.transactions[at] = {
        ...s.transactions[at], ...given,
        ...(patch.date ? { date: new Date(patch.date).toISOString() } : {}), ...(patch.amount ? { amount: Math.round(patch.amount) } : {}),
      };
      save();
      return { ok: true };
    }
    case 'DELETE transactions/:id': s.transactions = s.transactions.filter(t => t.id !== id); save(); return { ok: true };
    case 'POST bulk': {
      const { ids, action } = BulkInput.parse(json);
      s.transactions = action === 'delete' ? s.transactions.filter(t => !ids.includes(t.id))
        : s.transactions.map(t => (ids.includes(t.id) ? { ...t, status: action === 'approve' ? 'approved' : 'ignored' } : t));
      save();
      return { count: ids.length };
    }
    case 'POST categories': s.categories.push({ id: newId(), ...CategoryInput.parse(json) }); save(); return { ok: true };
    case 'PATCH categories/:id': {
      const input = CategoryInput.parse(json);
      s.categories = s.categories.map(c => (c.id === id ? { id, ...input } : c));
      save();
      return { ok: true };
    }
    case 'DELETE categories/:id':
      s.categories = s.categories.filter(c => c.id !== id);
      s.budgets = s.budgets.filter(b => b.categoryId !== id);
      save();
      return { ok: true };
    case 'PUT budgets': {
      const { categoryId, amount } = BudgetInput.parse(json);
      s.budgets = s.budgets.filter(b => b.categoryId !== categoryId);
      if (amount) s.budgets.push({ id: newId(), categoryId, amount: Math.round(amount) });
      save();
      return { ok: true };
    }
    case 'PUT settings': s.settings = { ...s.settings, ...SettingsInput.omit({ apiKey: true }).parse(json) }; save(); return { ok: true };
    case 'GET backup': return { ...BackupInput.parse({ app: 'keuanganku', version: 1, ...s }), exportedAt: new Date().toISOString() };
    case 'POST backup': {
      const b = BackupInput.parse(json);
      s.transactions = b.transactions; s.categories = b.categories; s.budgets = b.budgets; s.settings = { ...s.settings, ...b.settings };
      save();
      return { transactions: b.transactions.length };
    }
    case 'POST sample': s.transactions = sampleTransactions(s.categories); save(); return { transactions: s.transactions.length };
    default: throw new Error('Fitur ini perlu akun Google. Hubungkan di Pengaturan.');
  }
}

export function localApi(method: string, path: string, json: unknown): unknown {
  try { return route(method, path, json); }
  catch (e) {
    if (e instanceof ZodError) throw new Error('Input tidak valid: ' + e.issues.map(i => `${i.path.join('.') || 'data'} ${i.message}`).join('; '));
    throw e;
  }
}
