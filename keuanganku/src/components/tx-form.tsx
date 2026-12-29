'use client';

import { Delete, Trash2, Glyph } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { localDay, rupiah, todayLocal } from '@/lib/format';
import type { Transaction, TxType } from '@/lib/types';
import { useApp } from './data';
import { Button, cx, Field, Input, Modal, Segmented } from './ui';

const QUICK = [10_000, 50_000, 100_000, 500_000];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0'];
const MAX_DIGITS = 13;
const keyClass = 'grid h-11 place-items-center rounded-2xl bg-surface-2 text-title font-semibold hover:brightness-95 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent motion-reduce:active:scale-100';

/** Form cepat tambah/edit transaksi. `tx` kosong = tambah manual. */
export function TxForm({ open, onClose, tx, initialType = 'expense' }: { open: boolean; onClose: () => void; tx?: Transaction | null; initialType?: TxType }) {
  const { data, api, reload, toast } = useApp();
  const [type, setType] = useState<TxType>('expense');
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(todayLocal());
  const [categoryId, setCategoryId] = useState('');
  const [description, setDescription] = useState('');
  const [merchant, setMerchant] = useState('');
  const [saving, setSaving] = useState(false);

  const cats = (data?.categories || []).filter(c => c.type === type);

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- isi ulang form setiap modal dibuka */
    setType(tx?.type || initialType);
    setAmount(tx ? String(tx.amount) : '');
    setDate(tx ? localDay(tx.date) : todayLocal());
    setCategoryId(tx?.categoryId || '');
    setDescription(tx?.description || '');
    setMerchant(tx?.merchant || '');
    /* eslint-enable react-hooks/set-state-in-effect */
    // showModal() memfokuskan tombol Tutup; di desktop keypad disembunyikan, jadi nominal harus langsung bisa diketik.
    if (matchMedia('(min-width: 64rem) and (pointer: fine)').matches) document.getElementById('tx-amount')?.focus();
  }, [open, tx, initialType]);

  // pastikan kategori cocok dengan jenis
  const validCat = cats.some(c => c.id === categoryId) ? categoryId : cats[0]?.id || '';

  // Saat dibuka atau ganti jenis, tampilkan kategori yang terpilih (bisa di luar layar).
  const catRow = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) catRow.current?.querySelector('input:checked')?.parentElement?.scrollIntoView({ inline: 'center', block: 'nearest' });
  }, [open, type, tx]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const n = Number(amount.replace(/[^\d]/g, ''));
    if (!n) { toast('Nominal harus lebih dari 0.', 'error'); return; }
    setSaving(true);
    try {
      // Jam 12:00 WIB supaya tanggal tidak bergeser karena zona waktu
      const body = { type, amount: n, date: `${date}T12:00:00+07:00`, categoryId: validCat, description, merchant };
      if (tx) await api(`/api/transactions/${tx.id}`, { method: 'PATCH', json: body });
      else await api('/api/transactions', { method: 'POST', json: body });
      toast(tx ? 'Transaksi diperbarui.' : 'Transaksi ditambahkan.');
      onClose();
      await reload();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!tx || !confirm(`Hapus transaksi "${tx.description || rupiah(tx.amount)}"?`)) return;
    setSaving(true);
    try {
      await api(`/api/transactions/${tx.id}`, { method: 'DELETE' });
      toast('Transaksi dihapus.');
      onClose();
      await reload();
    } catch (err) { toast(err instanceof Error ? err.message : 'Gagal menghapus.', 'error'); }
    finally { setSaving(false); }
  }

  const change = (v: string) => setAmount(v.replace(/[^\d]/g, '').replace(/^0+/, '').slice(0, MAX_DIGITS));

  const formatted = amount ? Number(amount.replace(/[^\d]/g, '') || 0).toLocaleString('id-ID') : '';

  return (
    <Modal open={open} onClose={onClose} title={tx ? 'Edit transaksi' : 'Tambah transaksi'}
      footer={<>
        {tx ? <Button variant="danger" onClick={remove} type="button" disabled={saving}><Trash2 size={16} aria-hidden /> Hapus</Button>
          : <Button variant="secondary" onClick={onClose} type="button">Batal</Button>}
        <Button type="submit" form="tx-form" loading={saving}>Simpan</Button>
      </>}>
      <form id="tx-form" onSubmit={submit} className="space-y-3">
        <Segmented value={type} onChange={setType}
          options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]} />
        <div className="text-center">
          <label htmlFor="tx-amount" className="sr-only">Nominal {type === 'expense' ? 'pengeluaran' : 'pemasukan'}</label>
          <div className="flex items-baseline justify-center gap-2 font-bold">
            <span className="text-title font-semibold text-muted">Rp</span>
            <input id="tx-amount" inputMode="none" autoComplete="off" autoFocus placeholder="0" value={formatted} required
              size={Math.max(formatted.length, 1)} onChange={e => change(e.target.value)}
              className={cx('min-w-0 max-w-[300px] rounded-lg bg-transparent text-center placeholder:text-muted/50 focus:outline-none',
                formatted.length > 11 ? 'text-headline' : 'text-display')} style={{ fieldSizing: 'content' } as React.CSSProperties} />
          </div>
        </div>
        <div className="flex justify-center gap-2">
          {QUICK.map(n => (
            <button key={n} type="button" onClick={() => change(String(Number(amount || 0) + n))} aria-label={`Tambah ${rupiah(n)}`}
              className="rounded-full bg-surface-2 px-3 py-2 text-caption font-semibold hover:brightness-95 active:scale-95 focus-visible:outline-2 focus-visible:outline-accent motion-reduce:active:scale-100">+{n / 1000}rb</button>
          ))}
        </div>
        <fieldset className="min-w-0">
          <legend className="mb-1 text-sub font-semibold">Kategori</legend>
          <div ref={catRow} className="-mx-5 flex snap-x gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] lg:mx-0 lg:grid lg:grid-cols-5 lg:px-0">
            {cats.map(c => (
              <label key={c.id} title={c.name}
                className="relative flex w-[78px] shrink-0 lg:w-auto cursor-pointer snap-start flex-col items-center gap-1 rounded-2xl border-2 border-transparent bg-surface-2 px-1 py-2 text-muted transition has-checked:border-accent has-checked:bg-accent-soft has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-accent">
                <input type="radio" name="tx-cat" className="sr-only" checked={c.id === validCat} onChange={() => setCategoryId(c.id)} />
                <span className="grid h-6 place-items-center"><Glyph emoji={c.icon} /></span>
                <span className="line-clamp-2 w-full text-center text-caption">{c.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="grid grid-cols-[1fr_150px] gap-2">
          <Input aria-label="Deskripsi" value={description} maxLength={200} placeholder="Deskripsi" onChange={e => setDescription(e.target.value)} className="min-w-0" />
          <Input aria-label="Tanggal" type="date" value={date} onChange={e => setDate(e.target.value)} required className="min-w-0 max-lg:px-3" />
        </div>
        <div className="grid grid-cols-3 gap-2 lg:pointer-fine:hidden" role="group" aria-label="Keypad nominal">
          {KEYS.map(k => <button key={k} type="button" onClick={() => change(amount + k)} className={keyClass}>{k}</button>)}
          <button type="button" onClick={() => change(amount.slice(0, -1))} aria-label="Hapus satu angka" className={keyClass}><Delete size={20} aria-hidden /></button>
        </div>
        <Field label="Merchant / pihak lain" htmlFor="tx-merchant" hint="Opsional. Kategori merchant ini diingat untuk sync email berikutnya.">
          <Input id="tx-merchant" value={merchant} maxLength={100} onChange={e => setMerchant(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
