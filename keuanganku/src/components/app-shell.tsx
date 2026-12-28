'use client';

import {
  ChartPie, ChevronRight, FileDown, Home, LayoutGrid, List, LogOut, Monitor, Moon, PiggyBank, Plus, Settings, Sun, Tags,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { TxType } from '@/lib/types';
import { DataProvider, useApp } from './data';
import { TxForm } from './tx-form';
import { Button, cx, Mascot, Modal, Spinner } from './ui';

const AddCtx = createContext<(type: TxType) => void>(() => undefined);
/** Buka form tambah transaksi dengan jenis tertentu. */
export const useAddTx = () => useContext(AddCtx);

const MORE = [
  { href: '/anggaran', label: 'Anggaran', note: 'Batas bulanan per kategori', icon: PiggyBank, tint: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  { href: '/kategori', label: 'Kategori', note: 'Ikon, warna, dan kata kunci otomatis', icon: Tags, tint: 'bg-violet-500/15 text-violet-700 dark:text-violet-300' },
  { href: '/laporan', label: 'Laporan & Export', note: 'Ringkasan bulanan, Excel, CSV', icon: FileDown, tint: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  { href: '/pengaturan', label: 'Pengaturan & Integrasi', note: 'Budget, gajian, Gmail, backup', icon: Settings, tint: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
];

type Theme = 'system' | 'light' | 'dark';

function applyTheme(t: Theme) {
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  localStorage.setItem('kk_theme', t);
}

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('system');
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron dengan pilihan tersimpan
    setTheme((localStorage.getItem('kk_theme') as Theme) || 'system');
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if ((localStorage.getItem('kk_theme') || 'system') === 'system') applyTheme('system'); };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const opts: { v: Theme; icon: typeof Sun; label: string }[] = [
    { v: 'light', icon: Sun, label: 'Terang' }, { v: 'dark', icon: Moon, label: 'Gelap' }, { v: 'system', icon: Monitor, label: 'Ikuti sistem' },
  ];
  return (
    <div className="flex rounded-2xl bg-surface-2 p-1" role="radiogroup" aria-label="Tema">
      {opts.map(({ v, icon: Icon, label }) => (
        <button key={v} role="radio" aria-checked={theme === v} title={label} aria-label={label}
          onClick={() => { setTheme(v); applyTheme(v); }}
          className={cx('flex flex-1 items-center justify-center rounded-xl py-2.5', theme === v ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useApp();

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <Modal open={open} onClose={onClose} title="Lainnya">
      <ul className="-mx-2">
        {MORE.map(({ href, label, note, icon: Icon, tint }) => (
          <li key={href}>
            <Link href={href} onClick={onClose} className="flex items-center gap-4 rounded-2xl p-2 hover:bg-surface-2">
              <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', tint)}><Icon size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold">{label}</span>
                <span className="block text-xs text-muted">{note}</span>
              </span>
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <div className="space-y-3 pb-3 pt-4">
        <ThemeToggle />
        {data && (
          <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
            <Avatar />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold">{data.me.name}</p>
              <p className="truncate text-xs text-muted">{data.me.email}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={logout}><LogOut size={15} /> Keluar</Button>
          </div>
        )}
      </div>
    </Modal>
  );
}

export function Avatar({ className }: { className?: string }) {
  const { data } = useApp();
  if (!data) return null;
  return data.me.picture
    // eslint-disable-next-line @next/next/no-img-element
    ? <img src={data.me.picture} alt="" className={cx('size-10 rounded-2xl', className)} referrerPolicy="no-referrer" />
    : <span className={cx('grid size-10 place-items-center rounded-2xl bg-brand font-display font-bold text-white', className)}>{data.me.name[0]}</span>;
}

const tabClass = (active: boolean) => cx(
  'relative flex h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-[22px] text-[11px] font-bold transition',
  'focus-visible:outline-2 focus-visible:outline-accent',
  active ? 'bg-accent-soft text-accent' : 'text-muted hover:text-ink');

function BottomNav({ onAdd, onMore }: { onAdd: () => void; onMore: () => void }) {
  const pathname = usePathname();
  const { data } = useApp();
  const pending = data?.transactions.filter(t => t.status === 'pending').length || 0;
  const at = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));
  const tab = (href: string, label: string, Icon: typeof Home, badge = 0) => (
    <Link href={href} aria-current={at(href) ? 'page' : undefined} className={tabClass(at(href))}>
      <Icon size={21} aria-hidden />{label}
      {badge > 0 && (
        <span className="absolute right-2 top-1 rounded-full bg-critical px-1.5 text-[10px] leading-4 text-white tabular dark:text-black">
          {badge}<span className="sr-only"> perlu konfirmasi</span>
        </span>
      )}
    </Link>
  );

  return (
    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[448px] px-4 pb-3">
      <div className="flex items-center gap-1 rounded-[30px] border border-line bg-surface p-1.5 shadow-[0_16px_40px_-12px_rgb(91_33_182/0.35)]">
        {tab('/', 'Beranda', Home)}
        {tab('/transaksi', 'Transaksi', List, pending)}
        <button onClick={onAdd} disabled={!data} aria-label="Tambah transaksi"
          className="-mt-9 grid size-[68px] shrink-0 place-items-center rounded-3xl border-4 border-surface bg-brand text-white shadow-lg transition hover:brightness-110 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent motion-reduce:active:scale-100">
          <Plus size={28} aria-hidden />
        </button>
        {tab('/statistik', 'Statistik', ChartPie)}
        <button onClick={onMore} aria-haspopup="dialog" className={tabClass(MORE.some(m => at(m.href)))}>
          <LayoutGrid size={21} aria-hidden />Lainnya
        </button>
      </div>
    </nav>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<TxType | 'more' | null>(null);
  const { loading, error, data, reload } = useApp();
  const close = () => setSheet(null);

  return (
    <div className="mx-auto min-h-screen max-w-[448px] px-4 pb-32 pt-5">
      <main>
        {loading ? (
          <div className="flex flex-col items-center gap-4 py-32 text-sm text-muted">
            <Mascot className="size-20" />
            <span className="flex items-center gap-3"><Spinner /> Memuat data dari Google Sheet…</span>
          </div>
        ) : error && !data ? (
          <div className="mt-16 rounded-[28px] bg-surface p-6 text-center shadow-soft">
            <p className="font-display font-bold text-critical">Gagal memuat data</p>
            <p className="mt-2 text-sm text-muted">{error}</p>
            <Button className="mt-4" onClick={() => reload()}>Coba lagi</Button>
          </div>
        ) : <AddCtx.Provider value={setSheet}>{children}</AddCtx.Provider>}
      </main>
      <BottomNav onAdd={() => setSheet('expense')} onMore={() => setSheet('more')} />
      <TxForm open={sheet === 'expense' || sheet === 'income'} initialType={sheet === 'income' ? 'income' : 'expense'} onClose={close} />
      <MoreSheet open={sheet === 'more'} onClose={close} />
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return <DataProvider><Shell>{children}</Shell></DataProvider>;
}
