'use client';

import Link from 'next/link';
import { Area, Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { rupiah, rupiahShort } from '@/lib/format';
import type { Slice } from '@/lib/insight';
import { IconTile } from './ui';

// ---------------------------------------------------------------- Tooltip

interface TipItem { name?: string | number; value?: number | string; color?: string; payload?: Record<string, unknown> }

function TipBox({ title, rows }: { title?: string; rows: { label: string; value: string; color: string }[] }) {
  return (
    <div className="min-w-[180px] solid rounded-xl border border-line bg-surface px-3 py-2.5 text-sub shadow-lg">
      {title && <p className="mb-1.5 font-semibold">{title}</p>}
      {rows.map(r => (
        <div key={r.label} className="flex items-center justify-between gap-4 py-0.5">
          <span className="flex items-center gap-2 text-muted"><span className="size-2.5 rounded-full" style={{ background: r.color }} />{r.label}</span>
          <span className="font-semibold tabular text-ink">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Pemasukan vs Pengeluaran

export interface CashflowPoint { label: string; income: number; expense: number }

/** Batang memakai satu warna, muda ke tua (--bar-1 sampai --bar-6). `fromDark` 0 = paling tua. */
const barTone = (fromDark: number) => `var(--bar-${Math.max(6 - fromDark, 1)})`;

const SERIES = [
  { key: 'income', label: 'Pemasukan', color: 'var(--bar-2)' },
  { key: 'expense', label: 'Pengeluaran', color: 'var(--bar-6)' },
] as const;

export function CashflowChart({ data }: { data: CashflowPoint[] }) {
  return (
    <div>
      {/* Legend selalu ada untuk 2 seri — warna bukan satu-satunya penanda */}
      <div className="mb-3 flex gap-4 text-caption text-muted" aria-hidden>
        {SERIES.map(s => (
          <span key={s.key} className="flex items-center gap-2"><span className="size-2.5 rounded-full" style={{ background: s.color }} />{s.label}</span>
        ))}
      </div>
      <div className="h-[220px] lg:h-[280px]" role="img" aria-label="Grafik batang pemasukan dan pengeluaran per periode">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} barGap={0} barCategoryGap="12%" margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fill: 'var(--muted)', fontSize: 12 }} minTickGap={8} />
            <YAxis tickLine={false} axisLine={false} width={48} tick={{ fill: 'var(--muted)', fontSize: 12 }} tickFormatter={(v: number) => rupiahShort(v).replace(/^Rp\s/, '')} />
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
              <Bar key={s.key} dataKey={s.key} name={s.key} fill={s.color} radius={[6, 6, 0, 0]} maxBarSize={28} />
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Donut kategori

const OTHER_COLOR = '#8b929e';
const MAX_SLICES = 6;

/** Bar per kategori, urut dari terbesar (paling tua). `total` = pembagi persentase. */
export function CategoryBars({ slices, total }: { slices: Slice[]; total: number }) {
  return (
    <ul className="space-y-4">
      {slices.map((s, i) => {
        const pct = (s.value / total) * 100;
        return (
          <li key={s.id} className="relative flex items-center gap-3">
            <IconTile icon={s.icon} color={s.color} />
            <div className="min-w-0 flex-1">
              {/* Baris gabungan (tanpa kategori, lainnya) tidak punya halaman detail. */}
              {!s.id.startsWith('__') && <Link href={`/kategori/${s.id}`} aria-label={`Detail ${s.name}`} className="absolute -inset-2 rounded-2xl focus-visible:outline-2 focus-visible:outline-accent" />}
              <div className="flex items-baseline justify-between gap-3 text-body">
                <span className="truncate font-semibold">{s.name}</span>
                <span className="shrink-0 font-semibold tabular">{rupiah(s.value)}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                  <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: barTone(i) }} />
                </span>
                <span className="w-8 text-right text-caption text-muted tabular">{pct.toFixed(0)}%</span>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function CategoryDonut({ slices }: { slices: Slice[] }) {
  const sorted = [...slices].sort((a, b) => b.value - a.value);
  // Lebih dari 6 kategori → sisanya dilipat ke "Lainnya" (tidak membuat warna baru)
  const shown = sorted.length > MAX_SLICES + 1
    ? [...sorted.slice(0, MAX_SLICES), { id: '__other', name: `Lainnya (${sorted.length - MAX_SLICES})`, icon: '…', color: OTHER_COLOR,
        value: sorted.slice(MAX_SLICES).reduce((s, x) => s + x.value, 0) }]
    : sorted;
  const total = shown.reduce((s, x) => s + x.value, 0);

  return (
    <div className="space-y-6">
      <div className="relative mx-auto h-[200px] w-[200px]" role="img" aria-label="Diagram donut per kategori">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={shown} dataKey="value" nameKey="name" innerRadius={64} outerRadius={94} paddingAngle={shown.length > 1 ? 1.5 : 0}
              stroke="none" startAngle={90} endAngle={-270} isAnimationActive={false}>
              {shown.map(s => <Cell key={s.id} fill={s.color} />)}
            </Pie>
            <Tooltip content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = (payload[0] as unknown as TipItem).payload as unknown as Slice;
              return <TipBox rows={[{ label: p.name, value: `${rupiah(p.value)} · ${((p.value / total) * 100).toFixed(1)}%`, color: p.color }]} />;
            }} />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-caption text-muted">Total</span>
          <span className="text-body font-semibold tabular">{rupiahShort(total)}</span>
        </div>
      </div>

      {/* Legenda + nilai = tampilan tabel yang bisa dibaca tanpa warna */}
      <CategoryBars slices={shown} total={total} />
    </div>
  );
}

// ---------------------------------------------------------------- Target tabungan

export interface GoalPoint { label: string; saved?: number; plan?: number }

const axis = { fill: 'var(--muted)', fontSize: 12 };
const short = (v: number) => rupiahShort(v).replace(/^Rp\s/, '').replace(' ', '\u00a0');

/** Garis penuh = sudah terkumpul, putus-putus = perkiraan sampai target. */
export function GoalChart({ data, target }: { data: GoalPoint[]; target: number }) {
  return (
    <div>
      <div className="mb-3 flex gap-4 text-caption text-muted" aria-hidden>
        <span className="flex items-center gap-2"><span className="w-4 border-t-2 border-accent" />Terkumpul</span>
        {data.some(d => d.plan !== undefined) && <span className="flex items-center gap-2"><span className="w-4 border-t-2 border-dashed border-accent" />Perkiraan</span>}
      </div>
      <div className="h-[200px] lg:h-[280px]" role="img" aria-label={`Grafik tabungan menuju ${rupiah(target)}, dari ${data[0].label} sampai ${data[data.length - 1].label}`}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 20, right: 12, bottom: 0, left: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={axis} minTickGap={16} />
            <YAxis domain={[0, target]} tickCount={5} tickLine={false} axisLine={false} width={48} tick={axis} tickFormatter={short} />
            <ReferenceLine y={target} stroke="var(--muted)" label={{ value: `Target ${rupiahShort(target)}`, position: 'insideBottomLeft', fill: 'var(--text)', fontSize: 12, fontWeight: 600 }} />
            <Tooltip cursor={{ stroke: 'var(--muted)' }} content={({ active, payload, label }) => {
              const p = payload?.[0] && (payload[0] as unknown as TipItem).payload as unknown as GoalPoint;
              return active && p ? <TipBox title={String(label)} rows={[{ label: p.saved === undefined ? 'Perkiraan' : 'Terkumpul', value: rupiah(p.saved ?? p.plan ?? 0), color: 'var(--accent)' }]} /> : null;
            }} />
            <Area dataKey="saved" stroke="var(--accent)" strokeWidth={2} fill="var(--accent)" fillOpacity={0.12} isAnimationActive={false} />
            <Line dataKey="plan" stroke="var(--accent)" strokeWidth={2} strokeDasharray="5 5" dot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Satu kategori per periode

/** Makin baru periodenya, makin tua warnanya; yang sedang dilihat (terakhir) paling tua. */
export function PeriodBars({ data }: { data: { label: string; value: number }[] }) {
  return (
    <div className="h-[180px] lg:h-[280px]" role="img" aria-label={`Grafik batang per periode: ${data.map(d => `${d.label} ${rupiah(d.value)}`).join(', ')}`}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barCategoryGap="24%" margin={{ top: 4, right: 4, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={axis} interval={0} />
          <YAxis tickLine={false} axisLine={false} width={48} tick={axis} tickFormatter={short} />
          <Tooltip cursor={{ fill: 'var(--surface-2)' }} content={({ active, payload, label }) => active && payload?.length
            ? <TipBox title={String(label)} rows={[{ label: 'Total', value: rupiah(Number(payload[0].value)), color: barTone(data.length - 1 - data.findIndex(d => d.label === label)) }]} /> : null} />
          <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
            {data.map((d, i) => <Cell key={d.label} fill={barTone(data.length - 1 - i)} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ---------------------------------------------------------------- Garis saldo (kartu utama)

export function BalanceLine({ points }: { points: number[] }) {
  const pts = points.length > 1 ? points : [points[0] || 0, points[0] || 0];
  const min = Math.min(...pts), span = Math.max(...pts) - min;
  const y = (v: number) => (span ? 36 - ((v - min) / span) * 32 : 20);
  const line = pts.map((v, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * 100).toFixed(2)} ${y(v).toFixed(2)}`).join(' ');
  return (
    <div className="relative mr-1.5 h-20 lg:h-auto lg:min-h-24 lg:flex-1" aria-hidden>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="size-full lg:absolute lg:inset-0">
        <path d={`${line} L100 40 L0 40 Z`} fill="var(--text)" fillOpacity={0.12} />
        <path d={line} fill="none" stroke="var(--text)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="absolute right-0 size-3 -translate-y-1/2 translate-x-1/2 rounded-full bg-ink ring-4 ring-ink/25"
        style={{ top: `${(y(pts[pts.length - 1]) / 40) * 100}%` }} />
    </div>
  );
}
