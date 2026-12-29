'use client';

import { Check, Plus, Trash2, Undo2 } from '@/components/icons';
import { useState, type FormEvent } from 'react';
import { useApp } from '@/components/data';
import { ActionRow, FilterChips, FloatingCard, Header, HeroNumber, heroRupiah, List, ListRow } from '@/components/kit';
import { Button, Field, Input, Modal, Money, Select } from '@/components/ui';
import { useAction } from '@/components/use-action';
import { filterTx, localDay, rupiah, todayLocal } from '@/lib/format';
import { fixedCategories } from '@/lib/insight';
import { addDays, dayName, fmt, periodAt } from '@/lib/period';
import { billRef, dueText, upcomingBills, type Due } from '@/lib/plan';
import type { Bill, Transaction } from '@/lib/types';

const SOON = 30; // hari

export default function TagihanPage() {
  const { data, api } = useApp();
  const { busy, run } = useAction();
  const [form, setForm] = useState<Bill | 'new' | null>(null);
  const [show, setShow] = useState<'due' | 'paid'>('due');
  const [paying, setPaying] = useState<Due | null>(null);
  if (!data) return null;

  const bills = data.settings.bills;
  const due = upcomingBills(bills, data.transactions);
  const next = due[0];
  const later = due.slice(1).filter(d => d.inDays <= SOON);
  const paid = filterTx(data.transactions, { ...periodAt(1), status: 'approved' }).filter(t => t.messageId.startsWith('bill:'));
  const save = (list: Bill[], done: string) => run(() => api('/api/settings', { method: 'PUT', json: { bills: list } }), done);

  async function undo(t: Transaction) {
    if (!confirm(`Batalkan pembayaran "${t.description}"?\n\nTransaksi ${rupiah(t.amount)} ikut dihapus.`)) return;
    await run(() => api(`/api/transactions/${t.id}`, { method: 'DELETE' }), 'Pembayaran dibatalkan.');
  }

  const today = todayLocal();
  const week = Array.from({ length: 7 }, (_, i) => {
    const key = addDays(today, i);
    const names = due.filter(d => d.due === key).map(d => d.bill.name);
    return { key, top: fmt(key, { weekday: 'short' }), main: String(Number(key.slice(8))), marked: names.length > 0, now: !i, label: `${dayName(key)}: ${names.join(', ') || 'tidak ada tagihan'}` };
  });

  return (
    <>
      <div className="space-y-3 lg:space-y-6">
        <Header title="Tagihan Rutin" sub="Apa yang harus dibayar berikutnya?" action={next && { label: 'Tagihan baru', icon: Plus, onClick: () => setForm('new') }} />
        <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-12 lg:space-y-0">
          <div className="space-y-6">
            {next ? (
              <HeroNumber value={heroRupiah(next.bill.amount)}>
                <strong>{next.bill.name}</strong> {next.inDays < 0 ? '' : 'jatuh tempo '}<strong className={next.inDays < 0 ? 'text-critical!' : next.inDays <= 3 ? 'text-warning!' : ''}>{dueText(next.inDays)}</strong>
                {later.length ? `, lalu ${later.length} tagihan lagi dalam ${SOON} hari.` : `, tidak ada tagihan lain dalam ${SOON} hari.`}
              </HeroNumber>
            ) : <HeroNumber value="Belum ada">Catat sewa, listrik, internet, atau langganan sekali saja. Setiap bulan kamu tinggal melihat mana yang jatuh tempo berikutnya.</HeroNumber>}
            {next && <FloatingCard label="Tagihan 7 hari ke depan" days={week} />}
            {next ? <ActionRow label={`Tandai ${next.bill.name} lunas`} icon={Check} onClick={() => setPaying(next)} disabled={busy} />
              : <ActionRow label="Tambah tagihan" icon={Plus} onClick={() => setForm('new')} disabled={busy} />}
          </div>
          {next && (
            <div className="space-y-3">
              <FilterChips label="Tampilkan tagihan" value={show} onChange={setShow} options={[{ value: 'due', label: 'Belum dibayar' }, { value: 'paid', label: 'Sudah dibayar' }]} />
              {show === 'due' ? (
                <List title="Jatuh tempo berikutnya" aside={rupiah(due.reduce((s, d) => s + d.bill.amount, 0))} note="Ketuk tagihan untuk mengubahnya.">
                  {due.map(({ bill, due: day, inDays }) => (
                    <ListRow key={bill.id} lead={Number(day.slice(8))} label={bill.name} value={rupiah(bill.amount)} onClick={() => setForm(bill)}
                      sub={`${fmt(day, { month: 'long' })}, ${dueText(inDays)}`} subTone={inDays < 0 ? 'critical' : inDays <= 3 ? 'warning' : undefined} />
                  ))}
                </List>
              ) : (
                <List title={`Dibayar ${fmt(today, { month: 'long' })}`} aside={paid.length ? rupiah(paid.reduce((s, t) => s + t.amount, 0)) : undefined} empty={paid.length ? undefined : 'Belum ada tagihan yang dibayar bulan ini.'}>
                  {paid.map(t => (
                    <ListRow key={t.id} lead={Number(localDay(t.date).slice(8))} label={t.description} sub="Lunas" subTone="good" value={rupiah(t.amount)}
                      action={{ label: `Batalkan pembayaran ${t.description}`, icon: Undo2, onClick: () => undo(t), disabled: busy }} />
                  ))}
                </List>
              )}
            </div>
          )}
        </div>
      </div>

      <BillForm key={form === 'new' ? 'new' : form?.id || 'none'} open={!!form} bill={form === 'new' ? null : form} busy={busy} onClose={() => setForm(null)}
        onSave={async b => {
          const isNew = !bills.some(x => x.id === b.id);
          if (await save(isNew ? [...bills, b] : bills.map(x => (x.id === b.id ? b : x)), isNew ? 'Tagihan ditambahkan.' : 'Tagihan diperbarui.')) setForm(null);
        }}
        onDelete={async b => {
          if (!confirm(`Hapus tagihan "${b.name}"?\n\nTransaksi yang sudah dibayar tetap ada.`)) return;
          if (await save(bills.filter(x => x.id !== b.id), 'Tagihan dihapus.')) setForm(null);
        }} />
      <PayForm key={paying ? billRef(paying.bill.id, paying.due) : 'none'} due={paying} busy={busy} onClose={() => setPaying(null)}
        onSave={async (d, amount, day) => {
          const ok = await run(() => api('/api/transactions', {
            method: 'POST',
            json: { type: 'expense', amount, date: `${day}T12:00:00+07:00`, categoryId: d.bill.categoryId, description: d.bill.name, merchant: '', billRef: billRef(d.bill.id, d.due) },
          }), `${d.bill.name} lunas dan dicatat sebagai pengeluaran.`);
          if (ok) setPaying(null);
        }} />
    </>
  );
}

function PayForm({ due, busy, onClose, onSave }: { due: Due | null; busy: boolean; onClose: () => void; onSave: (d: Due, amount: number, day: string) => void }) {
  const [amount, setAmount] = useState(due?.bill.amount || 0);
  const [day, setDay] = useState(todayLocal());
  return (
    <Modal open={!!due} onClose={onClose} title={`${due?.bill.name || 'Tagihan'} sudah dibayar?`} footer={<>
      <Button variant="secondary" type="button" onClick={onClose}>Belum</Button><Button type="submit" form="pay-form" loading={busy}>Ya, catat</Button>
    </>}>
      <form id="pay-form" onSubmit={e => { e.preventDefault(); if (due) onSave(due, amount, day); }} className="space-y-4">
        <Field label="Nominal dibayar" htmlFor="pay-amount"><Money id="pay-amount" value={amount} onChange={setAmount} required autoFocus /></Field>
        <Field label="Tanggal bayar" htmlFor="pay-day"><Input id="pay-day" type="date" value={day} max={todayLocal()} onChange={e => setDay(e.target.value)} required /></Field>
        <p className="text-sub text-muted">Ini hanya mencatat. Keuanganku tidak mengirim uang ke penagih.</p>
      </form>
    </Modal>
  );
}

function BillForm({ open, bill, busy, onClose, onSave, onDelete }:
  { open: boolean; bill: Bill | null; busy: boolean; onClose: () => void; onSave: (b: Bill) => void; onDelete: (b: Bill) => void }) {
  const { data } = useApp();
  const cats = data!.categories.filter(c => c.type === 'expense');
  const [name, setName] = useState(bill?.name || '');
  const [amount, setAmount] = useState(bill?.amount || 0);
  const [day, setDay] = useState(bill?.day || Number(todayLocal().slice(8)));
  const [categoryId, setCategoryId] = useState(bill?.categoryId ?? [...fixedCategories(data!.settings, data!.categories)][0] ?? '');

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave({ id: bill?.id || crypto.randomUUID(), name: name.trim(), amount, day, categoryId, since: bill?.since || todayLocal() });
  }

  return (
    <Modal open={open} onClose={onClose} title={bill ? 'Edit tagihan' : 'Tagihan baru'} footer={<>
      {bill ? <Button variant="danger" type="button" disabled={busy} onClick={() => onDelete(bill)}><Trash2 size={16} aria-hidden /> Hapus</Button> : <Button variant="secondary" type="button" onClick={onClose}>Batal</Button>}
      <Button type="submit" form="bill-form" loading={busy}>Simpan</Button>
    </>}>
      <form id="bill-form" onSubmit={submit} className="space-y-4">
        <Field label="Nama tagihan" htmlFor="bill-name"><Input id="bill-name" value={name} onChange={e => setName(e.target.value)} maxLength={60} required autoFocus placeholder="Internet rumah" /></Field>
        <Field label="Nominal per bulan" htmlFor="bill-amount" hint="Bisa diubah saat mencatat pembayaran."><Money id="bill-amount" value={amount} onChange={setAmount} required placeholder="350.000" /></Field>
        <Field label="Jatuh tempo setiap tanggal" htmlFor="bill-day" hint={day > 28 ? 'Di bulan yang lebih pendek memakai hari terakhirnya.' : undefined}>
          <Select id="bill-day" value={day} onChange={e => setDay(Number(e.target.value))}>{Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>Tanggal {i + 1}</option>)}</Select>
        </Field>
        <Field label="Kategori" htmlFor="bill-cat">
          <Select id="bill-cat" value={categoryId} onChange={e => setCategoryId(e.target.value)}><option value="">Tanpa kategori</option>{cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
        </Field>
      </form>
    </Modal>
  );
}
