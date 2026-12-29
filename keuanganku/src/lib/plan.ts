import { filterTx, localDay, todayLocal } from './format';
import { addDays, daysBetween, fmt, monthIndex, periodAt, shortStart, startOf } from './period';
import type { Bill, Goal, Transaction, TxType } from './types';

// ================================================================ Target tabungan

const MAX_MONTHS = 600;
const monthStart = (idx: number) => startOf(idx, 1);

export interface GoalStatus { saved: number; left: number; used: number; /** Setoran bulanan yang masih perlu. */ months: number; /** Tanggal 1 bulan tercapai; null = lebih dari 50 tahun. */ eta: string | null; doneOn: string | null }

/** Setoran bulan ini yang sudah penuh berarti setoran berikutnya baru bulan depan. */
const paidThisMonth = (g: Goal, today: string) =>
  g.deposits.reduce((s, d) => (d.day.slice(0, 7) === today.slice(0, 7) ? s + d.amount : s), 0) >= g.monthly;

export function goalStatus(g: Goal, today = todayLocal()): GoalStatus {
  let saved = 0, doneOn: string | null = null;
  for (const d of [...g.deposits].sort((a, b) => a.day.localeCompare(b.day))) {
    saved += d.amount;
    if (!doneOn && saved >= g.target) doneOn = d.day;
  }
  const left = Math.max(g.target - saved, 0);
  const months = Math.ceil(left / g.monthly);
  const eta = !left || months > MAX_MONTHS ? null : monthStart(monthIndex(today) + months - (paidThisMonth(g, today) ? 0 : 1));
  return { saved, left, used: saved / g.target, months, eta, doneOn };
}

/** Saldo target per akhir bulan: maks. 6 bulan ke belakang, lalu perkiraan sampai tercapai (maks. 10 tahun). */
export function goalPoints(g: Goal, today = todayLocal()) {
  const now = monthIndex(today);
  const st = goalStatus(g, today);
  const first = g.deposits.reduce((m, d) => Math.min(m, monthIndex(d.day)), now);
  const from = Math.max(first - 1, now - 6);
  const to = st.eta ? Math.min(monthIndex(st.eta), now + 120) : now;
  const early = paidThisMonth(g, today) ? 0 : 1;
  return Array.from({ length: to - from + 1 }, (_, i) => {
    const idx = from + i;
    const next = monthStart(idx + 1);
    return {
      label: fmt(monthStart(idx), { month: 'short', year: '2-digit' }),
      saved: idx <= now ? g.deposits.reduce((s, d) => (d.day < next ? s + d.amount : s), 0) : undefined,
      plan: idx < now || !st.left ? undefined : idx === now ? st.saved : Math.min(st.saved + (idx - now + early) * g.monthly, g.target),
    };
  });
}

// ================================================================ Tagihan rutin

/** Penanda di transaksi bahwa tagihan ini lunas untuk bulan tertentu. Menghapus transaksinya membatalkan pembayaran. */
export const billRef = (id: string, due: string) => `bill:${id}:${due.slice(0, 7)}`;

export interface Due { bill: Bill; due: string; /** Negatif = sudah lewat. */ inDays: number }

/** Jatuh tempo pertama yang belum lunas untuk tiap tagihan, terdekat dulu. Tunggakan dicari sampai bulan lalu. */
export function upcomingBills(bills: Bill[], txs: Transaction[], today = todayLocal()): Due[] {
  const paid = new Set(txs.filter(t => t.status === 'approved' && t.messageId.startsWith('bill:')).map(t => t.messageId));
  const now = monthIndex(today);
  return bills.flatMap(bill => {
    for (let idx = now - 1; idx <= now + 24; idx++) {
      const due = startOf(idx, bill.day);
      if (due >= bill.since && !paid.has(billRef(bill.id, due))) return [{ bill, due, inDays: daysBetween(today, due) - 1 }];
    }
    return [];
  }).sort((a, b) => a.due.localeCompare(b.due) || b.bill.amount - a.bill.amount);
}

export const dueText = (n: number) => (n < 0 ? `telat ${-n} hari` : n === 0 ? 'hari ini' : n === 1 ? 'besok' : `${n} hari lagi`);

// ================================================================ Detail kategori

export interface Cause { name: string; value: number; count: number; usual: number; usualCount: number }

/**
 * Kenapa pengeluaran satu kategori naik: dibandingkan dengan rata-rata maks. 3 periode sebelumnya,
 * dihitung sampai hari yang sama supaya periode yang masih berjalan adil dibandingkan.
 */
export function explainCategory(all: Transaction[], categoryId: string, type: TxType, payday: number, day: string, source = 'all') {
  const today = todayLocal();
  const period = periodAt(payday, day);
  const running = today >= period.from && today <= period.to;
  const elapsed = daysBetween(period.from, today);
  const book = filterTx(all, { status: 'approved', source });
  const first = book.reduce((m, t) => { const d = localDay(t.date); return d < m ? d : m; }, '9999');
  const mine = book.filter(t => t.categoryId === categoryId && t.type === type);
  const total = (txs: Transaction[]) => txs.reduce((s, t) => s + t.amount, 0);

  const past = [-1, -2, -3].map(o => periodAt(payday, day, o)).filter(p => p.from >= first).map(p => {
    const cut = addDays(p.from, elapsed - 1);
    return filterTx(mine, { from: p.from, to: running && cut < p.to ? cut : p.to });
  });
  const current = filterTx(mine, period);

  const groups = new Map<string, Cause>();
  const add = (t: Transaction, now: boolean) => {
    const name = (t.merchant || t.description).trim() || 'Tanpa keterangan';
    const g = groups.get(name.toLowerCase()) || { name, value: 0, count: 0, usual: 0, usualCount: 0 };
    if (now) { g.value += t.amount; g.count++; } else { g.usual += t.amount / past.length; g.usualCount += 1 / past.length; }
    groups.set(name.toLowerCase(), g);
  };
  current.forEach(t => add(t, true));
  past.flat().forEach(t => add(t, false));

  return {
    period, running,
    total: total(current),
    /** null = belum ada periode lengkap untuk dibandingkan. */
    usual: past.length ? total(past.flat()) / past.length : null,
    causes: [...groups.values()].filter(g => g.count).sort((a, b) => b.value - a.value),
    history: [-5, -4, -3, -2, -1, 0].map(o => periodAt(payday, day, o)).map(p => ({ label: shortStart(p, payday), value: total(filterTx(mine, p)) })),
  };
}
