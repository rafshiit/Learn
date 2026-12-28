import { filterTx, localDay, todayLocal } from './format';
import { addDays, daysBetween, periodAt, type Range } from './period';
import type { Category, Settings, Transaction } from './types';

const FIXED_NAME = /tagihan|sewa|kos|kontrakan|rumah|cicilan|listrik/i;
const SAVE_RATE = 0.2;

export const sumOf = (txs: Transaction[], type: Transaction['type']) =>
  txs.reduce((s, t) => (t.type === type ? s + t.amount : s), 0);

/** Kategori sewa & tagihan: tidak dihitung di budget harian. null = ditebak dari nama kategori. */
export function fixedCategories(s: Pick<Settings, 'fixedCategoryIds'>, cats: Category[]): Set<string> {
  const expense = cats.filter(c => c.type === 'expense');
  return new Set((s.fixedCategoryIds ? expense.filter(c => s.fixedCategoryIds!.includes(c.id)) : expense.filter(c => FIXED_NAME.test(c.name))).map(c => c.id));
}

export interface Ideal { perDay: number; income: number; save: number; fixed: number; days: number }

/** Budget harian ideal = (pemasukan − 20% tabungan − sewa & tagihan) ÷ hari. Rata-rata dari maks. 3 periode selesai terakhir. */
export function idealDaily(txs: Transaction[], fixed: Set<string>, payday: number): Ideal | null {
  const approved = filterTx(txs, { status: 'approved' });
  const now = periodAt(payday);
  const past = [-1, -2, -3].map(o => filterTx(approved, periodAt(payday, undefined, o))).filter(p => sumOf(p, 'income') > 0);
  const base = past.length ? past : [filterTx(approved, now)];
  const income = Math.round(base.reduce((s, p) => s + sumOf(p, 'income'), 0) / base.length);
  if (!income) return null;
  const bills = Math.round(base.reduce((s, p) => s + sumOf(p.filter(t => fixed.has(t.categoryId)), 'expense'), 0) / base.length);
  const save = Math.round(income * SAVE_RATE);
  const days = daysBetween(now.from, now.to);
  const perDay = Math.floor((income - save - bills) / days / 5000) * 5000;
  return { perDay: Math.max(perDay, 0), income, save, fixed: bills, days };
}

export interface DayMark { day: string; state: 'ok' | 'over' | 'none'; today: boolean }

/** Belanja hari ini dan status Senin–Minggu terhadap budget harian. */
export function dailyStatus(txs: Transaction[], fixed: Set<string>, budget: number): { spent: number; week: DayMark[] } {
  const perDay = new Map<string, number>();
  let first = '9999';
  for (const t of txs) {
    if (t.status !== 'approved') continue;
    const d = localDay(t.date);
    if (d < first) first = d;
    if (t.type === 'expense' && !fixed.has(t.categoryId)) perDay.set(d, (perDay.get(d) || 0) + t.amount);
  }
  const today = todayLocal();
  const monday = addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i): DayMark => {
    const day = addDays(monday, i);
    const state = day > today || day < first ? 'none' : (perDay.get(day) || 0) > budget ? 'over' : day === today ? 'none' : 'ok';
    return { day, state, today: day === today };
  });
  return { spent: perDay.get(today) || 0, week };
}

export function monthlyStatus(txs: Transaction[], budget: number, payday: number) {
  const p = periodAt(payday);
  const spent = sumOf(filterTx(txs, { ...p, status: 'approved' }), 'expense');
  const daysLeft = daysBetween(todayLocal(), p.to);
  const left = budget - spent;
  return { spent, left, daysLeft, perDay: Math.max(Math.floor(left / daysLeft), 0), used: spent / budget };
}

/** Perubahan pengeluaran (persen) dibanding periode sebelumnya sampai hari yang sama. null = tidak bisa dibandingkan. */
export function spendingChange(txs: Transaction[], range: Range, payday: number, source: string): number | null {
  const p = periodAt(payday, range.from);
  const today = todayLocal();
  if (p.from !== range.from || p.to !== range.to || p.from > today) return null;
  const prev = periodAt(payday, range.from, -1);
  const running = today <= p.to;
  const cut = running ? addDays(prev.from, daysBetween(p.from, today) - 1) : prev.to;
  const spent = (r: Range) => sumOf(filterTx(txs, { ...r, source, status: 'approved' }), 'expense');
  const before = spent({ from: prev.from, to: cut < prev.to ? cut : prev.to });
  return before ? Math.round((spent({ from: p.from, to: running ? today : p.to }) / before - 1) * 100) : null;
}

export interface Slice { id: string; name: string; icon: string; color: string; value: number }

export function sliceByCategory(txs: Transaction[], type: Transaction['type'], catById: Map<string, Category>): Slice[] {
  const map = new Map<string, Slice>();
  for (const t of txs) {
    if (t.type !== type) continue;
    const c = catById.get(t.categoryId);
    const id = c?.id || '__none';
    const s = map.get(id) || { id, name: c?.name || 'Tanpa kategori', icon: c?.icon || '❔', color: c?.color || '#8b929e', value: 0 };
    s.value += t.amount;
    map.set(id, s);
  }
  return [...map.values()].sort((a, b) => b.value - a.value);
}
