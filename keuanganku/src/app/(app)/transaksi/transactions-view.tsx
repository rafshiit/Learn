'use client';

import { Bot, Check, Inbox, Pencil, RefreshCw, Search, Trash2, X } from '@/components/icons';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useApp } from '@/components/data';
import { FilterBar } from '@/components/filter-bar';
import { TxForm } from '@/components/tx-form';
import { heroRupiah } from '@/components/kit';
import { Button, Card, cx, Empty, IconTile, Input, MainNumber, PageHeader, Segmented, Select, StatusPill } from '@/components/ui';
import { filterTx, fmtDate, fmtDateTime, localDay, rupiah, todayLocal } from '@/lib/format';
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
      <PageHeader title="Transaksi" subtitle="Semua catatan keuangan, termasuk yang terdeteksi otomatis dari email." />

      <div className="mb-3 lg:mb-5 lg:max-w-md">
        <Segmented value={tab} onChange={v => router.replace(v === 'review' ? '/transaksi?tab=review' : '/transaksi')}
          options={[
            { value: 'all', label: 'Semua Transaksi' },
            { value: 'review', label: <span className="flex items-center gap-2">Perlu Konfirmasi
              {pending > 0 && <span className="rounded-full bg-critical px-1.5 text-caption font-semibold text-white tabular dark:text-black">{pending}</span>}</span> },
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

  const days = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const t of rows) {
      const k = localDay(t.date);
      map.set(k, [...(map.get(k) || []), t]);
    }
    return [...map.entries()];
  }, [rows]);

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
    <div className="space-y-3 lg:grid lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-x-12 lg:gap-y-6 lg:space-y-0">
      <div className="flex flex-col gap-3 lg:sticky lg:top-8 lg:gap-4">
      <Card className="space-y-2">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
          <Input aria-label="Cari transaksi" placeholder="Cari deskripsi, merchant, kategori…" value={q} onChange={e => setQ(e.target.value)} className="pl-11" />
        </div>
        <FilterBar />
        <div className="grid grid-cols-2 gap-2">
          <Select className="max-lg:pl-3" aria-label="Tipe" value={type} onChange={e => setType(e.target.value as typeof type)}>
            <option value="all">Semua tipe</option><option value="income">Pemasukan</option><option value="expense">Pengeluaran</option>
          </Select>
          <Select className="max-lg:pl-3" aria-label="Status" value={status} onChange={e => setStatus(e.target.value as typeof status)}>
            <option value="approved">Masuk laporan</option><option value="ignored">Diabaikan</option>
          </Select>
        </div>
        <Select className="max-lg:pl-3" aria-label="Kategori" value={cat} onChange={e => setCat(e.target.value)}>
          <option value="all">Semua kategori</option>
          {data?.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
      </Card>

      <div className="max-lg:order-first">
      <MainNumber label="Selisih" value={`${totals.income < totals.expense ? '−' : '+'} ${heroRupiah(Math.abs(totals.income - totals.expense))}`} />
      <div className="grid grid-cols-2 gap-3">
        <Total label="Pemasukan" value={totals.income} dot="bg-income" className="text-pos" />
        <Total label="Pengeluaran" value={totals.expense} dot="bg-expense" className="text-critical" />
      </div>
      </div>
      <p className="px-1 text-sub text-muted">{rows.length} transaksi</p>
      </div>

      <div className="space-y-3 lg:space-y-4">
      {rows.length === 0 ? <Card><Empty icon={<Inbox size={28} />} title="Tidak ada transaksi yang cocok" /></Card> : days.map(([day, txs]) => {
        const net = txs.reduce((s, t) => s + (t.type === 'income' ? t.amount : -t.amount), 0);
        return (
          <Card key={day}>
            <div className="mb-4 flex items-baseline justify-between gap-3 text-sub font-semibold text-muted">
              <h2>{dayLabel(day)}</h2>
              <span className="tabular">{net < 0 ? '−' : '+'} {rupiah(Math.abs(net))}</span>
            </div>
            <ul className="space-y-4">
              {txs.map(t => {
                const c = catById.get(t.categoryId);
                return (
                  <li key={t.id} className="flex items-start gap-3">
                    <IconTile icon={c?.icon} color={c?.color} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-body font-semibold">{t.description || '(tanpa deskripsi)'}</p>
                      {t.merchant && t.merchant !== t.description && <p className="truncate text-sub text-muted">{t.merchant}</p>}
                      <p className="truncate text-sub text-muted">{c?.name || 'Tanpa kategori'}</p>
                      <p className="break-words text-sub text-muted">{fmtDateTime(t.date)} · {sourceLabel(t.source)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className={cx('text-body font-semibold tabular', t.type === 'income' && 'text-pos')}>
                        {t.type === 'income' ? '+' : '−'} {rupiah(t.amount)}
                      </span>
                      <div className="-mr-2 flex">
                        {t.status === 'ignored' && <IconBtn label="Pulihkan" onClick={() => restore(t)}><Check size={16} /></IconBtn>}
                        <IconBtn label="Edit" onClick={() => onEdit(t)}><Pencil size={16} /></IconBtn>
                        <IconBtn label="Hapus" onClick={() => remove(t)} danger><Trash2 size={16} /></IconBtn>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
      </div>
    </div>
  );
}

function dayLabel(day: string) {
  if (day === todayLocal()) return 'Hari ini';
  if (day === localDay(new Date(Date.now() - 864e5).toISOString())) return 'Kemarin';
  return fmtDate(`${day}T12:00:00+07:00`);
}

function Total({ label, value, dot, className }: { label: string; value: number; dot: string; className: string }) {
  return (
    <div className="min-w-0 py-1">
      <p className="flex items-center gap-2 text-sub text-muted"><span className={cx('size-2 rounded-full', dot)} aria-hidden />{label}</p>
      <p className={cx('mt-1 text-body font-semibold tabular', className)}>{rupiah(value)}</p>
    </div>
  );
}

function IconBtn({ label, onClick, children, danger }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean }) {
  return (
    <button onClick={onClick} title={label} aria-label={label}
      className={cx('grid size-9 place-items-center rounded-xl text-muted transition hover:bg-surface-2', danger ? 'hover:text-critical' : 'hover:text-ink')}>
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
        <p className="max-w-xl text-sub text-muted">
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
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl bg-surface-2 px-3 py-2 text-sub">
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
                <li key={t.id} className={cx('-mx-2 rounded-2xl p-2 transition', selected.has(t.id) && 'bg-accent-soft/60')}>
                  <div className="flex gap-3">
                    <input type="checkbox" aria-label="Pilih" className="mt-1 size-4 shrink-0 accent-[var(--accent)]" checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="truncate text-body font-semibold">{t.description || t.subject}</p>
                          <p className="truncate text-sub text-muted">
                            {fmtDateTime(t.date)} · {sourceLabel(t.source)}{t.subject && t.subject !== t.description ? ` · “${t.subject}”` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusPill tone="neutral">{t.parser === 'ai' ? <><Bot size={12} /> AI</> : 'Regex'}</StatusPill>
                          <span className={cx('text-title font-semibold tabular', t.type === 'income' && 'text-pos')}>
                            {t.type === 'income' ? '+' : '−'} {rupiah(t.amount)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <Select aria-label="Jenis" value={t.type} className="h-10! w-auto"
                          onChange={e => {
                            const type = e.target.value as TxType;
                            const first = data?.categories.find(x => x.type === type);
                            void patch(t, { type, categoryId: first?.id || '' });
                          }}>
                          <option value="expense">Pengeluaran</option><option value="income">Pemasukan</option>
                        </Select>
                        <Select aria-label="Kategori" value={c ? t.categoryId : ''} className="h-10! min-w-0 max-w-full w-auto"
                          onChange={e => void patch(t, { categoryId: e.target.value })}>
                          {!c && <option value="">Pilih kategori…</option>}
                          {cats.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </Select>
                        <div className="-ml-7 flex w-[calc(100%+1.75rem)] gap-1.5 *:flex-1 *:px-2 lg:ml-auto lg:w-auto lg:*:flex-none lg:*:px-3">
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
