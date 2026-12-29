'use client';

import { CalendarDaysSolid, Check, Sparkles, X } from '@/components/icons';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { rupiah } from '@/lib/format';
import { dailyStatus, fixedCategories, idealDaily, monthlyStatus } from '@/lib/insight';
import { dayName } from '@/lib/period';
import { useApp } from './data';
import { Button, Card, cx, Ring } from './ui';

const LETTERS = ['S', 'S', 'R', 'K', 'J', 'S', 'M'];

export function useIdealDaily() {
  const { data } = useApp();
  return useMemo(() => data && idealDaily(data.transactions, fixedCategories(data.settings, data.categories), data.settings.payday), [data]);
}

/** Simpan budget harian dari tombol "Pakai ideal". */
export function useSaveDaily() {
  const { api, reload, toast } = useApp();
  const [saving, setSaving] = useState(false);
  async function save(amount: number) {
    setSaving(true);
    try {
      await api('/api/settings', { method: 'PUT', json: { dailyBudget: amount } });
      toast(`Budget harian diatur ke ${rupiah(amount)}.`);
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal menyimpan.', 'error'); }
    finally { setSaving(false); }
  }
  return { save, saving };
}

export function DailyBudgetCard() {
  const { data } = useApp();
  const ideal = useIdealDaily();
  const { save, saving } = useSaveDaily();
  if (!data) return null;
  const budget = data.settings.dailyBudget;

  if (!budget) {
    return (
      <Card>
        <div className="flex items-center gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sky-500/15 text-sky-700 dark:text-sky-300"><CalendarDaysSolid size={22} aria-hidden /></span>
          <div className="min-w-0">
            <h2 className="text-body font-semibold">Atur budget harian</h2>
            <p className="text-sub text-muted">{ideal?.perDay ? <>Ideal untukmu: <strong className="text-ink">{rupiah(ideal.perDay)}</strong>/hari</> : 'Batasi belanja sehari-hari.'}</p>
          </div>
        </div>
        <div className="mt-4 flex gap-2 *:flex-1">
          <Link href="/pengaturan#budget" className="grid h-12 place-items-center rounded-2xl border border-line text-body font-semibold hover:bg-surface-2">Atur sendiri</Link>
          {!!ideal?.perDay && <Button onClick={() => save(ideal.perDay)} loading={saving}><Sparkles size={16} aria-hidden /> Pakai ideal</Button>}
        </div>
      </Card>
    );
  }

  const { spent, week } = dailyStatus(data.transactions, fixedCategories(data.settings, data.categories), budget);
  const left = budget - spent;
  return (
    <Card>
      <h2 className="text-sub text-muted">Budget hari ini</h2>
      <p className={cx('mt-1 text-title font-semibold tabular', left < 0 && 'text-critical')}>{rupiah(Math.abs(left))} <span className="font-sans text-sub text-muted">{left < 0 ? 'lebih' : 'tersisa'}</span></p>
      <p className="mt-0.5 text-sub text-muted tabular">Terpakai {rupiah(spent)} dari {rupiah(budget)}</p>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-surface-2" role="progressbar" aria-label="Pemakaian budget hari ini" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(Math.round((spent / budget) * 100), 100)}>
        <div className={cx('h-full rounded-full', left < 0 ? 'bg-critical' : 'bg-income')} style={{ width: `${Math.min(spent / budget, 1) * 100}%` }} />
      </div>
      <ol className="mt-4 flex justify-between">
        {week.map((d, i) => (
          <li key={d.day} className="flex flex-col items-center gap-1">
            <span className={cx('grid size-9 place-items-center rounded-full',
              d.state === 'ok' ? 'bg-good/15 text-good' : d.state === 'over' ? 'bg-critical/15 text-critical' : 'border border-dashed border-muted/40',
              d.today && 'ring-2 ring-accent ring-offset-2 ring-offset-surface')}>
              {d.state === 'ok' ? <Check size={16} aria-hidden /> : d.state === 'over' ? <X size={16} aria-hidden /> : null}
            </span>
            <span className={cx('text-caption font-semibold', d.today ? 'text-ink' : 'text-muted')} aria-hidden>{LETTERS[i]}</span>
            <span className="sr-only">{dayName(d.day)}: {d.state === 'ok' ? 'sesuai budget' : d.state === 'over' ? 'melewati budget' : d.today ? 'masih berjalan' : 'belum ada data'}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sub text-muted">Sewa &amp; tagihan tidak dihitung di budget harian. <Link href="/pengaturan#budget" className="font-semibold text-accent">Ubah</Link></p>
    </Card>
  );
}

export function MonthlyBudgetCard() {
  const { data } = useApp();
  if (!data?.settings.monthlyBudget) return null;
  const { monthlyBudget, payday } = data.settings;
  const m = monthlyStatus(data.transactions, monthlyBudget, payday);
  return (
    <Card>
      <div className="flex items-center gap-5">
        <Ring used={m.used} />
        <div className="min-w-0 space-y-1">
          <h2 className="text-sub text-muted">Budget {payday === 1 ? 'bulan' : 'periode'} ini</h2>
          <p className={cx('text-title font-semibold tabular', m.left < 0 && 'text-critical')}>{rupiah(Math.abs(m.left))} <span className="font-sans text-sub text-muted">{m.left < 0 ? 'lebih' : 'tersisa'}</span></p>
          <p className="text-sub text-muted">
            {m.left > 0 ? <>Bisa belanja <strong className="text-ink">{rupiah(m.perDay)}</strong>/hari untuk {m.daysLeft} hari ke depan</> : `Budget ${rupiah(monthlyBudget)} sudah habis, ${m.daysLeft} hari lagi menuju periode baru`}
          </p>
        </div>
      </div>
    </Card>
  );
}
