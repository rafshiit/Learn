'use client';

import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { rupiah, rupiahShort } from '@/lib/format';

// ---------------------------------------------------------------- Tooltip

interface TipItem { name?: string | number; value?: number | string; color?: string; payload?: Record<string, unknown> }

function TipBox({ title, rows }: { title?: string; rows: { label: string; value: string; color: string }[] }) {
  return (
    <div className="min-w-[180px] rounded-xl border border-line bg-surface px-3 py-2.5 text-[13px] shadow-lg">
      {title && <p className="mb-1.5 font-medium">{title}</p>}
      {rows.map(r => (
        <div key={r.label} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-sm" style={{ background: r.color }} />{r.label}</span>
          <span className="font-medium tabular text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Pemasukan vs Pengeluaran

export interface CashflowPoint { label: string; income: number; expense: number }

const SERIES = [
  { key: 'income', label: 'Pemasukan', color: 'var(--series-income)' },
  { key: 'expense', label: 'Pengeluaran', color: 'var(--series-expense)' },
] as const;

export function CashflowChart({ data }: { data: CashflowPoint[] }) {
  return (
    <div>
      {/* Legend selalu ada untuk 2 seri — warna bukan satu-satunya penanda */}
      <div className="mb-3 flex gap-4 text-[13px] text-muted" aria-hidden>
        {SERIES.map(s => (
          <span key={s.key} className="flex items-center gap-2"><span className="size-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</span>
        ))}
      </div>
      <div className="h-[280px]" role="img" aria-label="Grafik batang pemasukan dan pengeluaran per periode">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={2} barCategoryGap="22%" margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fill: 'var(--muted)', fontSize: 12 }} minTickGap={8} />
            <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickFormatter={(v: number) => rupiahShort(v).replace('Rp ', '')} />
            <Tooltip cursor={{ fill: 'var(--surface-2)' }}
              content={({ active, payload, label }) => active && payload?.length ? (
                <TipBox title={String(label)} rows={(payload as unknown as TipItem[]).map(p => ({
                  label: SERIES.find(s => s.key === p.name)?.label || String(p.name), value: rupiah(Number(p.value)), color: String(p.color),
                })).concat([{
                  label: 'Selisih', color: 'transparent',
                  value: rupiah(Number(payload.find(p => p.name === 'income')?.value || 0) - Number(payload.find(p => p.name === 'expense')?.value || 0)),
                }])} />
              ) : null} />
            {SERIES.map(s => (
              <Bar key={s.key} dataKey={s.key} name={s.key} fill={s.color} radius={[4, 4, 0, 0]} maxBarSize={28} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Donut kategori

export interface Slice { id: string; name: string; icon: string; color: string; value: number }

const OTHER_COLOR = '#8b929e';
const MAX_SLICES = 6;

export function CategoryDonut({ slices }: { slices: Slice[] }) {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  // Lebih dari 6 kategori → sisanya dilipat ke "Lainnya" (tidak membuat warna baru)
  const shown = sorted.length > MAX_SLICES + 1
    ? [...sorted.slice(0, MAX_SLICES), { id: '__other', name: `Lainnya (${sorted.length - MAX_SLICES})`, icon: '…', color: OTHER_COLOR,
        value: sorted.slice(MAX_SLICES).reduce((s, x) => s + x.value, 0) }]
    : sorted;
  const total = shown.reduce((s, x) => s + x.value, 0);

  return (
    <div className="grid items-center gap-6 sm:grid-cols-[200px_1fr]">
      <div className="relative mx-auto h-[200px] w-[200px]" role="img" aria-label="Diagram donut pengeluaran per kategori">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey="value" nameKey="name" innerRadius={64} outerRadius={94} paddingAngle={shown.length > 1 ? 1.5 : 0}
              stroke="var(--surface)" strokeWidth={2} startAngle={90} endAngle={-270} isAnimationActive={false}>
              {shown.map(s => <Cell key={s.id} fill={s.color} />)}
            </Pie>
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = (payload[0] as unknown as TipItem).payload as unknown as Slice;
              return <TipBox rows={[{ label: `${p.icon} ${p.name}`, value: `${rupiah(p.value)} · ${((p.value / total) * 100).toFixed(1)}%`, color: p.color }]} />;
            }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-muted">Total</span>
          <span className="text-[15px] font-semibold tabular">{rupiahShort(total)}</span>
        </div>
      </div>

      {/* Legenda + nilai = tampilan tabel yang bisa dibaca tanpa warna */}
      <ul className="space-y-2">
        {shown.map(s => (
          <li key={s.id} className="flex items-center gap-3 text-sm">
            <span className="size-3 shrink-0 rounded-sm" style={{ background: s.color }} aria-hidden />
            <span className="min-w-0 flex-1 truncate"><span aria-hidden>{s.icon}</span> {s.name}</span>
            <span className="tabular text-muted">{((s.value / total) * 100).toFixed(0)}%</span>
            <span className="w-[110px] text-right font-medium tabular">{rupiah(s.value)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
