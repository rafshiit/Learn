'use client';

import { FileSpreadsheet, FileText } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { Card, cx, Empty, PageHeader, Select } from '@/components/ui';
import { filterTx, localDay, rupiah } from '@/lib/format';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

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

      <Card className="mb-6">
        <div className="flex flex-wrap items-center gap-3">
          <FilterBar />
          <Select aria-label="Status" value={status} onChange={e => setStatus(e.target.value as typeof status)} className="w-auto">
            <option value="approved">Hanya yang masuk laporan</option>
            <option value="all">Termasuk perlu konfirmasi &amp; diabaikan</option>
          </Select>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line pt-5">
          <a href={`/api/export?${q}&format=xlsx`} className={cx('inline-flex h-10 items-center gap-2 rounded-lg bg-accent px-4 text-sm font-medium text-white hover:brightness-110', !summary.count && 'pointer-events-none opacity-50')}>
            <FileSpreadsheet size={16} /> Export Excel (.xlsx)
          </a>
          <a href={`/api/export?${q}&format=csv`} className={cx('inline-flex h-10 items-center gap-2 rounded-lg border border-line px-4 text-sm font-medium hover:bg-surface-2', !summary.count && 'pointer-events-none opacity-50')}>
            <FileText size={16} /> Export CSV
          </a>
          <span className="text-sm text-muted">{summary.count} transaksi akan diekspor</span>
        </div>
      </Card>

      <Card title="Ringkasan per bulan">
        {summary.rows.length === 0 ? <Empty title="Tidak ada transaksi pada filter ini" /> : (
          <div className="-mx-5 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead>
                <tr className="border-y border-line bg-surface-2 text-left text-xs text-muted">
                  <th className="px-5 py-2.5 font-medium">Bulan</th>
                  <th className="py-2.5 text-right font-medium">Transaksi</th>
                  <th className="py-2.5 text-right font-medium">Pemasukan</th>
                  <th className="py-2.5 text-right font-medium">Pengeluaran</th>
                  <th className="px-5 py-2.5 text-right font-medium">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular">
                {summary.rows.map(([ym, m]) => (
                  <tr key={ym}>
                    <td className="px-5 py-3 font-medium">{MONTHS[Number(ym.slice(5)) - 1]} {ym.slice(0, 4)}</td>
                    <td className="py-3 text-right text-muted">{m.count}</td>
                    <td className="py-3 text-right text-pos">{rupiah(m.income)}</td>
                    <td className="py-3 text-right">{rupiah(m.expense)}</td>
                    <td className={cx('px-5 py-3 text-right font-semibold', m.income - m.expense < 0 && 'text-critical')}>{rupiah(m.income - m.expense)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-line font-semibold tabular">
                  <td className="px-5 py-3">Total</td>
                  <td className="py-3 text-right">{summary.count}</td>
                  <td className="py-3 text-right text-pos">{rupiah(total.income)}</td>
                  <td className="py-3 text-right">{rupiah(total.expense)}</td>
                  <td className={cx('px-5 py-3 text-right', total.income - total.expense < 0 && 'text-critical')}>{rupiah(total.income - total.expense)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
