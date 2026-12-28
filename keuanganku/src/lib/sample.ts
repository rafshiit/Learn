import 'server-only';
import { randomId } from './crypto';
import { todayLocal } from './format';
import { fallbackCategory } from './parser';
import type { Category, Transaction, TxType } from './types';

const MONTHLY: [TxType, number, string, RegExp, number][] = [
  ['income', 1, 'Gaji bulanan', /gaji/i, 8_500_000],
  ['expense', 2, 'Sewa kos', /sewa|kos|rumah|tagihan/i, 1_750_000],
  ['expense', 5, 'Listrik & internet', /tagihan/i, 520_000],
  ['income', 14, 'Proyek lepas', /transfer|lain/i, 1_600_000],
];
const DAILY: [string, RegExp, number, number][] = [
  ['Makan siang', /makan/i, 20_000, 55_000], ['Kopi', /kopi|makan/i, 18_000, 50_000], ['Ojek online', /transport/i, 10_000, 45_000],
  ['Belanja mingguan', /belanja/i, 90_000, 300_000], ['Bioskop', /hibur/i, 45_000, 150_000], ['Apotek', /sehat/i, 25_000, 120_000],
];

/** Transaksi contoh acak: 6 bulan terakhir sampai hari ini. */
export function sampleTransactions(cats: Category[]): Transaction[] {
  const today = todayLocal();
  const [y, m] = today.split('-').map(Number);
  const rand = (a: number, b: number) => a + Math.random() * (b - a);
  const out: Transaction[] = [];
  const add = (day: string, type: TxType, description: string, match: RegExp, amount: number) => {
    if (day > today) return;
    const cat = cats.find(c => c.type === type && match.test(c.name)) || fallbackCategory(type, cats);
    out.push({
      id: randomId(), date: new Date(`${day}T12:00:00+07:00`).toISOString(), type, amount: Math.round(amount / 1000) * 1000,
      categoryId: cat?.id || '', description, merchant: '', source: 'manual', sourceEmail: '', status: 'approved',
      messageId: '', subject: '', parser: 'manual', createdAt: new Date().toISOString(),
    });
  };
  for (let back = 5; back >= 0; back--) {
    const ym = new Date(Date.UTC(y, m - 1 - back, 1)).toISOString().slice(0, 7);
    const days = new Date(Date.UTC(y, m - back, 0)).getUTCDate();
    for (const [type, d, desc, match, amount] of MONTHLY) add(`${ym}-${String(d).padStart(2, '0')}`, type, desc, match, amount * rand(0.95, 1.05));
    for (let d = 1; d <= days; d++) {
      for (const [desc, match, lo, hi] of DAILY) {
        if (Math.random() < (hi > 100_000 ? 0.1 : 0.4)) add(`${ym}-${String(d).padStart(2, '0')}`, 'expense', desc, match, rand(lo, hi));
      }
    }
  }
  return out;
}
