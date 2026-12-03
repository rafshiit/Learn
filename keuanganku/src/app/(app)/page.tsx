'use client';

import { ArrowDownRight, ArrowUpRight, BellRing, Landmark, Plus, Scale } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { CashflowChart, CategoryDonut, type CashflowPoint, type Slice } from '@/components/charts';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { TxForm } from '@/components/tx-form';
import { Button, Card, CategoryBadge, cx, Empty, PageHeader } from '@/components/ui';
import { filterTx, fmtDate, localDay, rupiah } from '@/lib/format';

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

function Stat({ label, value, icon: Icon, tone, note }: { label: string; value: number; icon: typeof Scale; tone?: 'income' | 'expense' | 'net'; note?: string }) {
  // Angka memakai warna teks; warna seri hanya sebagai penanda di samping label.
  const color = tone === 'net' && value < 0 ? 'text-critical' : 'text-ink';
  const swatch = tone === 'income' ? 'bg-income' : tone === 'expense' ? 'bg-expense' : '';
  return (
    <div className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex items-center justify-between text-[13px] text-muted">
        <span className="flex items-center gap-2">{swatch && <span className={cx('size-2.5 rounded-sm', swatch)} aria-hidden />}{label}</span>
        <Icon size={18} aria-hidden />
      </div>
      <p className={cx('mt-2 text-[26px] font-semibold tracking-tight tabular', color)}>{rupiah(value)}</p>
      {note && <p className="mt-1 text-xs text-muted">{note}</p>}
    </div>
  );
}

export default function DashboardPage() {
  const { data, filter, catById, sourceLabel } = useApp();
  const [formOpen, setFormOpen] = useState(false);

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

    const byCat = new Map<string, Slice>();
    for (const t of approved.filter(x => x.type === 'expense')) {
      const c = catById.get(t.categoryId);
      const key = c?.id || '__none';
      const s = byCat.get(key) || { id: key, name: c?.name || 'Tanpa kategori', icon: c?.icon || '❔', color: c?.color || '#8b929e', value: 0 };
      s.value += t.amount;
      byCat.set(key, s);
    }

    return {
      income, expense, net: income - expense, balance,
      cashflow: [...map.values()], slices: [...byCat.values()],
      recent: approved.slice(0, 6),
      pending: data.transactions.filter(t => t.status === 'pending').length,
    };
  }, [data, filter, catById]);

  if (!data || !view) return null;

  return (
    <>
      <PageHeader title="Dashboard" subtitle={`${fmtDate(`${filter.from}T12:00:00+07:00`)} – ${fmtDate(`${filter.to}T12:00:00+07:00`)}`}
        actions={<Button onClick={() => setFormOpen(true)}><Plus size={16} /> Transaksi</Button>} />

      <div className="mb-6 rounded-2xl border border-line bg-surface px-4 py-3"><FilterBar /></div>

      {view.pending > 0 && (
        <Link href="/transaksi?tab=review"
          className="mb-6 flex items-center gap-3 rounded-2xl border border-accent/30 bg-accent-soft px-4 py-3 text-sm text-accent hover:brightness-105">
          <BellRing size={18} />
          <span className="flex-1"><strong>{view.pending} transaksi dari email</strong> menunggu konfirmasi sebelum masuk laporan.</span>
          <span className="font-medium">Tinjau →</span>
        </Link>
      )}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Total Pemasukan" value={view.income} icon={ArrowDownRight} tone="income" />
        <Stat label="Total Pengeluaran" value={view.expense} icon={ArrowUpRight} tone="expense" />
        <Stat label="Selisih (Net Cashflow)" value={view.net} icon={Scale} tone="net" />
        <Stat label="Saldo Akhir" value={view.balance} icon={Landmark} tone="net"
          note={filter.source === 'all' ? `Saldo awal + semua transaksi s.d. ${fmtDate(`${filter.to}T12:00:00+07:00`)}` : 'Tanpa saldo awal (filter 1 sumber)'} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card title="Pemasukan vs Pengeluaran">
          {view.income + view.expense > 0 ? <CashflowChart data={view.cashflow} />
            : <Empty title="Belum ada transaksi di periode ini">Tambahkan transaksi manual atau sinkronkan email di menu Pengaturan.</Empty>}
        </Card>
        <Card title="Pengeluaran per kategori">
          {view.slices.length ? <CategoryDonut slices={view.slices} /> : <Empty title="Belum ada pengeluaran" />}
        </Card>
      </div>

      <Card className="mt-6" title="Transaksi terbaru" action={<Link href="/transaksi" className="text-sm font-medium text-accent">Lihat semua</Link>}>
        {view.recent.length ? (
          <ul className="divide-y divide-line">
            {view.recent.map(t => {
              const c = catById.get(t.categoryId);
              return (
                <li key={t.id} className="flex items-center gap-4 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-2" aria-hidden>{c?.icon || '❔'}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{t.description || t.merchant || '(tanpa deskripsi)'}</p>
                    <p className="truncate text-xs text-muted">{fmtDate(t.date)} · {sourceLabel(t.source)}</p>
                  </div>
                  <div className="hidden sm:block"><CategoryBadge name={c?.name || 'Tanpa kategori'} color={c?.color} /></div>
                  <span className={cx('w-[130px] text-right text-sm font-semibold tabular', t.type === 'income' ? 'text-pos' : 'text-ink')}>
                    {t.type === 'income' ? '+' : '−'} {rupiah(t.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        ) : <Empty title="Belum ada transaksi" />}
      </Card>

      <TxForm open={formOpen} onClose={() => setFormOpen(false)} />
    </>
  );
}
