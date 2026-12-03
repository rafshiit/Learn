'use client';

import {
  ArrowLeftRight, FileDown, LayoutDashboard, LogOut, Menu, Monitor, Moon, PiggyBank, Settings, Sun, Tags, Wallet, X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { DataProvider, useApp } from './data';
import { Button, cx, Spinner } from './ui';

const NAV = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/transaksi', label: 'Transaksi & Review', icon: ArrowLeftRight },
  { href: '/kategori', label: 'Kategori', icon: Tags },
  { href: '/anggaran', label: 'Anggaran', icon: PiggyBank },
  { href: '/laporan', label: 'Laporan & Export', icon: FileDown },
  { href: '/pengaturan', label: 'Pengaturan & Integrasi', icon: Settings },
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
    <div className="flex rounded-lg border border-line bg-surface-2 p-0.5" role="radiogroup" aria-label="Tema">
      {opts.map(({ v, icon: Icon, label }) => (
        <button key={v} role="radio" aria-checked={theme === v} title={label} aria-label={label}
          onClick={() => { setTheme(v); applyTheme(v); }}
          className={cx('flex flex-1 items-center justify-center rounded-md py-1.5', theme === v ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink')}>
          <Icon size={15} />
        </button>
      ))}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { data } = useApp();
  const pending = data?.transactions.filter(t => t.status === 'pending').length || 0;

  async function logout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  }

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <Link href="/" onClick={onNavigate} className="flex items-center gap-2.5 px-2 pt-1">
        <span className="grid size-9 place-items-center rounded-xl bg-accent text-white"><Wallet size={18} /></span>
        <span className="text-lg font-semibold tracking-tight">Keuanganku</span>
      </Link>

      <nav className="flex flex-1 flex-col gap-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link key={href} href={href} onClick={onNavigate}
              className={cx('flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition',
                active ? 'bg-accent-soft text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink')}>
              <Icon size={18} />
              <span className="flex-1">{label}</span>
              {href === '/transaksi' && pending > 0 && (
                <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold text-white tabular" title={`${pending} perlu konfirmasi`}>{pending}</span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-3">
        <ThemeToggle />
        {data && (
          <div className="flex items-center gap-3 rounded-xl border border-line p-2.5">
            {data.me.picture
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={data.me.picture} alt="" className="size-8 rounded-full" referrerPolicy="no-referrer" />
              : <span className="grid size-8 place-items-center rounded-full bg-surface-2 text-sm">{data.me.name[0]}</span>}
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] font-medium">{data.me.name}</p>
              <p className="truncate text-xs text-muted">{data.me.email}</p>
            </div>
            <button onClick={logout} title="Keluar" aria-label="Keluar" className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink"><LogOut size={16} /></button>
          </div>
        )}
      </div>
    </div>
  );
}

function Shell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { loading, error, data, reload } = useApp();

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar desktop */}
      <aside className="sticky top-0 hidden h-screen border-r border-line bg-surface lg:block">
        <Sidebar />
      </aside>

      {/* Top bar mobile */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/90 px-4 py-3 backdrop-blur lg:hidden">
        <span className="flex items-center gap-2 font-semibold"><Wallet size={18} className="text-accent" /> Keuanganku</span>
        <button onClick={() => setOpen(true)} aria-label="Buka menu" className="rounded-md p-1.5 hover:bg-surface-2"><Menu size={20} /></button>
      </header>

      {/* Drawer mobile */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] border-r border-line bg-surface">
            <button onClick={() => setOpen(false)} aria-label="Tutup menu" className="absolute right-3 top-4 rounded-md p-1.5 text-muted hover:bg-surface-2"><X size={18} /></button>
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-[1280px]">
          {loading ? (
            <div className="flex items-center gap-3 py-24 text-muted justify-center"><Spinner /> Memuat data dari Google Sheet…</div>
          ) : error && !data ? (
            <div className="mx-auto max-w-md rounded-2xl border border-critical/40 bg-surface p-6 text-center">
              <p className="font-medium text-critical">Gagal memuat data</p>
              <p className="mt-2 text-sm text-muted">{error}</p>
              <Button className="mt-4" onClick={() => reload()}>Coba lagi</Button>
            </div>
          ) : children}
        </div>
      </main>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return <DataProvider><Shell>{children}</Shell></DataProvider>;
}
