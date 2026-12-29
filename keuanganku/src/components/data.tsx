'use client';

import { AlertTriangle, Check } from './icons';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { MODE_KEY, type Mode } from '@/lib/local-store';
import { periodAt } from '@/lib/period';
import type { Budget, Category, ConnectedAccountPublic, SettingsPublic, Transaction } from '@/lib/types';

export interface AppData {
  me: { email: string; name: string; picture: string; sheetUrl: string };
  transactions: Transaction[];
  categories: Category[];
  budgets: Budget[];
  accounts: ConnectedAccountPublic[];
  settings: SettingsPublic;
}

export interface GlobalFilter { from: string; to: string; source: string }

interface Toast { id: number; kind: 'ok' | 'error'; text: string }

interface Ctx {
  /** local = tanpa login, data di browser; cloud = Google Sheet. */
  mode: Mode;
  /** Sesi Google habis (bukan pengguna tanpa login). */
  expired: boolean;
  useLocal: () => void;
  data: AppData | null;
  error: string;
  loading: boolean;
  reload: () => Promise<void>;
  api: <T = unknown>(url: string, init?: RequestInit & { json?: unknown }) => Promise<T>;
  toast: (text: string, kind?: Toast['kind']) => void;
  filter: GlobalFilter;
  setFilter: (f: GlobalFilter) => void;
  /** Kembali ke periode berjalan. */
  resetFilter: () => void;
  catById: Map<string, Category>;
  sourceLabel: (source: string) => string;
}

const DataCtx = createContext<Ctx | null>(null);

export function useApp() {
  const c = useContext(DataCtx);
  if (!c) throw new Error('useApp harus di dalam <DataProvider>');
  return c;
}

const FILTER_KEY = 'kk_filter';

export function DataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [saved, setFilterState] = useState<GlobalFilter | null>(null);

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FILTER_KEY) || 'null');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- baca preferensi tersimpan sekali setelah mount
      if (saved?.from && saved?.to) setFilterState({ from: saved.from, to: saved.to, source: saved.source || 'all' });
    } catch { /* abaikan */ }
  }, []);

  const setFilter = useCallback((f: GlobalFilter) => {
    setFilterState(f);
    localStorage.setItem(FILTER_KEY, JSON.stringify(f));
  }, []);

  const resetFilter = useCallback(() => {
    setFilterState(null);
    localStorage.removeItem(FILTER_KEY);
  }, []);

  const payday = data?.settings.payday || 1;
  const filter = useMemo(() => saved || { ...periodAt(payday), source: 'all' }, [saved, payday]);

  const toast = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    const id = Date.now() + Math.random();
    setToasts(t => [...t, { id, kind, text }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), kind === 'error' ? 7000 : 3500);
  }, []);

  const [mode, setMode] = useState<Mode>('local');
  const [expired, setExpired] = useState(false);
  const modeRef = useRef<Mode>('cloud'); // dianggap cloud sampai server menjawab 401
  const pickMode = useCallback((m: Mode) => {
    modeRef.current = m;
    setMode(m);
    localStorage.setItem(MODE_KEY, m);
  }, []);

  const api = useCallback(async <T,>(url: string, init: RequestInit & { json?: unknown } = {}): Promise<T> => {
    const { json, ...rest } = init;
    const local = async () => (await import('@/lib/local-api')).localApi(rest.method || 'GET', url, json) as T;
    if (modeRef.current === 'local') return local();
    const res = await fetch(url, {
      ...rest,
      headers: { ...(json !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(rest.headers || {}) },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
    if (res.status === 401) {
      // Pernah terhubung → jangan diam-diam tampilkan data kosong.
      if (localStorage.getItem(MODE_KEY) === 'cloud') { setExpired(true); throw new Error('Sesi Google berakhir.'); }
      pickMode('local');
      return local();
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || `Gagal (${res.status})`);
    return body as T;
  }, [pickMode]);

  const reload = useCallback(async () => {
    try {
      const next = await api<AppData>('/api/data');
      if (modeRef.current === 'cloud') pickMode('cloud');
      setData(next);
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat data.');
    } finally {
      setLoading(false);
    }
  }, [api, pickMode]);

  const useLocal = useCallback(() => {
    pickMode('local');
    setExpired(false);
    resetFilter(); // filter sumber bisa menunjuk akun Gmail yang tidak ada di sini
    setData(null);
    setLoading(true);
    void reload();
  }, [pickMode, reload, resetFilter]);

  useEffect(() => {
    // Pengguna tanpa login tidak perlu bertanya ke server, kecuali baru kembali dari login Google.
    if (localStorage.getItem(MODE_KEY) === 'local' && !new URLSearchParams(location.search).has('login')) modeRef.current = 'local';
    // eslint-disable-next-line react-hooks/set-state-in-effect -- muat data awal
    void reload();
  }, [reload]);

  const catById = useMemo(() => new Map((data?.categories || []).map(c => [c.id, c])), [data]);
  const sourceLabel = useCallback((source: string) => {
    if (source === 'manual') return 'Input manual';
    return data?.accounts.find(a => a.id === source)?.email || 'Akun terputus';
  }, [data]);

  const value: Ctx = { mode, expired, useLocal, data, error, loading, reload, api, toast, filter, setFilter, resetFilter, catById, sourceLabel };

  return (
    <DataCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-40 z-50 lg:bottom-28 mx-auto flex w-[min(92vw,416px)] flex-col gap-2" aria-live="polite">
        {toasts.map(t => (
          <div key={t.id} className={`pointer-events-auto rounded-2xl border flex items-start gap-2 px-4 py-3 text-sub font-semibold shadow-lg ${t.kind === 'error'
            ? 'border-critical/40 bg-surface text-critical' : 'border-line bg-surface text-ink'}`}>
            {t.kind === 'error' ? <AlertTriangle size={18} className="mt-px shrink-0" aria-hidden /> : <Check size={18} className="mt-px shrink-0" aria-hidden />}<span className="min-w-0">{t.text}</span>
          </div>
        ))}
      </div>
    </DataCtx.Provider>
  );
}
