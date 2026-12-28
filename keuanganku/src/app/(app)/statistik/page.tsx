'use client';

import { CalendarDays, Flame, PiggyBank } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CashflowChart, CategoryDonut } from '@/components/charts';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { Card, cx, Empty, PageHeader, Segmented } from '@/components/ui';
import { filterTx, localDay, rupiah, todayLocal } from '@/lib/format';
import { sliceByCategory, sumOf } from '@/lib/insight';
import { dayName, daysBetween, periodAt, shortStart } from '@/lib/period';
import type { TxType } from '@/lib/types';

export default function StatistikPage() {
  const { data, filter, catById } = useApp();
  const [type, setType] = useState<TxType>('expense');

  const view = useMemo(() => {
    if (!data) return null;
    const { payday } = data.settings;
    const approved = filterTx(data.transactions, { source: filter.source, status: 'approved' });
    const txs = filterTx(approved, filter);
    const income = sumOf(txs, 'income'), expense = sumOf(txs, 'expense');
    const today = todayLocal();
    const end = filter.to < today ? filter.to : today;

    const perDay = new Map<string, number>();
    for (const t of txs) if (t.type === 'expense') perDay.set(localDay(t.date), (perDay.get(localDay(t.date)) || 0) + t.amount);
    const top = [...perDay.entries()].sort((a, b) => b[1] - a[1])[0];

    const last = filter.to < today ? filter.to : today;
    const history = [-5, -4, -3, -2, -1, 0].map(o => {
      const p = periodAt(payday, last, o);
      const part = filterTx(approved, p);
      return { label: shortStart(p, payday), income: sumOf(part, 'income'), expense: sumOf(part, 'expense') };
    });
    return {
      slices: { income: sliceByCategory(txs, 'income', catById), expense: sliceByCategory(txs, 'expense', catById) },
      average: end >= filter.from ? expense / daysBetween(filter.from, end) : 0,
      saving: income ? Math.round(((income - expense) / income) * 100) : null,
      top, history,
    };
  }, [data, filter, catById]);

  if (!view) return null;

  return (
    <>
      <PageHeader title="Statistik" subtitle="Ke mana uangmu pergi?" />
      <div className="space-y-4">
        <FilterBar />

        <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-5 lg:space-y-0">
        <Card className="space-y-5">
          <Segmented value={type} onChange={setType} options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]} />
          {view.slices[type].length ? <CategoryDonut slices={view.slices[type]} /> : <Empty title={`Belum ada ${type === 'expense' ? 'pengeluaran' : 'pemasukan'} di periode ini`} />}
        </Card>

        <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <Fact icon={CalendarDays} tint="bg-sky-500/15 text-sky-700 dark:text-sky-300" label="Rata-rata harian" value={rupiah(view.average)} />
          <Fact icon={PiggyBank} tint="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" label="Rasio tabungan"
            value={view.saving === null ? '–' : `${view.saving}%`} tone={view.saving === null ? '' : view.saving < 0 ? 'text-critical' : 'text-pos'} />
        </div>

        {view.top && (
          <Card>
            <div className="flex items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-orange-500/15 text-orange-700 dark:text-orange-300"><Flame size={20} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-muted">Hari paling boros</p>
                <p className="text-sm font-bold">{dayName(view.top[0])}</p>
              </div>
              <span className="shrink-0 font-display text-[15px] font-bold text-critical tabular">{rupiah(view.top[1])}</span>
            </div>
          </Card>
        )}

        <Card title={data!.settings.payday === 1 ? '6 bulan terakhir' : '6 periode terakhir'}><CashflowChart data={view.history} /></Card>
        </div>
        </div>
      </div>
    </>
  );
}

function Fact({ icon: Icon, tint, label, value, tone }: { icon: typeof Flame; tint: string; label: string; value: string; tone?: string }) {
  return (
    <Card className="min-w-0 p-4!">
      <span className={cx('grid size-9 place-items-center rounded-xl', tint)}><Icon size={18} aria-hidden /></span>
      <p className="mt-3 text-xs text-muted">{label}</p>
      <p className={cx('font-display text-[15px] font-bold tabular sm:text-[17px]', tone)}>{value}</p>
    </Card>
  );
}
