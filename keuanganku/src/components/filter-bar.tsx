'use client';

import { CalendarRange } from 'lucide-react';
import { monthRange, todayLocal } from '@/lib/format';
import { useApp, type GlobalFilter } from './data';
import { Input, Select } from './ui';

function shiftMonth(ym: string, delta: number) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function presets(): { key: string; label: string; range: { from: string; to: string } }[] {
  const today = todayLocal();
  const ym = today.slice(0, 7);
  return [
    { key: 'this', label: 'Bulan ini', range: monthRange(ym) },
    { key: 'last', label: 'Bulan lalu', range: monthRange(shiftMonth(ym, -1)) },
    { key: '3m', label: '3 bulan terakhir', range: { from: monthRange(shiftMonth(ym, -2)).from, to: monthRange(ym).to } },
    { key: '6m', label: '6 bulan terakhir', range: { from: monthRange(shiftMonth(ym, -5)).from, to: monthRange(ym).to } },
    { key: 'year', label: 'Tahun ini', range: { from: `${today.slice(0, 4)}-01-01`, to: `${today.slice(0, 4)}-12-31` } },
  ];
}

/** Filter global: rentang tanggal + sumber akun. Disimpan di browser & dipakai lintas halaman. */
export function FilterBar({ value, onChange, showSource = true }: { value?: GlobalFilter; onChange?: (f: GlobalFilter) => void; showSource?: boolean }) {
  const app = useApp();
  const f = value || app.filter;
  const set = onChange || app.setFilter;
  const ps = presets();
  const active = ps.find(p => p.range.from === f.from && p.range.to === f.to)?.key || 'custom';

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex items-center gap-2">
        <CalendarRange size={16} className="text-muted" aria-hidden />
        <Select aria-label="Rentang tanggal" value={active} className="w-auto"
          onChange={e => { const p = ps.find(x => x.key === e.target.value); if (p) set({ ...f, ...p.range }); }}>
          {ps.map(p => <option key={p.key} value={p.key}>{p.label}</option>)}
          <option value="custom" disabled={active !== 'custom'}>Kustom</option>
        </Select>
      </div>
      <div className="flex items-center gap-1.5">
        <Input type="date" aria-label="Dari tanggal" value={f.from} max={f.to} className="w-[150px]"
          onChange={e => e.target.value && set({ ...f, from: e.target.value })} />
        <span className="text-muted">–</span>
        <Input type="date" aria-label="Sampai tanggal" value={f.to} min={f.from} className="w-[150px]"
          onChange={e => e.target.value && set({ ...f, to: e.target.value })} />
      </div>
      {showSource && <SourceSelect value={f.source} onChange={source => set({ ...f, source })} />}
    </div>
  );
}

export function SourceSelect({ value, onChange, includeAll = true }: { value: string; onChange: (v: string) => void; includeAll?: boolean }) {
  const { data } = useApp();
  return (
    <Select aria-label="Sumber akun" value={value} onChange={e => onChange(e.target.value)} className="w-auto max-w-[240px]">
      {includeAll && <option value="all">Semua akun</option>}
      {data?.accounts.map((a, i) => <option key={a.id} value={a.id}>Google {i + 1} · {a.email}</option>)}
      <option value="manual">Input manual</option>
    </Select>
  );
}
