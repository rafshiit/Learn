'use client';

import { FileSpreadsheet, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { Card, cx, Empty, PageHeader, Select } from '@/components/ui';
import { filterTx, localDay, rupiah } from '@/lib/format';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const exportBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-sm font-bold';

export default function LaporanPage() {
  const { data, filter } = useApp();
  const [status, setStatus] = useState<'approved' | 'all'>('approved');

  const summary = useMemo(() => {
    if (!data) return { rows: [], count: 0 };
    const txs = filterTx(data.transactions, { ...filter, status });
    const map = new Map<string, { income: number; expense: number; count: number }>();
    for (const t of txs) {
      const k = localDay(t.date).slice(0, 7);
      const m = map.get(k) || { income: 0, expense: 0, count: 0 };
      m[t.type] += t.amount;
      m.count++;
      map.set(k, m);
    }
    return { rows: [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])), count: txs.length };
  }, [data, filter, status]);

  if (!data) return null;

  const q = new URLSearchParams({ from: filter.from, to: filter.to, source: filter.source, status });
  const total = summary.rows.reduce((s, [, m]) => ({ income: s.income + m.income, expense: s.expense + m.expense }), { income: 0, expense: 0 });

  return (
    <>
      <PageHeader title="Laporan & Export" subtitle="Unduh riwayat transaksi sesuai filter bulan dan akun." />

      <Card className="mb-5 space-y-2">
        <FilterBar />
        <Select aria-label="Status" value={status} onChange={e => setStatus(e.target.value as typeof status)}>
          <option value="approved">Hanya yang masuk laporan</option>
          <option value="all">Termasuk perlu konfirmasi &amp; diabaikan</option>
        </Select>
        <div className="grid grid-cols-2 gap-2 pt-2">
          <a href={`/api/export?${q}&format=xlsx`} className={cx(exportBtn, 'bg-brand text-white hover:brightness-110', !summary.count && 'pointer-events-none opacity-50')}>
            <FileSpreadsheet size={16} aria-hidden /> Excel (.xlsx)
          </a>
          <a href={`/api/export?${q}&format=csv`} className={cx(exportBtn, 'border border-line hover:bg-surface-2', !summary.count && 'pointer-events-none opacity-50')}>
            <FileText size={16} aria-hidden /> CSV
          </a>
        </div>
        <p className="pt-1 text-center text-[13px] text-muted">{summary.count} transaksi akan diekspor</p>
      </Card>

      <Card title="Ringkasan per bulan">
        {summary.rows.length === 0 ? <Empty title="Tidak ada transaksi pada filter ini" /> : (
          <ul className="divide-y divide-line">
            {summary.rows.map(([ym, m]) => (
              <MonthRow key={ym} label={`${MONTHS[Number(ym.slice(5)) - 1]} ${ym.slice(0, 4)}`} {...m} />
            ))}
            <MonthRow label="Total" {...total} count={summary.count} />
          </ul>
        )}
      </Card>
    </>
  );
}

function MonthRow({ label, count, income, expense }: { label: string; count: number; income: number; expense: number }) {
  const net = income - expense;
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-bold">{label}</span><span className="text-xs text-muted tabular">{count} transaksi</span>
      </p>
      <dl className="mt-2 space-y-1 text-sm tabular [&>div]:flex [&>div]:justify-between [&_dt]:text-muted">
        <div><dt>Pemasukan</dt><dd className="font-semibold text-pos">{rupiah(income)}</dd></div>
        <div><dt>Pengeluaran</dt><dd className="font-semibold">{rupiah(expense)}</dd></div>
        <div><dt>Selisih</dt><dd className={cx('font-display text-[13px] font-bold', net < 0 && 'text-critical')}>{rupiah(net)}</dd></div>
      </dl>
    </li>
  );
}
