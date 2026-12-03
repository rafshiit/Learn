'use client';

import { AlertTriangle, CheckCircle2, OctagonAlert } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { useApp } from '@/components/data';
import { Card, cx, Input, PageHeader, StatusPill } from '@/components/ui';
import { filterTx, monthRange, rupiah, todayLocal } from '@/lib/format';
import type { Category } from '@/lib/types';

const WARN_AT = 0.8;

function statusOf(spent: number, budget: number) {
  if (!budget) return null;
  const r = spent / budget;
  if (r > 1) return { tone: 'critical' as const, label: 'Melewati batas', icon: OctagonAlert };
  if (r >= WARN_AT) return { tone: 'warning' as const, label: 'Mendekati batas', icon: AlertTriangle };
  return { tone: 'good' as const, label: 'Aman', icon: CheckCircle2 };
}

export default function AnggaranPage() {
  const { data } = useApp();
  const [month, setMonth] = useState(todayLocal().slice(0, 7));

  const rows = useMemo(() => {
    if (!data) return [];
    const range = monthRange(month);
    const txs = filterTx(data.transactions, { ...range, status: 'approved' }).filter(t => t.type === 'expense');
    return data.categories.filter(c => c.type === 'expense').map(c => ({
      cat: c,
      spent: txs.filter(t => t.categoryId === c.id).reduce((s, t) => s + t.amount, 0),
      budget: data.budgets.find(b => b.categoryId === c.id)?.amount || 0,
    })).sort((a, b) => (b.budget ? b.spent / b.budget : -1) - (a.budget ? a.spent / a.budget : -1));
  }, [data, month]);

  if (!data) return null;
  const withBudget = rows.filter(r => r.budget);
  const totalBudget = withBudget.reduce((s, r) => s + r.budget, 0);
  const totalSpent = withBudget.reduce((s, r) => s + r.spent, 0);
  const over = withBudget.filter(r => r.spent > r.budget).length;
  const near = withBudget.filter(r => r.spent <= r.budget && r.spent / r.budget >= WARN_AT).length;

  return (
    <>
      <PageHeader title="Anggaran" subtitle="Batas pengeluaran bulanan per kategori. Ketik nominal lalu tekan Enter untuk menyimpan; isi 0 untuk menghapus."
        actions={<Input type="month" aria-label="Bulan" value={month} onChange={e => e.target.value && setMonth(e.target.value)} className="w-[170px]" />} />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card><p className="text-[13px] text-muted">Total anggaran</p><p className="mt-1 text-2xl font-semibold tabular">{rupiah(totalBudget)}</p></Card>
        <Card><p className="text-[13px] text-muted">Terpakai (kategori beranggaran)</p>
          <p className="mt-1 text-2xl font-semibold tabular">{rupiah(totalSpent)}</p>
          {totalBudget > 0 && <p className="mt-1 text-xs text-muted">{Math.round((totalSpent / totalBudget) * 100)}% dari anggaran</p>}</Card>
        <Card><p className="text-[13px] text-muted">Sisa</p>
          <p className={cx('mt-1 text-2xl font-semibold tabular', totalBudget - totalSpent < 0 && 'text-critical')}>{rupiah(totalBudget - totalSpent)}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {over > 0 && <StatusPill tone="critical"><OctagonAlert size={12} /> {over} melewati batas</StatusPill>}
            {near > 0 && <StatusPill tone="warning"><AlertTriangle size={12} /> {near} mendekati batas</StatusPill>}
          </div></Card>
      </div>

      <Card>
        <ul className="divide-y divide-line">
          {rows.map(r => <BudgetRow key={r.cat.id} cat={r.cat} spent={r.spent} budget={r.budget} />)}
        </ul>
      </Card>
    </>
  );
}

function BudgetRow({ cat, spent, budget }: { cat: Category; spent: number; budget: number }) {
  const { api, reload, toast } = useApp();
  const [value, setValue] = useState(budget ? budget.toLocaleString('id-ID') : '');
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false); // cegah simpan ganda (Enter lalu blur)
  const st = statusOf(spent, budget);
  const pct = budget ? Math.min(spent / budget, 1) * 100 : 0;

  async function save() {
    const amount = Number(value.replace(/[^\d]/g, '') || 0);
    if (amount === budget || inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    try {
      await api('/api/budgets', { method: 'PUT', json: { categoryId: cat.id, amount } });
      toast(amount ? `Anggaran ${cat.name} disimpan.` : `Anggaran ${cat.name} dihapus.`);
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal menyimpan.', 'error'); }
    finally { setSaving(false); inFlight.current = false; }
  }

  const barColor = st?.tone === 'critical' ? 'bg-critical' : st?.tone === 'warning' ? 'bg-warning' : 'bg-good';

  return (
    <li className="grid gap-3 py-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <span aria-hidden>{cat.icon}</span>
          <span className="font-medium">{cat.name}</span>
          {st && <StatusPill tone={st.tone}><st.icon size={12} /> {st.label}</StatusPill>}
        </div>
        {budget ? (
          <>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round((spent / budget) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Pemakaian anggaran ${cat.name}`}>
              <div className={cx('h-full rounded-full transition-all', barColor)} style={{ width: `${pct}%` }} />
            </div>
            <p className="text-xs text-muted tabular">
              {rupiah(spent)} dari {rupiah(budget)} · <strong className="text-ink">{Math.round((spent / budget) * 100)}%</strong>
              {spent > budget ? ` · lebih ${rupiah(spent - budget)}` : ` · sisa ${rupiah(budget - spent)}`}
            </p>
          </>
        ) : (
          <p className="text-xs text-muted tabular">Terpakai {rupiah(spent)} · belum ada anggaran</p>
        )}
      </div>
      <form onSubmit={e => { e.preventDefault(); void save(); }}>
        <label className="sr-only" htmlFor={`b-${cat.id}`}>Anggaran {cat.name}</label>
        <div className="relative">
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">Rp</span>
          <Input id={`b-${cat.id}`} inputMode="numeric" placeholder="0" value={value} disabled={saving} className="pl-9 text-right tabular"
            onChange={e => { const d = e.target.value.replace(/[^\d]/g, ''); setValue(d ? Number(d).toLocaleString('id-ID') : ''); }}
            onBlur={() => void save()} />
        </div>
      </form>
    </li>
  );
}
