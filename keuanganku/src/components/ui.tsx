'use client';

import { X, Glyph } from '@/components/icons';
import { useEffect, useRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

// ---------------------------------------------------------------- Card & layout

/** Bagian halaman tanpa kotak. `raised` = satu-satunya card di layar itu. */
export function Card({ children, className, title, action, raised }: { children: ReactNode; className?: string; title?: ReactNode; action?: ReactNode; raised?: boolean }) {
  return (
    <section className={cx(raised ? 'solid rounded-[28px] border border-line bg-surface p-5 shadow-soft' : 'py-3', className)}>
      {(title || action) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="min-w-0 font-display text-[17px] font-bold leading-snug [&_svg]:shrink-0">{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-x-3 lg:mb-5 lg:gap-y-3">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Jawaban utama layar di ponsel, langsung di bawah judul. Di desktop angkanya sudah terlihat di kolom samping. */
export function MainNumber({ label, value, note }: { label: ReactNode; value: string; note?: ReactNode }) {
  return (
    <div className="mb-3 lg:hidden">
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className={cx('font-display font-bold leading-tight tracking-tight tabular', value.length > 16 ? 'text-2xl' : 'text-[32px]')}>{value}</p>
      {note && <p className="text-[13px] text-muted tabular">{note}</p>}
    </div>
  );
}

/** Ruang di akhir halaman supaya isi terakhir tidak tertutup ThumbBar. */
export const ThumbSpacer = () => <div className="h-14 lg:hidden" aria-hidden />;

/** Ponsel: tombol utama menempel di atas tab bar (area jempol); di desktop tetap di tempatnya. */
export function ThumbBar({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cx('max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[92px] max-lg:z-20 max-lg:mx-auto max-lg:max-w-[448px] max-lg:px-4', className)}>{children}</div>
  );
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      {icon && <div className="text-muted">{icon}</div>}
      <p className="text-body font-semibold">{title}</p>
      {children && <div className="max-w-sm text-sub text-muted">{children}</div>}
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx('inline-block size-4 animate-spin rounded-full border-2 border-current border-r-transparent', className)} aria-hidden />;
}

// ---------------------------------------------------------------- Form controls

type BtnVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
const btn: Record<BtnVariant, string> = {
  primary: 'bg-primary text-on-primary shadow-soft ring-1 ring-inset ring-white/20 hover:opacity-90',
  secondary: 'border border-line bg-surface hover:bg-surface-2',
  ghost: 'hover:bg-surface-2',
  danger: 'border border-critical/40 text-critical hover:bg-critical/10',
};

export function Button({ variant = 'primary', size = 'md', loading, className, children, disabled, ...rest }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md'; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx(
        'inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap font-semibold transition active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-60',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
        size === 'sm' ? 'h-9 rounded-xl px-3 text-sub' : 'h-12 rounded-2xl px-5 text-body',
        btn[variant], className)}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

// 16px di layar sentuh: Safari iPhone memperbesar halaman saat kolom berhuruf < 16px disentuh.
const field = 'rounded-2xl border border-line bg-surface px-4 text-body lg:pointer-fine:text-sub text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20';

// Lebar default penuh, kecuali className sudah menentukan lebar sendiri (w-auto, w-16, dst.)
const width = (c?: string) => (/(^|\s)(w-|size-)/.test(c || '') ? '' : 'w-full');

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...rest} className={cx(field, width(className), 'h-12', className)} />;
}

/** Kolom nominal rupiah; 0 tampil kosong. */
export function Money({ id, value, onChange, ...rest }: { id: string; value: number; onChange: (n: number) => void; placeholder?: string; required?: boolean; autoFocus?: boolean }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sub text-muted">Rp</span>
      <Input {...rest} id={id} inputMode="numeric" autoComplete="off" value={value ? value.toLocaleString('id-ID') : ''}
        onChange={e => onChange(Math.min(Number(e.target.value.replace(/[^\d]/g, '') || 0), 1e13))} className="pl-11 font-semibold tabular" />
    </div>
  );
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...rest} className={cx(field, width(className), 'select-chevron h-12 appearance-none text-ellipsis pr-9', className)}>{children}</select>;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea {...rest} className={cx(field, width(className), 'py-3 leading-relaxed', className)} />;
}

export function Field({ label, hint, children, htmlFor }: { label: string; hint?: ReactNode; children: ReactNode; htmlFor?: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sub font-semibold">{label}</label>
      {children}
      {hint && <p className="text-sub text-muted">{hint}</p>}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { value: T; label: ReactNode }[] }) {
  return (
    <div className="flex rounded-2xl bg-surface-2 p-1" role="tablist">
      {options.map(o => (
        <button key={o.value} type="button" role="tab" aria-selected={value === o.value} onClick={() => onChange(o.value)}
          className={cx('flex flex-1 items-center justify-center rounded-xl px-3 py-2 text-sub font-semibold transition',
            value === o.value ? 'bg-active text-on-active' : 'text-muted hover:text-ink')}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Badge

export function CategoryBadge({ name, icon, color }: { name: string; icon?: string; color?: string }) {
  const c = color || '#6b7280';
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border px-2 py-0.5 text-xs font-medium text-ink"
      style={{ borderColor: `${c}66`, background: `${c}1a` }}>
      <span className="size-2 shrink-0 rounded-full" style={{ background: c }} aria-hidden />
      {icon && <Glyph emoji={icon} size={14} className="shrink-0" />}
      <span className="truncate">{name}</span>
    </span>
  );
}

export function StatusPill({ tone, children }: { tone: 'good' | 'warning' | 'critical' | 'neutral'; children: ReactNode }) {
  const t = {
    good: 'text-good bg-good/10 border-good/30',
    warning: 'text-warning bg-warning/10 border-warning/30',
    critical: 'text-critical bg-critical/10 border-critical/30',
    neutral: 'text-muted bg-surface-2 border-line',
  }[tone];
  return <span className={cx('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium', t)}>{children}</span>;
}

// ---------------------------------------------------------------- Modal

export function Modal({ open, onClose, title, children, footer, wide }:
  { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog ref={ref} onClose={onClose} onCancel={onClose}
      className={cx('mx-auto mb-0 mt-auto w-full max-w-[448px] rounded-t-[32px] bg-surface p-0 text-ink shadow-2xl lg:mb-auto lg:rounded-[32px]', wide && 'max-w-[640px]')}>
      {open && (
        <div className="flex max-h-[88vh] flex-col">
          <div className="flex items-center justify-between px-5 pb-2 pt-5">
            <h3 className="text-title font-semibold">{title}</h3>
            <button onClick={onClose} className="grid size-10 place-items-center rounded-2xl bg-surface-2 text-muted hover:text-ink" aria-label="Tutup"><X size={18} /></button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex gap-2 px-5 pb-6 pt-2 *:flex-1">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

// ---------------------------------------------------------------- Cincin persentase

export function Ring({ used, warnAt = 0.8 }: { used: number; warnAt?: number }) {
  return (
    <div className="relative size-[92px] shrink-0">
      <svg viewBox="0 0 92 92" className="size-full -rotate-90" aria-hidden>
        <circle cx="46" cy="46" r="39" fill="none" strokeWidth="10" stroke="var(--surface-2)" />
        {used > 0 && <circle cx="46" cy="46" r="39" fill="none" strokeWidth="10" strokeLinecap="round" pathLength={100}
          strokeDasharray={`${Math.min(used, 1) * 100} 100`} stroke={used > 1 ? 'var(--critical)' : used >= warnAt ? 'var(--warning)' : 'var(--series-income)'} />}
      </svg>
      <span className="absolute inset-0 grid place-items-center text-base font-bold tabular">{Math.round(used * 100)}%</span>
    </div>
  );
}

// ---------------------------------------------------------------- Ikon kategori & maskot

export function IconTile({ icon, color = '#8b929e', className }: { icon?: string; color?: string; className?: string }) {
  return (
    <span aria-hidden className={cx('grid size-11 shrink-0 place-items-center rounded-2xl text-title', className)}
      style={{ background: `${color}1f`, boxShadow: `inset 0 0 0 1px ${color}33`, color: `color-mix(in oklab, ${color} 60%, var(--text))` }}><Glyph emoji={icon} /></span>
  );
}

/** Maskot dompet Keuanganku. */
export function Mascot({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={cx('size-14 shrink-0', className)} aria-hidden>
      <path d="M14 18 42 8q5-1.500 6 3l2 9z" fill="#d9f2e6" />
      <rect x="6" y="16" width="52" height="42" rx="14" fill="#1f9d6f" />
      <path d="M6 30v-1q0-13 14-13h24q14 0 14 13v1z" fill="#46c08f" />
      <circle cx="23" cy="37" r="3" fill="#08251a" /><circle cx="41" cy="37" r="3" fill="#08251a" />
      <path d="M27 43q5 5 10 0" fill="none" stroke="#08251a" strokeWidth="2.500" strokeLinecap="round" />
      <circle cx="16" cy="43" r="3" fill="#8fe3bf" /><circle cx="48" cy="43" r="3" fill="#8fe3bf" />
    </svg>
  );
}
