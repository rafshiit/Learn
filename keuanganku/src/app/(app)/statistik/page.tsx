'use client';

import { CalendarDaysSolid, FlameSolid, CoinsSolid, type Icon as IconType } from '@/components/icons';
import { useMemo, useState } from 'react';
import { CashflowChart, CategoryDonut } from '@/components/charts';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { heroRupiah } from '@/components/kit';
import { Card, cx, Empty, MainNumber, PageHeader, Segmented } from '@/components/ui';
import { filterTx, localDay, rupiah, todayLocal } from '@/lib/format';
import { sliceByCategory, sumOf } from '@/lib/insight';
import { dayName, daysBetween, periodAt, shortStart, rangeLabel } from '@/lib/period';
import type { TxType } from '@/lib/types';

export default function StatistikPage() {
  const { data, filter, catById } = useApp();
  const [type, setType] = useState<TxType>('expense');
  const [chart, setChart] = useState<'category' | 'trend'>('category');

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
      <MainNumber label={`${type === 'expense' ? 'Pengeluaran' : 'Pemasukan'} ${rangeLabel(filter)}`} value={heroRupiah(view.slices[type].reduce((s, x) => s + x.value, 0))} />
      <div data-hero-tall className="space-y-3 lg:space-y-4">
        <FilterBar />
        {/* Ponsel: satu chart besar per layar, pilih kategori atau tren. */}
        <div className="lg:hidden">
          <Segmented value={chart} onChange={setChart} options={[{ value: 'category', label: 'Per kategori' }, { value: 'trend', label: 'Tren' }]} />
        </div>

        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12 lg:gap-y-6 lg:space-y-0">
        <Card className={cx('space-y-5 lg:pt-0', chart !== 'category' && 'max-lg:hidden')}>
          <Segmented value={type} onChange={setType} options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]} />
          {view.slices[type].length ? <CategoryDonut slices={view.slices[type]} /> : <Empty title={`Belum ada ${type === 'expense' ? 'pengeluaran' : 'pemasukan'} di periode ini`} />}
        </Card>

        <div className="flex flex-col gap-3 lg:gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Fact icon={CalendarDaysSolid} tint="bg-sky-500/15 text-sky-700 dark:text-sky-300" label="Rata-rata harian" value={rupiah(view.average)} />
          <Fact icon={CoinsSolid} tint="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" label="Rasio tabungan"
            value={view.saving === null ? '–' : `${view.saving}%`} tone={view.saving === null ? '' : view.saving < 0 ? 'text-critical' : 'text-pos'} />
        </div>

        {view.top && (
          <Card raised>
            <div className="flex items-center gap-4">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-orange-500/15 text-orange-700 dark:text-orange-300"><FlameSolid size={20} aria-hidden /></span>
              <div className="min-w-0 flex-1">
                <p className="text-sub text-muted">Hari paling boros</p>
                <p className="text-body font-semibold">{dayName(view.top[0])}</p>
              </div>
              <span className="shrink-0 text-body font-semibold text-critical tabular">{rupiah(view.top[1])}</span>
            </div>
          </Card>
        )}

        <Card className={chart === 'trend' ? 'max-lg:order-first' : 'max-lg:hidden'} title={data!.settings.payday === 1 ? '6 bulan terakhir' : '6 periode terakhir'}><CashflowChart data={view.history} /></Card>
        </div>
        </div>
      </div>
    </>
  );
}

function Fact({ icon: Icon, tint, label, value, tone }: { icon: IconType; tint: string; label: string; value: string; tone?: string }) {
  return (
    <Card className="min-w-0">
      <span className={cx('grid size-9 place-items-center rounded-xl', tint)}><Icon size={18} aria-hidden /></span>
      <p className="mt-3 text-sub text-muted">{label}</p>
      <p className={cx('text-body font-semibold tabular', tone)}>{value}</p>
    </Card>
  );
}
