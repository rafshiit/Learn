'use client';

import { ChevronLeft, ChevronRight } from '@/components/icons';
import { todayLocal } from '@/lib/format';
import { periodAt, rangeLabel, type Range } from '@/lib/period';
import { useApp, type GlobalFilter } from './data';
import { Input, Select } from './ui';

function presets(payday: number): { key: string; label: string; range: Range }[] {
  const year = todayLocal().slice(0, 4);
  const now = periodAt(payday);
  const back = (n: number) => periodAt(payday, undefined, -n);
  const unit = payday === 1 ? 'bulan' : 'periode', Unit = payday === 1 ? 'Bulan' : 'Periode';
  return [
    { key: 'this', label: `${Unit} ini`, range: now },
    { key: 'last', label: `${Unit} lalu`, range: back(1) },
    { key: '3m', label: `3 ${unit} terakhir`, range: { from: back(2).from, to: now.to } },
    { key: '6m', label: `6 ${unit} terakhir`, range: { from: back(5).from, to: now.to } },
    { key: 'year', label: 'Tahun ini', range: { from: `${year}-01-01`, to: `${year}-12-31` } },
  ];
}

/** Pindah antar periode: ‹ Desember 2026 › */
export function PeriodStepper({ range, onChange }: { range: Range; onChange: (r: Range) => void }) {
  const { data } = useApp();
  const payday = data?.settings.payday || 1;
  const next = periodAt(payday, range.to, 1);
  const btn = 'grid h-full w-12 shrink-0 place-items-center rounded-2xl hover:bg-surface-2 disabled:opacity-30 focus-visible:outline-2 focus-visible:outline-accent';
  return (
    <div className="flex h-12 items-center justify-between rounded-2xl border border-line bg-surface">
      <button type="button" className={btn} aria-label="Periode sebelumnya" onClick={() => onChange(periodAt(payday, range.from, -1))}><ChevronLeft size={18} /></button>
      <span className="text-center text-body font-semibold" aria-live="polite">{rangeLabel(range)}</span>
      <button type="button" className={btn} aria-label="Periode berikutnya" disabled={next.from > todayLocal()} onClick={() => onChange(next)}><ChevronRight size={18} /></button>
    </div>
  );
}

/** Filter global: rentang tanggal + sumber akun. Disimpan di browser & dipakai lintas halaman. */
export function FilterBar({ value, onChange, showSource = true }: { value?: GlobalFilter; onChange?: (f: GlobalFilter) => void; showSource?: boolean }) {
  const app = useApp();
  const f = value || app.filter;
  const set = onChange || app.setFilter;
  const ps = presets(app.data?.settings.payday || 1);
  const active = ps.find(p => p.range.from === f.from && p.range.to === f.to)?.key || 'custom';

  return (
    // Melebar jadi 2–3 kolom mengikuti lebar wadahnya, bukan lebar layar (dipakai juga di kolom samping yang sempit).
    <div className="@container"><div className="space-y-2 @2xl:grid @2xl:grid-cols-2 @2xl:items-center @2xl:gap-2 @2xl:space-y-0 @4xl:grid-cols-3">
      <div className="@2xl:col-span-2 @4xl:col-span-1"><PeriodStepper range={f} onChange={r => set({ ...f, ...r })} /></div>
      <div className={showSource ? 'grid grid-cols-2 gap-2' : ''}>
        <Select aria-label="Rentang tanggal" value={active} className="min-w-0 max-lg:pl-3"
          onChange={e => { const p = ps.find(x => x.key === e.target.value); if (p) set({ ...f, ...p.range }); }}>
          {ps.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          <option value="custom" disabled={active !== 'custom'}>Kustom</option>
        </Select>
        {showSource && <SourceSelect value={f.source} onChange={source => set({ ...f, source })} />}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Input type="date" aria-label="Dari tanggal" value={f.from} max={f.to} className="min-w-0 max-lg:px-3"
          onChange={e => e.target.value && set({ ...f, from: e.target.value })} />
        <Input type="date" aria-label="Sampai tanggal" value={f.to} min={f.from} className="min-w-0 max-lg:px-3"
          onChange={e => e.target.value && set({ ...f, to: e.target.value })} />
      </div>
    </div></div>
  );
}

export function SourceSelect({ value, onChange, includeAll = true }: { value: string; onChange: (v: string) => void; includeAll?: boolean }) {
  const { data } = useApp();
  return (
    <Select aria-label="Sumber akun" value={value} onChange={e => onChange(e.target.value)} className="min-w-0 max-lg:pl-3">
      {includeAll && <option value="all">Semua akun</option>}
      {data?.accounts.map((a, i) => <option key={a.id} value={a.id}>Google {i + 1} · {a.email}</option>)}
      <option value="manual">Input manual</option>
    </Select>
  );
}
