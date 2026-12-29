'use client';

import { FileSpreadsheet, FileText } from '@/components/icons';
import { useMemo, useState } from 'react';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { heroRupiah } from '@/components/kit';
import { Card, cx, Empty, MainNumber, PageHeader, Select, ThumbBar, ThumbSpacer } from '@/components/ui';
import { downloadBlob } from '@/lib/download';
import { filterTx, localDay, rupiah } from '@/lib/format';
import { rangeLabel } from '@/lib/period';

const MONTHS = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

const exportBtn = 'inline-flex h-12 items-center justify-center gap-2 rounded-2xl px-4 text-body font-semibold disabled:opacity-50';
const primary = 'bg-primary text-on-primary hover:opacity-90';
const secondary = 'solid border border-line max-lg:bg-surface hover:bg-surface-2';
const xlsxLabel = <><FileSpreadsheet size={16} aria-hidden /> Excel (.xlsx)</>;
const csvLabel = <><FileText size={16} aria-hidden /> CSV</>;

export default function LaporanPage() {
  const { data, filter, mode, toast } = useApp();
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

  // Tanpa login: file dibuat di browser, data tidak dikirim ke server.
  async function exportLocal(format: 'csv' | 'xlsx') {
    try {
      const { exportName, exportRows, toCsv, toXlsx } = await import('@/lib/export-file');
      const query = { ...filter, status };
      const rows = exportRows(data!.transactions, data!.categories, data!.accounts, query);
      downloadBlob(new Blob([format === 'csv' ? toCsv(rows) : await toXlsx(rows)]), exportName(query, format));
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal membuat file.', 'error'); }
  }

  const q = new URLSearchParams({ from: filter.from, to: filter.to, source: filter.source, status });
  const total = summary.rows.reduce((s, [, m]) => ({ income: s.income + m.income, expense: s.expense + m.expense }), { income: 0, expense: 0 });

  return (
    <>
      <PageHeader title="Laporan & Export" subtitle="Unduh riwayat transaksi sesuai filter bulan dan akun." />
      <MainNumber label={`Selisih ${rangeLabel(filter)}`} value={`${total.income < total.expense ? '−' : '+'} ${heroRupiah(Math.abs(total.income - total.expense))}`} note={`${summary.count} transaksi siap diunduh`} />

      <div className="lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-x-12 lg:gap-y-6">
      <Card className="mb-3 space-y-2 lg:sticky lg:top-8 lg:mb-0">
        <FilterBar />
        <Select className="max-lg:pl-3" aria-label="Status" value={status} onChange={e => setStatus(e.target.value as typeof status)}>
          <option value="approved">Hanya yang masuk laporan</option>
          <option value="all">Termasuk perlu konfirmasi &amp; diabaikan</option>
        </Select>
        <ThumbBar className="grid grid-cols-2 gap-2 lg:pt-2">
          {mode === 'cloud' ? <>
            <a href={`/api/export?${q}&format=xlsx`} className={cx(exportBtn, primary, !summary.count && 'pointer-events-none opacity-50')}>{xlsxLabel}</a>
            <a href={`/api/export?${q}&format=csv`} className={cx(exportBtn, secondary, !summary.count && 'pointer-events-none opacity-50')}>{csvLabel}</a>
          </> : <>
            <button type="button" onClick={() => exportLocal('xlsx')} disabled={!summary.count} className={cx(exportBtn, primary)}>{xlsxLabel}</button>
            <button type="button" onClick={() => exportLocal('csv')} disabled={!summary.count} className={cx(exportBtn, secondary)}>{csvLabel}</button>
          </>}
        </ThumbBar>
        <p className="pt-1 text-center text-sub max-lg:hidden text-muted">{summary.count} transaksi akan diekspor</p>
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
      </div>
      <ThumbSpacer />
    </>
  );
}

function MonthRow({ label, count, income, expense }: { label: string; count: number; income: number; expense: number }) {
  const net = income - expense;
  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <p className="flex items-baseline justify-between gap-3">
        <span className="text-body font-semibold">{label}</span><span className="text-sub text-muted tabular">{count} transaksi</span>
      </p>
      <dl className="mt-2 space-y-1 text-body tabular [&>div]:flex [&>div]:justify-between [&_dt]:text-muted">
        <div><dt>Pemasukan</dt><dd className="font-semibold text-pos">{rupiah(income)}</dd></div>
        <div><dt>Pengeluaran</dt><dd className="font-semibold">{rupiah(expense)}</dd></div>
        <div><dt>Selisih</dt><dd className={cx('font-semibold', net < 0 && 'text-critical')}>{rupiah(net)}</dd></div>
      </dl>
    </li>
  );
}
