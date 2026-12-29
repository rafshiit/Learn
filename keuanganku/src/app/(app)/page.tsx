'use client';

import { ArrowDownLeftSolid, ArrowUpRightSolid, Eye, EyeOff, type Icon as IconType } from '@/components/icons';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Avatar, useAddTx } from '@/components/app-shell';
import { ImportLocal } from '@/components/connect';
import { DailyBudgetCard, MonthlyBudgetCard } from '@/components/budget-cards';
import { BalanceLine, CashflowChart, CategoryBars, type CashflowPoint } from '@/components/charts';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { Card, cx, Empty, IconTile, Mascot } from '@/components/ui';
import { filterTx, fmtDate, localDay, rupiah, todayLocal, TZ } from '@/lib/format';
import { dailyStatus, fixedCategories, monthlyStatus, sliceByCategory, spendingChange } from '@/lib/insight';
import type { AppData } from '@/components/data';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function buckets(from: string, to: string): { key: string; label: string }[] {
  const start = new Date(`${from}T00:00:00Z`), end = new Date(`${to}T00:00:00Z`);
  const days = Math.round((+end - +start) / 864e5) + 1;
  const out: { key: string; label: string }[] = [];
  if (days <= 62) {
    for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      out.push({ key: d.toISOString().slice(0, 10), label: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}` });
    }
  } else {
    for (let d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1)); d <= end; d.setUTCMonth(d.getUTCMonth() + 1)) {
      out.push({ key: d.toISOString().slice(0, 7), label: `${MONTHS[d.getUTCMonth()]} ${String(d.getUTCFullYear()).slice(2)}` });
    }
  }
  return out;
}

function greeting() {
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  return h < 11 ? 'Selamat pagi' : h < 15 ? 'Selamat siang' : h < 18 ? 'Selamat sore' : 'Selamat malam';
}

const HIDE_KEY = 'kk_hide_balance';
const MASK = 'Rp ••••••';

function HeroStat({ label, value, icon: Icon, tone, onClick }: { label: string; value: string; icon: IconType; tone: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} title={`Tambah ${label.toLowerCase()}`}
      className="-m-2 min-w-0 rounded-2xl p-2 text-left transition hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent">
      <span className="flex items-center gap-2 text-xs font-bold">
        <span className={cx('grid size-5 shrink-0 place-items-center rounded-full bg-white', tone)}><Icon size={13} aria-hidden /></span>{label}
      </span>
      <span className="mt-1.5 block text-sm font-bold tabular min-[380px]:text-base sm:text-[17px]">{value}</span>
      <span className="sr-only">. Ketuk untuk menambah {label.toLowerCase()}</span>
    </button>
  );
}

/** Kalimat maskot: hal paling mendesak dulu. */
function mascotLine(data: AppData, net: number): string {
  const { dailyBudget, monthlyBudget, payday } = data.settings;
  if (dailyBudget) {
    const left = dailyBudget - dailyStatus(data.transactions, fixedCategories(data.settings, data.categories), dailyBudget).spent;
    return left < 0 ? 'Budget hari ini sudah lewat. Besok mulai lagi, ya.' : `Hari ini masih bisa belanja ${rupiah(left)}.`;
  }
  if (monthlyBudget) {
    const m = monthlyStatus(data.transactions, monthlyBudget, payday);
    return m.left > 0 ? `Kamu masih bisa belanja ${rupiah(m.perDay)} per hari.` : 'Budget periode ini sudah habis.';
  }
  return net >= 0 ? 'Pemasukan menutup pengeluaran di periode ini.' : 'Pengeluaran melebihi pemasukan di periode ini.';
}

export default function DashboardPage() {
  const { data, filter, catById, sourceLabel } = useApp();
  const addTx = useAddTx();
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca preferensi tersimpan sekali setelah mount
    setHidden(localStorage.getItem(HIDE_KEY) === '1');
  }, []);
  const toggleHidden = () => {
    setHidden(!hidden);
    localStorage.setItem(HIDE_KEY, hidden ? '0' : '1');
  };

  const view = useMemo(() => {
    if (!data) return null;
    const approved = filterTx(data.transactions, { ...filter, status: 'approved' });
    const income = approved.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = approved.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const upToEnd = filterTx(data.transactions, { to: filter.to, source: filter.source, status: 'approved' });
    const balance = (filter.source === 'all' ? data.settings.openingBalance : 0)
      + upToEnd.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);

    const bs = buckets(filter.from, filter.to);
    const daily = bs[0]?.key.length === 10;
    const map = new Map<string, CashflowPoint>(bs.map(b => [b.key, { label: b.label, income: 0, expense: 0 }]));
    for (const t of approved) {
      const k = daily ? localDay(t.date) : localDay(t.date).slice(0, 7);
      const p = map.get(k);
      if (p) p[t.type] += t.amount;
    }

    // Saldo berjalan per titik; hari yang belum terjadi tidak digambar.
    const flows = [...map.entries()].filter(([k]) => k <= todayLocal().slice(0, k.length));
    const start = balance - (income - expense);
    const line = flows.map((_, i) => flows.slice(0, i + 1).reduce((s, [, p]) => s + p.income - p.expense, start));

    return {
      line,
      income, expense, net: income - expense, balance,
      cashflow: [...map.values()], slices: sliceByCategory(approved, 'expense', catById),
      change: spendingChange(data.transactions, filter, data.settings.payday, filter.source),
      recent: approved.slice(0, 6),
      pending: data.transactions.filter(t => t.status === 'pending').length,
    };
  }, [data, filter, catById]);

  if (!data || !view) return null;

  const money = (n: number) => (hidden ? MASK : rupiah(n));
  const amount = money(view.balance);
  const bubble = 'mb-3 block solid w-fit -rotate-2 rounded-2xl rounded-tl-md border border-line bg-surface px-4 py-2.5 text-[13px] font-semibold shadow-soft lg:mb-4';
  const notice = view.pending > 0 ? (
    <Link href="/transaksi?tab=review" className={bubble}>
      {view.pending} transaksi dari email menunggu konfirmasi. <span className="text-accent">Tinjau →</span>
    </Link>
  ) : view.income + view.expense > 0 && (
    <p className={bubble}>{mascotLine(data, view.net)}</p>
  );

  return (
    <>
      <header className="mb-3 flex items-center gap-3">
        <Mascot className="lg:hidden" />
        <div className="min-w-0 flex-1">
          <p className="text-sm text-muted">{greeting()}</p>
          <h1 className="truncate font-display text-[22px] font-bold leading-tight tracking-tight">{data.settings.nickname || data.me.name.split(' ')[0] || 'Keuanganku'}</h1>
        </div>
        <Link href="/pengaturan" aria-label="Pengaturan" className="rounded-2xl ring-4 ring-surface shadow-soft lg:hidden"><Avatar className="size-12" /></Link>
      </header>

      <div className="max-lg:hidden">{notice}</div>

      <ImportLocal />

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_340px] xl:grid-cols-[minmax(0,1fr)_400px] lg:gap-x-12 lg:gap-y-6">
      <section className="mb-5 space-y-4 lg:mb-0 lg:flex lg:flex-col">
        <div>
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-muted">Saldo Akhir</h2>
            <button type="button" onClick={toggleHidden} aria-pressed={hidden} aria-label="Sembunyikan saldo"
              className="grid size-10 place-items-center rounded-full bg-surface-2 hover:brightness-110 focus-visible:outline-2 focus-visible:outline-accent">{hidden ? <EyeOff size={18} /> : <Eye size={18} />}</button>
          </div>
          <p className={cx('mt-1 font-display font-bold tracking-tight tabular',
            amount.length > 17 ? 'text-xl sm:text-2xl' : amount.length > 13 ? 'text-2xl sm:text-3xl' : 'text-[32px] max-sm:leading-tight sm:text-4xl')}>{amount}</p>
          <p className="mt-1.5 text-xs font-medium">
            {filter.source === 'all' ? `Saldo awal + semua transaksi s.d. ${fmtDate(`${filter.to}T12:00:00+07:00`)}` : 'Tanpa saldo awal (filter 1 sumber)'}
          </p>
          {view.change !== null && (
            <p className="mt-1 text-xs font-medium">Pengeluaran {view.change === 0 ? 'sama dengan' : <>{view.change > 0 ? 'naik' : 'turun'} <strong>{Math.abs(view.change)}%</strong> dari</>} periode lalu di hari yang sama</p>
          )}
        </div>
        <BalanceLine points={view.line} />
        <div className="grid grid-cols-2 gap-6">
          <HeroStat label="Pemasukan" value={money(view.income)} icon={ArrowDownLeftSolid} tone="text-emerald-700" onClick={() => addTx('income')} />
          <HeroStat label="Pengeluaran" value={money(view.expense)} icon={ArrowUpRightSolid} tone="text-rose-600" onClick={() => addTx('expense')} />
        </div>
        <p className="flex items-baseline justify-between gap-3 text-xs font-bold">
          Selisih periode ini <span className="text-[15px] tabular">{hidden ? MASK : `${view.net < 0 ? '−' : '+'} ${rupiah(Math.abs(view.net))}`}</span>
        </p>
      </section>
      <div className="lg:hidden">{notice}</div>

      <div className="space-y-3 lg:contents lg:space-y-0">
        <div className="space-y-3 lg:space-y-5">
          <DailyBudgetCard />
          <MonthlyBudgetCard />
          <FilterBar />
        </div>

        <Card title="Pemasukan vs Pengeluaran">
          {view.income + view.expense > 0 ? <CashflowChart data={view.cashflow} />
            : <Empty title="Belum ada transaksi di periode ini">Ketuk tombol + untuk mencatat, atau sinkronkan email di Pengaturan.</Empty>}
        </Card>

        {/* Di ponsel pertanyaan ini dijawab layar Statistik. */}
        <Card className="max-lg:hidden" title="Pengeluaran terbesar" action={<Link href="/statistik" className="shrink-0 text-[13px] font-bold text-accent">Detail</Link>}>
          {view.slices.length ? <CategoryBars slices={view.slices.slice(0, 4)} total={view.expense} /> : <Empty title="Belum ada pengeluaran" />}
        </Card>

        <Card className="lg:col-span-2" title="Transaksi terbaru" action={<Link href="/transaksi" className="shrink-0 text-[13px] font-bold text-accent">Lihat semua</Link>}>
          {view.recent.length ? (
            <ul className="space-y-4 lg:grid lg:grid-cols-2 lg:gap-x-10 lg:gap-y-4 lg:space-y-0">
              {view.recent.map(t => {
                const c = catById.get(t.categoryId);
                return (
                  <li key={t.id} className="flex items-center gap-3">
                    <IconTile icon={c?.icon} color={c?.color} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[15px] font-semibold">{t.description || t.merchant || '(tanpa deskripsi)'}</p>
                      <p className="truncate text-xs text-muted">{c?.name || 'Tanpa kategori'} · {fmtDate(t.date)} · {sourceLabel(t.source)}</p>
                    </div>
                    <span className={cx('shrink-0 text-[15px] font-bold tabular', t.type === 'income' && 'text-pos')}>
                      {t.type === 'income' ? '+' : '−'} {rupiah(t.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : <Empty title="Belum ada transaksi" />}
        </Card>
      </div>
      </div>
    </>
  );
}
