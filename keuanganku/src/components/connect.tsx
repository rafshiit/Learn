'use client';

import { CloudUploadSolid, MailCheck, ShieldCheck, Smartphone } from '@/components/icons';
import { useEffect, useState } from 'react';
import { LOCAL_KEY, localLeftover } from '@/lib/local-store';
import { useApp } from './data';
import { Button, Card, Mascot } from './ui';

export function GoogleButton({ label }: { label: string }) {
  return (
    <a href="/api/auth/login" className="flex h-12 w-full items-center justify-center gap-3 rounded-2xl border border-line bg-surface text-body font-semibold transition hover:bg-surface-2">
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      {label}
    </a>
  );
}

/** Pengaturan, mode tanpa login. */
export function ConnectGoogle() {
  return (
    <Card title={<span className="flex items-center gap-2"><MailCheck size={18} /> Hubungkan Google &amp; Gmail</span>}>
      <p className="mb-4 text-sub text-muted">Opsional. Transaksi dari email bank tercatat otomatis, dan data tersimpan di Google Sheet milikmu sehingga bisa dibuka dari perangkat lain.</p>
      <GoogleButton label="Hubungkan Google" />
      <ul className="mt-4 space-y-2 text-sub text-muted">
        <li className="flex gap-2"><Smartphone size={15} className="shrink-0" aria-hidden /> Sekarang datamu hanya ada di browser ini. Menghapus data browser ikut menghapusnya, jadi unduh backup sesekali.</li>
        <li className="flex gap-2"><ShieldCheck size={15} className="shrink-0" aria-hidden /> Izin Gmail hanya untuk membaca. Hanya email yang didaftarkan pemilik aplikasi yang bisa terhubung.</li>
      </ul>
    </Card>
  );
}

/** Mode Google: tawarkan memindahkan data yang dicatat sebelum login. */
export function ImportLocal() {
  const { mode, api, reload, toast } = useApp();
  const [left, setLeft] = useState<{ transactions: number } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- baca penyimpanan browser setelah mount
    setLeft(localLeftover());
  }, []);
  if (mode !== 'cloud' || !left) return null;

  async function move() {
    setBusy(true);
    try {
      const { localApi } = await import('@/lib/local-api');
      const { transactions } = await api<{ transactions: number }>('/api/import', { method: 'POST', json: localApi('GET', '/api/backup', undefined) });
      localStorage.removeItem(LOCAL_KEY);
      setLeft(null);
      toast(`${transactions} transaksi dipindahkan ke Google Sheet.`);
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal memindahkan.', 'error'); }
    finally { setBusy(false); }
  }

  function discard() {
    if (!confirm(`Hapus data di perangkat ini?\n\n${left!.transactions} transaksi yang dicatat sebelum terhubung ke Google akan hilang.`)) return;
    localStorage.removeItem(LOCAL_KEY);
    setLeft(null);
  }

  return (
    <Card className="mb-3 lg:mb-5">
      <div className="flex items-center gap-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-accent-soft text-accent"><CloudUploadSolid size={22} aria-hidden /></span>
        <div className="min-w-0">
          <h2 className="text-body font-semibold">Pindahkan data dari perangkat ini</h2>
          <p className="text-sub text-muted">{left.transactions} transaksi dicatat sebelum terhubung. Data di Google Sheet tidak ditimpa.</p>
        </div>
      </div>
      <div className="mt-4 flex gap-2 *:flex-1">
        <Button variant="secondary" onClick={discard} disabled={busy}>Buang</Button>
        <Button onClick={move} loading={busy}>Pindahkan</Button>
      </div>
    </Card>
  );
}

export function SessionExpired() {
  const { useLocal: switchLocal } = useApp();
  return (
    <div className="mt-16 rounded-[28px] bg-surface p-6 text-center shadow-soft lg:mx-auto lg:max-w-md">
      <Mascot className="mx-auto size-20" />
      <h1 className="mt-4 text-title font-semibold">Sesi Google berakhir</h1>
      <p className="mb-5 mt-2 text-sub text-muted">Datamu aman di Google Sheet. Masuk lagi untuk membukanya.</p>
      <GoogleButton label="Masuk lagi" />
      <Button variant="ghost" className="mt-2 w-full" onClick={switchLocal}>Pakai tanpa login</Button>
    </div>
  );
}
