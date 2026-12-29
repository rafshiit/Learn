'use client';

import { AlertTriangle, CheckCircle2, OctagonAlert } from '@/components/icons';
import { useMemo, useRef, useState } from 'react';
import { useApp } from '@/components/data';
import { PeriodStepper } from '@/components/filter-bar';
import { heroRupiah } from '@/components/kit';
import { Card, cx, IconTile, Input, PageHeader, Ring, StatusPill } from '@/components/ui';
import { filterTx, rupiah } from '@/lib/format';
import { periodAt, type Range } from '@/lib/period';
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
  const [picked, setPicked] = useState<Range | null>(null);
  const payday = data?.settings.payday || 1;

  const rows = useMemo(() => {
    if (!data) return [];
    const range = picked || periodAt(payday);
    const txs = filterTx(data.transactions, { ...range, status: 'approved' }).filter(t => t.type === 'expense');
    return data.categories.filter(c => c.type === 'expense').map(c => ({
      cat: c,
      spent: txs.filter(t => t.categoryId === c.id).reduce((s, t) => s + t.amount, 0),
      budget: data.budgets.find(b => b.categoryId === c.id)?.amount || 0,
    })).sort((a, b) => (b.budget ? b.spent / b.budget : -1) - (a.budget ? a.spent / a.budget : -1));
  }, [data, picked, payday]);

  if (!data) return null;
  const withBudget = rows.filter(r => r.budget);
  const totalBudget = withBudget.reduce((s, r) => s + r.budget, 0);
  const totalSpent = withBudget.reduce((s, r) => s + r.spent, 0);
  const used = totalBudget ? totalSpent / totalBudget : 0;
  const over = withBudget.filter(r => r.spent > r.budget).length;
  const near = withBudget.filter(r => r.spent <= r.budget && r.spent / r.budget >= WARN_AT).length;

  return (
    <>
      <PageHeader title="Anggaran" subtitle="Batas pengeluaran bulanan per kategori. Ketik nominal lalu tekan Enter untuk menyimpan; isi 0 untuk menghapus." />
      <div className="lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-x-12 lg:gap-y-6">
      <div className="lg:sticky lg:top-8 max-lg:flex max-lg:flex-col-reverse">
      <div className="mb-3 lg:mb-4"><PeriodStepper range={picked || periodAt(payday)} onChange={setPicked} /></div>

      <Card className="mb-3 lg:mb-5">
        <p className="text-sub text-muted">Sisa anggaran</p>
        <p className={cx('text-display font-bold tracking-tight tabular', totalBudget - totalSpent < 0 && 'text-critical')}>{heroRupiah(totalBudget - totalSpent)}</p>
        <div className="mt-3 flex items-center gap-5">
          <Ring used={used} warnAt={WARN_AT} />
          <div className="min-w-0">
            <p className="text-sub text-muted tabular">Terpakai {rupiah(totalSpent)} dari {rupiah(totalBudget)} (kategori beranggaran)</p>
          </div>
        </div>
        {over + near > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {over > 0 && <StatusPill tone="critical"><OctagonAlert size={12} /> {over} melewati batas</StatusPill>}
            {near > 0 && <StatusPill tone="warning"><AlertTriangle size={12} /> {near} mendekati batas</StatusPill>}
          </div>
        )}
      </Card>
      </div>

      <Card>
        <ul className="divide-y divide-line">
          {rows.map(r => <BudgetRow key={r.cat.id} cat={r.cat} spent={r.spent} budget={r.budget} />)}
        </ul>
      </Card>
      </div>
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
    <li className="grid gap-3 py-5 first:pt-0 last:pb-0 xl:grid-cols-[minmax(0,1fr)_200px] xl:items-center xl:gap-6">
      <div className="min-w-0 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <IconTile icon={cat.icon} color={cat.color} />
          <span className="text-body font-semibold">{cat.name}</span>
          {st && <StatusPill tone={st.tone}><st.icon size={12} /> {st.label}</StatusPill>}
        </div>
        {budget ? (
          <>
            <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-valuenow={Math.round((spent / budget) * 100)} aria-valuemin={0} aria-valuemax={100} aria-label={`Pemakaian anggaran ${cat.name}`}>
              <div className={cx('h-full rounded-full transition-all', barColor)} style={{ width: `${pct}%` }} />
            </div>
            <p className="text-sub text-muted tabular">
              {rupiah(spent)} dari {rupiah(budget)} · <strong className="text-ink">{Math.round((spent / budget) * 100)}%</strong>
              {spent > budget ? ` · lebih ${rupiah(spent - budget)}` : ` · sisa ${rupiah(budget - spent)}`}
            </p>
          </>
        ) : (
          <p className="text-sub text-muted tabular">Terpakai {rupiah(spent)} · belum ada anggaran</p>
        )}
      </div>
      <form onSubmit={e => { e.preventDefault(); void save(); }}>
        <label className="sr-only" htmlFor={`b-${cat.id}`}>Anggaran {cat.name}</label>
        <div className="relative">
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sub text-muted">Rp</span>
          <Input id={`b-${cat.id}`} inputMode="numeric" placeholder="0" value={value} disabled={saving} className="pl-11 text-right tabular"
            onChange={e => { const d = e.target.value.replace(/[^\d]/g, ''); setValue(d ? Number(d).toLocaleString('id-ID') : ''); }}
            onBlur={() => void save()} />
        </div>
      </form>
    </li>
  );
}
