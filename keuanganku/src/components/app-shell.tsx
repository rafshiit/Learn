'use client';

import { CalendarClock, ChartPie, ChevronRight, FileDown, Home, List, LogOut, Monitor, Moon, Wallet, Plus, Settings, Sun, Tags, Target, HomeSolid, ListSolid, ChartPieSolid, TargetSolid, CalendarClockSolid, WalletSolid, TagsSolid, FileDownSolid, SettingsSolid } from '@/components/icons';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { TxType } from '@/lib/types';
import { SessionExpired } from './connect';
import { DataProvider, useApp } from './data';
import { TabBar } from './kit';
import { TxForm } from './tx-form';
import { Button, cx, Mascot, Modal, Spinner } from './ui';

const AddCtx = createContext<(type: TxType) => void>(() => undefined);
/** Buka form tambah transaksi dengan jenis tertentu. */
export const useAddTx = () => useContext(AddCtx);

const MORE = [
  { href: '/target', label: 'Target Tabungan', note: 'Kapan targetmu tercapai', icon: Target, solid: TargetSolid, tint: 'bg-lime-500/15 text-lime-700 dark:text-lime-300' },
  { href: '/tagihan', label: 'Tagihan Rutin', note: 'Yang harus dibayar berikutnya', icon: CalendarClock, solid: CalendarClockSolid, tint: 'bg-orange-500/15 text-orange-700 dark:text-orange-300' },
  { href: '/anggaran', label: 'Anggaran', note: 'Batas bulanan per kategori', icon: Wallet, solid: WalletSolid, tint: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' },
  { href: '/kategori', label: 'Kategori', note: 'Ikon, warna, dan kata kunci otomatis', icon: Tags, solid: TagsSolid, tint: 'bg-teal-500/15 text-teal-700 dark:text-teal-300' },
  { href: '/laporan', label: 'Laporan & Export', note: 'Ringkasan bulanan, Excel, CSV', icon: FileDown, solid: FileDownSolid, tint: 'bg-sky-500/15 text-sky-700 dark:text-sky-300' },
  { href: '/pengaturan', label: 'Pengaturan & Integrasi', note: 'Budget, gajian, Gmail, backup', icon: Settings, solid: SettingsSolid, tint: 'bg-amber-500/15 text-amber-800 dark:text-amber-300' },
];

type Theme = 'system' | 'light' | 'dark';

function applyTheme(t: Theme) {
  const dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
  // Warna di belakang status bar ponsel mengikuti ujung atas hero.
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue('--hero-from').trim());
  localStorage.setItem('kk_theme', t);
}

function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>('dark');
  useEffect(() => {
    const saved = (localStorage.getItem('kk_theme') as Theme) || 'dark';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sinkron dengan pilihan tersimpan
    setTheme(saved);
    applyTheme(saved);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => { if ((localStorage.getItem('kk_theme') || 'dark') === 'system') applyTheme('system'); };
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

function AccountBox({ onLeave }: { onLeave?: () => void }) {
  const { data, mode, useLocal: switchLocal } = useApp();
  if (!data) return null;

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    onLeave?.();
    switchLocal();
  }

  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3 lg:flex-wrap">
      <Avatar />
      <div className="min-w-0 flex-1 lg:basis-[calc(100%-3.5rem)]">
        <p className="truncate text-sub font-semibold">{data.me.name || 'Tanpa login'}</p>
        <p className="truncate text-sub text-muted">{data.me.email || 'Data di browser ini'}</p>
      </div>
      {mode === 'cloud' ? <Button size="sm" variant="ghost" onClick={logout} className="lg:w-full lg:bg-surface"><LogOut size={15} /> Keluar</Button>
        : <Link href="/pengaturan#google" onClick={onLeave} className="shrink-0 rounded-xl px-2 py-2 text-sub font-semibold text-accent lg:w-full lg:bg-surface lg:text-center">Hubungkan</Link>}
    </div>
  );
}

function MoreSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Lainnya">
      <ul className="-mx-2">
        {MORE.map(({ href, label, note, solid: Icon, tint }) => (
          <li key={href}>
            <Link href={href} onClick={onClose} className="flex items-center gap-4 rounded-2xl p-2 hover:bg-surface-2">
              <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', tint)}><Icon size={20} /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{label}</span>
                <span className="block text-sub text-muted">{note}</span>
              </span>
              <ChevronRight size={18} className="text-muted" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
      <div className="space-y-3 pb-3 pt-4">
        <ThemeToggle />
        <AccountBox onLeave={onClose} />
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
    : <span className={cx('grid size-10 place-items-center rounded-2xl bg-brand text-body font-semibold text-white', className)}>{(data.settings.nickname || data.me.name || 'K')[0].toUpperCase()}</span>;
}

function useNav() {
  const pathname = usePathname();
  const { data, expired } = useApp();
  return {
    pathname,
    at: (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href)),
    pending: data?.transactions.filter(t => t.status === 'pending').length || 0,
    canAdd: !!data && !expired,
  };
}

const SIDE = [
  { href: '/', label: 'Beranda', icon: Home, solid: HomeSolid }, { href: '/transaksi', label: 'Transaksi', icon: List, solid: ListSolid },
  { href: '/statistik', label: 'Statistik', icon: ChartPie, solid: ChartPieSolid }, ...MORE,
];

/** Navigasi layar lebar (≥ 1024px); di bawah itu yang dipakai GlassNav. */
function Sidebar({ onAdd }: { onAdd: () => void }) {
  const { at, pending, canAdd } = useNav();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-5 overflow-y-auto [scrollbar-width:none]! border-r border-line bg-surface p-4 lg:flex">
      <Link href="/" className="flex items-center gap-3 px-2 pt-1 text-title font-semibold"><Mascot className="size-10" /> Keuanganku</Link>
      <Button onClick={onAdd} disabled={!canAdd} className="w-full"><Plus size={18} aria-hidden /> Tambah transaksi</Button>
      <nav aria-label="Navigasi utama">
        <ul className="space-y-1">
          {SIDE.map(({ href, label, icon, solid }) => {
            const Icon = at(href) ? solid : icon;
            return (
            <li key={href}>
              <Link href={href} aria-current={at(href) ? 'page' : undefined}
                className={cx('flex h-11 items-center gap-3 rounded-2xl px-3 text-body transition focus-visible:outline-2 focus-visible:outline-accent',
                  at(href) ? 'bg-accent-soft font-semibold text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink')}>
                <Icon size={19} className="shrink-0" aria-hidden /><span className="min-w-0 flex-1 truncate">{label}</span>
                {href === '/transaksi' && pending > 0 && (
                  <span className="rounded-full bg-critical px-1.5 text-caption font-semibold text-white tabular dark:text-black">{pending}<span className="sr-only"> perlu konfirmasi</span></span>
                )}
              </Link>
            </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-auto space-y-3"><ThemeToggle /><AccountBox /></div>
    </aside>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const [sheet, setSheet] = useState<TxType | 'more' | null>(null);
  const { loading, error, data, reload, expired } = useApp();
  const { pathname, pending, canAdd } = useNav();
  const close = () => setSheet(null);

  return (
    <div className="relative isolate">
    <div className="hero absolute inset-x-0 top-0 -z-10" aria-hidden />
    <div className="mx-auto min-h-screen max-w-[448px] px-4 pb-32 pt-5 lg:max-w-none lg:pb-12 lg:pl-72 lg:pr-8 lg:pt-8">
      <Sidebar onAdd={() => setSheet('expense')} />
      <main className="page lg:mx-auto lg:max-w-[1120px]">
        {expired ? <SessionExpired /> : loading ? (
          <div className="flex flex-col items-center gap-4 py-32 text-sub text-muted">
            <Mascot className="size-20" />
            <span className="flex items-center gap-3"><Spinner /> Memuat data…</span>
          </div>
        ) : error && !data ? (
          <div className="mt-16 rounded-[28px] bg-surface p-6 text-center shadow-soft lg:mx-auto lg:max-w-md">
            <p className="text-body font-semibold text-critical">Gagal memuat data</p>
            <p className="mt-2 text-sub text-muted">{error}</p>
            <Button className="mt-4" onClick={() => reload()}>Coba lagi</Button>
          </div>
        ) : <AddCtx.Provider value={setSheet}>{children}</AddCtx.Provider>}
      </main>
      <TabBar pathname={pathname} pending={pending} canAdd={canAdd} moreOpen={sheet === 'more'} onAdd={() => setSheet('expense')} onMore={() => setSheet('more')} />
      <TxForm open={sheet === 'expense' || sheet === 'income'} initialType={sheet === 'income' ? 'income' : 'expense'} onClose={close} />
      <MoreSheet open={sheet === 'more'} onClose={close} />
    </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return <DataProvider><Shell>{children}</Shell></DataProvider>;
}
