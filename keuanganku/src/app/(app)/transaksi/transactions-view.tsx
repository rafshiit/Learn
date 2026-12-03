'use client';

import { Bot, Check, Inbox, Pencil, Plus, RefreshCw, Search, Trash2, X } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { TxForm } from '@/components/tx-form';
import { Button, Card, CategoryBadge, cx, Empty, Input, PageHeader, Segmented, Select, StatusPill } from '@/components/ui';
import { filterTx, fmtDateTime, rupiah } from '@/lib/format';
import type { Transaction, TxType } from '@/lib/types';

type Tab = 'all' | 'review';

export function TransactionsView() {
  const params = useSearchParams();
  const router = useRouter();
  const tab: Tab = params.get('tab') === 'review' ? 'review' : 'all';
  const { data } = useApp();
  const pending = data?.transactions.filter(t => t.status === 'pending').length || 0;
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Transaction | null>(null);

  if (!data) return null;

  const openEdit = (t: Transaction) => { setEditing(t); setFormOpen(true); };

  return (
    <>
      <PageHeader title="Transaksi & Review Sync" subtitle="Semua catatan keuangan, termasuk yang terdeteksi otomatis dari email."
        actions={<Button onClick={() => { setEditing(null); setFormOpen(true); }}><Plus size={16} /> Tambah manual</Button>} />

      <div className="mb-5">
        <Segmented value={tab} onChange={v => router.replace(v === 'review' ? '/transaksi?tab=review' : '/transaksi')}
          options={[
            { value: 'all', label: 'Semua Transaksi' },
            { value: 'review', label: <span className="flex items-center gap-2">Perlu Konfirmasi (Email Sync)
              {pending > 0 && <span className="rounded-full bg-accent px-1.5 text-[11px] text-white tabular">{pending}</span>}</span> },
          ]} />
      </div>

      {tab === 'all' ? <AllTab onEdit={openEdit} /> : <ReviewTab onEdit={openEdit} />}

      <TxForm open={formOpen} tx={editing} onClose={() => { setFormOpen(false); setEditing(null); }} />
    </>
  );
}

// ================================================================ Semua transaksi

function AllTab({ onEdit }: { onEdit: (t: Transaction) => void }) {
  const { data, filter, catById, sourceLabel, api, reload, toast } = useApp();
  const [q, setQ] = useState('');
  const [type, setType] = useState<'all' | TxType>('all');
  const [cat, setCat] = useState('all');
  const [status, setStatus] = useState<'approved' | 'ignored'>('approved');

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return filterTx(data.transactions, { ...filter, status })
      .filter(t => type === 'all' || t.type === type)
      .filter(t => cat === 'all' || t.categoryId === cat)
      .filter(t => !needle || [t.description, t.merchant, t.subject, catById.get(t.categoryId)?.name]
        .some(s => (s || '').toLowerCase().includes(needle)));
  }, [data, filter, q, type, cat, status, catById]);

  const totals = rows.reduce((s, t) => { s[t.type] += t.amount; return s; }, { income: 0, expense: 0 });

  async function remove(t: Transaction) {
    if (!confirm(`Hapus transaksi "${t.description || rupiah(t.amount)}"?`)) return;
    try {
      await api(`/api/transactions/${t.id}`, { method: 'DELETE' });
      toast('Transaksi dihapus.');
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal menghapus.', 'error'); }
  }

  async function restore(t: Transaction) {
    try {
      await api(`/api/transactions/${t.id}`, { method: 'PATCH', json: { status: 'approved' } });
      toast('Transaksi dipulihkan ke laporan.');
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal.', 'error'); }
  }

  return (
    <Card>
      <div className="mb-4 space-y-3">
        <FilterBar />
        <div className="flex flex-wrap gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <Input aria-label="Cari transaksi" placeholder="Cari deskripsi, merchant, kategori…" value={q} onChange={e => setQ(e.target.value)} className="pl-9" />
          </div>
          <Select aria-label="Tipe" value={type} onChange={e => setType(e.target.value as typeof type)} className="w-auto">
            <option value="all">Semua tipe</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option>
          </Select>
          <Select aria-label="Kategori" value={cat} onChange={e => setCat(e.target.value)} className="w-auto max-w-[220px]">
            <option value="all">Semua kategori</option>
            {data?.categories.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </Select>
          <Select aria-label="Status" value={status} onChange={e => setStatus(e.target.value as typeof status)} className="w-auto">
            <option value="approved">Masuk laporan</option><option value="ignored">Diabaikan</option>
          </Select>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted">
        <span>{rows.length} transaksi</span>
        <span>Masuk <strong className="text-pos tabular">{rupiah(totals.income)}</strong></span>
        <span>Keluar <strong className="text-ink tabular">{rupiah(totals.expense)}</strong></span>
      </div>

      {rows.length === 0 ? <Empty icon={<Inbox size={28} />} title="Tidak ada transaksi yang cocok" /> : (
        <div className="-mx-5 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="border-y border-line bg-surface-2 text-left text-xs text-muted">
                <th className="px-5 py-2.5 font-medium">Tanggal</th>
                <th className="py-2.5 font-medium">Deskripsi</th>
                <th className="py-2.5 font-medium">Kategori</th>
                <th className="py-2.5 font-medium">Sumber</th>
                <th className="py-2.5 text-right font-medium">Nominal</th>
                <th className="w-[96px] px-5 py-2.5"><span className="sr-only">Aksi</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {rows.map(t => {
                const c = catById.get(t.categoryId);
                return (
                  <tr key={t.id} className="hover:bg-surface-2/60">
                    <td className="whitespace-nowrap px-5 py-3 text-muted">{fmtDateTime(t.date)}</td>
                    <td className="max-w-[280px] py-3">
                      <p className="truncate font-medium">{t.description || '(tanpa deskripsi)'}</p>
                      {t.merchant && t.merchant !== t.description && <p className="truncate text-xs text-muted">{t.merchant}</p>}
                    </td>
                    <td className="py-3"><CategoryBadge name={c?.name || 'Tanpa kategori'} icon={c?.icon} color={c?.color} /></td>
                    <td className="max-w-[180px] truncate py-3 text-muted">{sourceLabel(t.source)}</td>
                    <td className={cx('whitespace-nowrap py-3 text-right font-semibold tabular', t.type === 'income' && 'text-pos')}>
                      {t.type === 'income' ? '+' : '−'} {rupiah(t.amount)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-1">
                        {t.status === 'ignored' && <IconBtn label="Pulihkan" onClick={() => restore(t)}><Check size={16} /></IconBtn>}
                        <IconBtn label="Edit" onClick={() => onEdit(t)}><Pencil size={16} /></IconBtn>
                        <IconBtn label="Hapus" onClick={() => remove(t)} danger><Trash2 size={16} /></IconBtn>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

function IconBtn({ label, onClick, children, danger }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick} title={label} aria-label={label}
      className={cx('rounded-md p-1.5 text-muted transition hover:bg-surface-2', danger ? 'hover:text-critical' : 'hover:text-ink')}>
      {children}
    </button>
  );
}

// ================================================================ Perlu konfirmasi

function ReviewTab({ onEdit }: { onEdit: (t: Transaction) => void }) {
  const { data, catById, sourceLabel, api, reload, toast } = useApp();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState('');
  const [syncing, setSyncing] = useState(false);

  const rows = useMemo(() => (data?.transactions || []).filter(t => t.status === 'pending'), [data]);
  const allSelected = rows.length > 0 && rows.every(r => selected.has(r.id));

  async function bulk(ids: string[], action: 'approve' | 'ignore') {
    setBusy(action + ids.join());
    try {
      await api('/api/transactions/bulk', { method: 'POST', json: { ids, action } });
      toast(`${ids.length} transaksi ${action === 'approve' ? 'disetujui' : 'diabaikan'}.`);
      setSelected(new Set());
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal.', 'error'); }
    finally { setBusy(''); }
  }

  async function patch(t: Transaction, body: Partial<Transaction>) {
    try {
      await api(`/api/transactions/${t.id}`, { method: 'PATCH', json: body });
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal menyimpan.', 'error'); }
  }

  async function sync() {
    setSyncing(true);
    try {
      const r = await api<{ results: { email: string; added: number; remaining: number; error?: string }[] }>('/api/gmail/sync', { method: 'POST', json: {} });
      for (const x of r.results) {
        if (x.error) toast(`${x.email}: ${x.error}`, 'error');
        else toast(`${x.email}: ${x.added} transaksi baru${x.remaining ? `, ${x.remaining} email lagi — klik Sync lagi` : ''}.`);
      }
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Sync gagal.', 'error'); }
    finally { setSyncing(false); }
  }

  const toggle = (id: string) => setSelected(s => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <Card>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-xl text-sm text-muted">
          Transaksi yang terdeteksi dari email ditampung di sini dulu. Periksa kategori &amp; nominal, lalu <strong>Setujui</strong> agar masuk laporan,
          atau <strong>Abaikan</strong> kalau bukan transaksi kamu (mis. transfer antar rekening sendiri).
        </p>
        <Button variant="secondary" onClick={sync} loading={syncing} disabled={!data?.accounts.length}>
          {!syncing && <RefreshCw size={16} />} Sync Sekarang
        </Button>
      </div>

      {rows.length === 0 ? (
        <Empty icon={<Inbox size={28} />} title="Tidak ada yang perlu dikonfirmasi">
          {data?.accounts.length ? 'Klik Sync Sekarang untuk mengambil email terbaru.' : 'Hubungkan akun Gmail di menu Pengaturan & Integrasi.'}
        </Empty>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map(r => r.id)))} />
              Pilih semua ({rows.length})
            </label>
            {selected.size > 0 && (
              <div className="ml-auto flex gap-2">
                <Button size="sm" onClick={() => bulk([...selected], 'approve')} loading={busy.startsWith('approve')}><Check size={14} /> Setujui {selected.size}</Button>
                <Button size="sm" variant="secondary" onClick={() => bulk([...selected], 'ignore')} loading={busy.startsWith('ignore')}><X size={14} /> Abaikan {selected.size}</Button>
              </div>
            )}
          </div>

          <ul className="space-y-3">
            {rows.map(t => {
              const cats = (data?.categories || []).filter(c => c.type === t.type);
              const c = catById.get(t.categoryId);
              return (
                <li key={t.id} className={cx('rounded-xl border p-4 transition', selected.has(t.id) ? 'border-accent/50 bg-accent-soft/40' : 'border-line')}>
                  <div className="flex gap-3">
                    <input type="checkbox" aria-label="Pilih" className="mt-1 size-4 shrink-0 accent-[var(--accent)]" checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{t.description || t.subject}</p>
                          <p className="truncate text-xs text-muted">
                            {fmtDateTime(t.date)} · {sourceLabel(t.source)}{t.subject && t.subject !== t.description ? ` · “${t.subject}”` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusPill tone="neutral">{t.parser === 'ai' ? <><Bot size={12} /> AI</> : 'Regex'}</StatusPill>
                          <span className={cx('text-lg font-semibold tabular', t.type === 'income' && 'text-pos')}>
                            {t.type === 'income' ? '+' : '−'} {rupiah(t.amount)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Select aria-label="Jenis" value={t.type} className="h-9 w-auto"
                          onChange={e => {
                            const type = e.target.value as TxType;
                            const first = data?.categories.find(x => x.type === type);
                            void patch(t, { type, categoryId: first?.id || '' });
                          }}>
                          <option value="expense">Pengeluaran</option><option value="income">Pemasukan</option>
                        </Select>
                        <Select aria-label="Kategori" value={c ? t.categoryId : ''} className="h-9 w-auto max-w-[240px]"
                          onChange={e => void patch(t, { categoryId: e.target.value })}>
                          {!c && <option value="">Pilih kategori…</option>}
                          {cats.map(x => <option key={x.id} value={x.id}>{x.icon} {x.name}</option>)}
                        </Select>
                        <div className="ml-auto flex gap-2">
                          <Button size="sm" variant="ghost" onClick={() => onEdit(t)}><Pencil size={14} /> Edit</Button>
                          <Button size="sm" variant="secondary" onClick={() => bulk([t.id], 'ignore')} loading={busy === 'ignore' + t.id}><X size={14} /> Abaikan</Button>
                          <Button size="sm" onClick={() => bulk([t.id], 'approve')} loading={busy === 'approve' + t.id}><Check size={14} /> Setujui</Button>
                        </div>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Card>
  );
}
