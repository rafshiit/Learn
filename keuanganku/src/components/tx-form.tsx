'use client';

import { useEffect, useState } from 'react';
import { localDay, todayLocal } from '@/lib/format';
import type { Transaction, TxType } from '@/lib/types';
import { useApp } from './data';
import { Button, Field, Input, Modal, Segmented, Select } from './ui';

/** Form cepat tambah/edit transaksi. `tx` kosong = tambah manual. */
export function TxForm({ open, onClose, tx }: { open: boolean; onClose: () => void; tx?: Transaction | null }) {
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
    setType(tx?.type || 'expense');
    setAmount(tx ? String(tx.amount) : '');
    setDate(tx ? localDay(tx.date) : todayLocal());
    setCategoryId(tx?.categoryId || '');
    setDescription(tx?.description || '');
    setMerchant(tx?.merchant || '');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, tx]);

  // pastikan kategori cocok dengan jenis
  const validCat = cats.some(c => c.id === categoryId) ? categoryId : cats[0]?.id || '';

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

  const formatted = amount ? Number(amount.replace(/[^\d]/g, '') || 0).toLocaleString('id-ID') : '';

  return (
    <Modal open={open} onClose={onClose} title={tx ? 'Edit transaksi' : 'Tambah transaksi'}
      footer={<>
        <Button variant="secondary" onClick={onClose} type="button">Batal</Button>
        <Button type="submit" form="tx-form" loading={saving}>Simpan</Button>
      </>}>
      <form id="tx-form" onSubmit={submit} className="space-y-4">
        <Segmented value={type} onChange={setType}
          options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nominal (Rp)" htmlFor="tx-amount">
            <Input id="tx-amount" inputMode="numeric" autoFocus placeholder="0" value={formatted} className="text-lg font-semibold tabular"
              onChange={e => setAmount(e.target.value.replace(/[^\d]/g, ''))} required />
          </Field>
          <Field label="Tanggal" htmlFor="tx-date">
            <Input id="tx-date" type="date" value={date} onChange={e => setDate(e.target.value)} required />
          </Field>
        </div>
        <Field label="Kategori" htmlFor="tx-cat">
          <Select id="tx-cat" value={validCat} onChange={e => setCategoryId(e.target.value)}>
            {cats.map(c => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}
          </Select>
        </Field>
        <Field label="Deskripsi" htmlFor="tx-desc">
          <Input id="tx-desc" value={description} maxLength={200} placeholder="mis. Makan siang" onChange={e => setDescription(e.target.value)} />
        </Field>
        <Field label="Merchant / pihak lain" htmlFor="tx-merchant" hint="Opsional">
          <Input id="tx-merchant" value={merchant} maxLength={100} onChange={e => setMerchant(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
