'use client';

/**
 * Kit komponen (aturan di DESIGN.md). Layar disusun hanya dari 8 komponen:
 * Header, HeroNumber, ActionRow, InsightCard, FilterChips, List + ListRow, TabBar, FloatingCard.
 * Teks hanya memakai 6 token: text-display, text-headline, text-title, text-body, text-sub, text-caption.
 */
import { ChevronLeft, type Icon as IconType } from '@/components/icons';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { rupiah, rupiahShort } from '@/lib/format';
import { Button, cx, ThumbBar } from './ui';

export { GlassNav as TabBar } from './glass-nav';

/** Nominal untuk angka display: mulai 1 miliar disingkat supaya muat satu baris di ponsel. */
export const heroRupiah = (n: number) => (Math.abs(n) >= 1e9 ? rupiahShort(n) : rupiah(n));

// ---------------------------------------------------------------- 1. Header

const iconBtn = 'grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent';

/** Judul, sub, dan paling banyak satu tombol ikon: `action` di kanan atau `back` di kiri. */
export function Header({ title, sub, action, back }:
  { title: string; sub: string; action?: { label: string; icon: IconType; onClick: () => void }; back?: { label: string; href: string } }) {
  return (
    <header className="flex items-center gap-3">
      {back && <Link href={back.href} aria-label={back.label} className={iconBtn}><ChevronLeft size={20} aria-hidden /></Link>}
      <div className="min-w-0 flex-1">
        <h1 className="text-headline font-semibold tracking-tight">{title}</h1>
        <p className="text-sub text-muted">{sub}</p>
      </div>
      {action && <button type="button" onClick={action.onClick} aria-label={action.label} title={action.label} className={iconBtn}><action.icon size={20} aria-hidden /></button>}
    </header>
  );
}

// ---------------------------------------------------------------- 2. Hero angka

/** Satu-satunya angka display di layar, satu kalimat, dan chart (opsional), langsung di atas gradien. */
export function HeroNumber({ value, children, chart }: { value: string; children: ReactNode; chart?: ReactNode }) {
  return (
    <section>
      <p className="text-display font-bold tracking-tight tabular">{value}</p>
      <p className="mt-1 text-body text-muted [&_strong]:font-semibold [&_strong]:text-ink">{children}</p>
      {chart && <div className="mt-6">{chart}</div>}
    </section>
  );
}

// ---------------------------------------------------------------- 3. Baris aksi

/** Satu tombol utama. Di ponsel menempel di area jempol, di atas tab bar. */
export function ActionRow({ label, icon: Icon, onClick, disabled }: { label: string; icon: IconType; onClick: () => void; disabled?: boolean }) {
  return (
    <div data-action-row>
      <ThumbBar>
        <Button onClick={onClick} disabled={disabled} className="w-full min-w-0 lg:w-auto lg:max-w-full"><Icon size={20} className="shrink-0" aria-hidden /><span className="truncate">{label}</span></Button>
      </ThumbBar>
    </div>
  );
}

// ---------------------------------------------------------------- 4. Insight card

/** Kesimpulan dan buktinya dari data. Dihitung sebagai card. */
export function InsightCard({ icon: Icon, title, children }: { icon: IconType; title: string; children: ReactNode }) {
  return (
    <section className="solid flex gap-3 rounded-[28px] border border-line bg-surface p-4 shadow-soft">
      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent"><Icon size={20} aria-hidden /></span>
      <div className="min-w-0">
        <h2 className="text-body font-semibold">{title}</h2>
        <p className="mt-1 text-sub text-muted">{children}</p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- 5. Chip filter

/** Mengubah isi layar. Satu aktif, satu baris (bergeser ke samping kalau tidak muat). */
export function FilterChips<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <div role="group" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]! [&::-webkit-scrollbar]:hidden lg:mx-0 lg:px-0">
      {options.map(o => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cx('h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-body focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent',
            value === o.value ? 'border-transparent bg-active font-semibold text-on-active' : 'border-line bg-surface hover:bg-surface-2')}>{o.label}</button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- 6. Baris list

/** Kumpulan baris tanpa card, dipisah garis tipis. */
export function List({ title, aside, empty, note, children }: { title?: string; aside?: string; empty?: string; note?: string; children?: ReactNode }) {
  return (
    <section>
      {title && (
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-title font-semibold">{title}</h2>
          {aside && <span className="shrink-0 text-sub text-muted tabular">{aside}</span>}
        </div>
      )}
      {empty ? <p className="py-3 text-body text-muted">{empty}</p> : <ul className="divide-y divide-line">{children}</ul>}
      {note && <p className="pt-3 text-sub text-muted">{note}</p>}
    </section>
  );
}

type Tone = 'warning' | 'critical' | 'good';
const toneText: Record<Tone, string> = { warning: 'text-warning', critical: 'text-critical', good: 'text-good' };

/** Label, sub, nilai, tag. `onClick` membuat barisnya bisa diketuk; `action` = tombol ikon di ujung. */
export function ListRow({ label, sub, subTone, value, tag, tagTone, lead, onClick, action }: {
  label: string; sub?: string; subTone?: Tone; value?: string; tag?: string; tagTone?: Tone; lead?: ReactNode;
  onClick?: () => void; action?: { label: string; icon: IconType; onClick: () => void; disabled?: boolean };
}) {
  const body = <>
    {lead && <span aria-hidden className="grid w-8 shrink-0 place-items-center text-title font-semibold tabular">{lead}</span>}
    <span className="min-w-0 flex-1">
      <span className="block truncate text-body font-semibold">{label}</span>
      {sub && <span className={cx('block text-sub', subTone ? toneText[subTone] : 'text-muted')}>{sub}</span>}
    </span>
    {(value || tag) && (
      <span className="shrink-0 text-right tabular">
        {value && <span className="block text-body font-semibold">{value}</span>}
        {tag && <span className={cx('block text-sub', tagTone ? toneText[tagTone] : 'text-muted')}>{tag}</span>}
      </span>
    )}
  </>;
  return (
    <li className="flex items-center gap-1">
      {onClick ? <button type="button" onClick={onClick} className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5 text-left hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent">{body}</button>
        : <div className="flex min-h-14 min-w-0 flex-1 items-center gap-3 py-2.5">{body}</div>}
      {action && <button type="button" onClick={action.onClick} disabled={action.disabled} aria-label={action.label} title={action.label}
        className="-mr-3 grid size-11 shrink-0 place-items-center rounded-2xl text-muted hover:text-ink focus-visible:outline-2 focus-visible:outline-accent"><action.icon size={18} aria-hidden /></button>}
    </li>
  );
}

// ---------------------------------------------------------------- 7. Tab bar: lihat ekspor TabBar di atas
// ---------------------------------------------------------------- 8. Kartu melayang

export interface StripDay { key: string; top: string; main: string; label: string; marked: boolean; now?: boolean }

/** Strip hari yang melayang, miring 2 derajat (batasnya 3). Dihitung sebagai card. */
export function FloatingCard({ label, days }: { label: string; days: StripDay[] }) {
  return (
    <section aria-label={label} className="solid -rotate-2 rounded-[28px] border border-line bg-surface p-3 shadow-soft">
      <ol className="grid grid-cols-7">
        {days.map(d => (
          <li key={d.key} className="flex flex-col items-center gap-1">
            <span className="sr-only">{d.label}</span>
            <span aria-hidden className={cx('text-caption', d.now ? 'font-semibold' : 'text-muted')}>{d.top}</span>
            <span aria-hidden className={cx('grid size-9 place-items-center rounded-full text-body tabular',
              d.marked ? 'bg-active font-semibold text-on-active' : d.now ? 'font-semibold ring-1 ring-inset ring-muted' : 'text-muted')}>{d.main}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}
