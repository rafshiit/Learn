'use client';

import { Database, DownloadSolid, SparklesSolid, Trash2Solid, UploadSolid, type Icon as IconType } from '@/components/icons';
import { useRef, useState } from 'react';
import { useApp } from '@/components/data';
import { Button, Card, cx, Field, Input, Modal } from '@/components/ui';
import { downloadBlob } from '@/lib/download';
import { todayLocal } from '@/lib/format';

interface Pending { title: string; warning: string; word: string; done: string; run: () => Promise<unknown> }

export function DataTools() {
  const { data, api, reload, toast, mode } = useApp();
  const place = mode === 'cloud' ? 'Google Sheet' : 'browser ini';
  const keep = mode === 'cloud' ? 'Kategori, akun Gmail, dan pengaturan tetap.' : 'Kategori dan pengaturan tetap.';
  const file = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const count = data?.transactions.length || 0;

  async function download() {
    const backup = await api('/api/backup');
    downloadBlob(new Blob([JSON.stringify(backup)], { type: 'application/json' }), `keuanganku_backup_${todayLocal()}.json`);
  }

  async function exportNow() {
    try { await download(); toast('Backup diunduh.'); }
    catch (e) { toast(e instanceof Error ? e.message : 'Gagal membuat backup.', 'error'); }
  }

  const ask = (p: Pending) => { setTyped(''); setPending(p); };

  async function pickFile(f: File | undefined) {
    if (file.current) file.current.value = '';
    if (!f) return;
    try {
      const backup = JSON.parse(await f.text());
      if (backup?.app !== 'keuanganku' || !Array.isArray(backup.transactions)) throw new Error();
      ask({
        title: 'Pulihkan backup', word: 'GANTI', done: 'Backup dipulihkan.',
        warning: `${count} transaksi, kategori, anggaran, dan pengaturan sekarang akan diganti dengan isi "${f.name}" (${backup.transactions.length} transaksi).`,
        run: () => api('/api/backup', { method: 'POST', json: backup }),
      });
    } catch { toast('File ini bukan backup Keuanganku.', 'error'); }
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault();
    if (!pending || typed.trim().toUpperCase() !== pending.word) return;
    setBusy(true);
    try {
      if (count) await download(); // gagal membuat backup = data tidak disentuh
      await pending.run();
      toast(pending.done);
      setPending(null);
      await reload();
    } catch (err) { toast(err instanceof Error ? err.message : 'Gagal.', 'error'); setPending(null); }
    finally { setBusy(false); }
  }

  return (
    <Card title={<span className="flex items-center gap-2"><Database size={18} /> Backup &amp; Data</span>}>
      <div className="-mx-2">
        <Item icon={DownloadSolid} tint="bg-sky-500/15 text-sky-700 dark:text-sky-300" label="Unduh backup" note="Transaksi, kategori, anggaran, pengaturan (JSON)" onClick={exportNow} />
        <Item icon={UploadSolid} tint="bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" label="Pulihkan backup" note="Ganti data dengan isi file JSON" onClick={() => file.current?.click()} />
        <Item icon={SparklesSolid} tint="bg-teal-500/15 text-teal-700 dark:text-teal-300" label="Muat data contoh" note="6 bulan transaksi acak, mengganti transaksimu"
          onClick={() => ask({ title: 'Muat data contoh', word: 'GANTI', done: 'Data contoh dimuat.', warning: `${count} transaksi di ${place} akan diganti dengan transaksi contoh. Kategori, anggaran, dan pengaturan tetap.`, run: () => api('/api/sample', { method: 'POST' }) })} />
        <Item icon={Trash2Solid} tint="bg-critical/15 text-critical" danger label="Hapus semua data" note="Semua transaksi dan anggaran"
          onClick={() => ask({ title: 'Hapus semua data', word: 'HAPUS', done: 'Semua transaksi & anggaran dihapus.', warning: `${count} transaksi dan semua anggaran akan dihapus dari ${place}. ${keep}`, run: () => api('/api/data', { method: 'DELETE' }) })} />
      </div>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" aria-label="File backup" onChange={e => void pickFile(e.target.files?.[0])} />

      <Modal open={!!pending} onClose={() => { if (!busy) setPending(null); }} title={pending?.title || ''}
        footer={<>
          <Button variant="secondary" type="button" onClick={() => setPending(null)} disabled={busy}>Batal</Button>
          <Button variant="danger" type="submit" form="data-confirm" loading={busy} disabled={typed.trim().toUpperCase() !== pending?.word}>Lanjutkan</Button>
        </>}>
        {pending && (
          <form id="data-confirm" onSubmit={confirm} className="space-y-4">
            <p className="text-body">{pending.warning}</p>
            {count > 0 && <p className="text-sub text-muted">Backup data sekarang diunduh otomatis lebih dulu.</p>}
            <Field label={`Ketik ${pending.word} untuk melanjutkan`} htmlFor="data-word">
              <Input id="data-word" value={typed} autoComplete="off" autoFocus onChange={e => setTyped(e.target.value)} />
            </Field>
          </form>
        )}
      </Modal>
    </Card>
  );
}

function Item({ icon: Icon, tint, label, note, onClick, danger }: { icon: IconType; tint: string; label: string; note: string; onClick: () => void; danger?: boolean }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-4 rounded-2xl p-2 text-left hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-accent">
      <span className={cx('grid size-11 shrink-0 place-items-center rounded-2xl', tint)}><Icon size={20} aria-hidden /></span>
      <span className="min-w-0"><span className={cx('block text-body font-semibold', danger && 'text-critical')}>{label}</span><span className="block text-sub text-muted">{note}</span></span>
    </button>
  );
}
