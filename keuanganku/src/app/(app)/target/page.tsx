'use client';

import { HandCoins, Plus, RocketSolid, Trash2, Glyph, glyphName } from '@/components/icons';
import { useState, type FormEvent } from 'react';
import { GoalChart } from '@/components/charts';
import { useApp } from '@/components/data';
import { ActionRow, FilterChips, Header, HeroNumber, InsightCard, List, ListRow } from '@/components/kit';
import { Button, cx, Field, Input, Modal, Money } from '@/components/ui';
import { useAction } from '@/components/use-action';
import { fmtDate, rupiah, todayLocal } from '@/lib/format';
import { fmt } from '@/lib/period';
import { goalPoints, goalStatus, type GoalStatus } from '@/lib/plan';
import type { Goal } from '@/lib/types';

const ICONS = ['🎯', '🛟', '✈️', '💻', '📱', '🏍️', '🏠', '💍', '🎓', '🕌'];
const RECENT = 4;

const etaText = (s: GoalStatus) => (!s.left ? 'Tercapai' : s.eta ? fmt(s.eta, { month: 'long', year: 'numeric' }) : '> 50 tahun');
const dayText = (day: string) => fmtDate(`${day}T12:00:00+07:00`);

export default function TargetPage() {
  const { data, api } = useApp();
  const { busy, run } = useAction();
  const [picked, setPicked] = useState<string | null>(null);
  const [form, setForm] = useState<Goal | 'new' | null>(null);
  const [depositing, setDepositing] = useState(false);
  if (!data) return null;

  const goals = data.settings.goals;
  // Yang masih berjalan dan paling cepat tercapai tampil lebih dulu.
  const rows = goals.map(goal => ({ goal, st: goalStatus(goal) }))
    .sort((a, b) => Number(!a.st.left) - Number(!b.st.left) || (a.st.eta || '9999').localeCompare(b.st.eta || '9999'));
  const main = rows.find(r => r.goal.id === picked) || rows[0];
  const save = (next: Goal[], done: string) => run(() => api('/api/settings', { method: 'PUT', json: { goals: next } }), done);
  const replace = (g: Goal, done: string) => save(goals.map(x => (x.id === g.id ? g : x)), done);

  const deposits = main ? main.goal.deposits.map((d, i) => ({ ...d, i })).sort((a, b) => b.day.localeCompare(a.day) || b.i - a.i) : [];

  async function removeDeposit(i: number) {
    const d = main.goal.deposits[i];
    if (!confirm(`Hapus setoran ${rupiah(d.amount)} tanggal ${dayText(d.day)}?`)) return;
    await replace({ ...main.goal, deposits: main.goal.deposits.filter((_, x) => x !== i) }, 'Setoran dihapus.');
  }

  const primary = !main ? { label: 'Buat target', icon: Plus, onClick: () => setForm('new') }
    : main.st.left ? { label: `Setor untuk ${main.goal.name}`, icon: HandCoins, onClick: () => setDepositing(true) }
      : { label: 'Buat target berikutnya', icon: Plus, onClick: () => setForm('new') };
  const faster = main?.st.eta ? goalStatus({ ...main.goal, monthly: main.goal.monthly * 2 }) : null;

  return (
    <>
      <div className="space-y-3 lg:space-y-6">
        <Header title="Target Tabungan" sub="Kapan targetku tercapai?" action={main && { label: 'Target baru', icon: Plus, onClick: () => setForm('new') }} />
        <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-12 lg:space-y-0">
          <div className="space-y-6">
            {main ? (
              <HeroNumber value={etaText(main.st)} chart={<GoalChart data={goalPoints(main.goal)} target={main.goal.target} />}>
                {main.st.left ? <><strong>{main.goal.name}</strong> tercapai setelah {main.st.months.toLocaleString('id-ID')} setoran lagi.</>
                  : <><strong>{main.goal.name}</strong> sudah terkumpul sejak {dayText(main.st.doneOn!)}.</>}
              </HeroNumber>
            ) : <HeroNumber value="Belum ada">Tulis apa yang ingin kamu capai dan berapa yang bisa disisihkan per bulan. Tanggal tercapainya dihitung otomatis.</HeroNumber>}
            <ActionRow {...primary} disabled={busy} />
          </div>
          {main && (
            <div className="space-y-6">
              {rows.length > 1 && <FilterChips label="Pilih target" value={main.goal.id} onChange={setPicked} options={rows.map(r => ({ value: r.goal.id, label: r.goal.name }))} />}
              {faster?.eta && faster.months < main.st.months && (
                <InsightCard icon={RocketSolid} title={`Setor ${rupiah(main.goal.monthly * 2)} per bulan, ${main.st.months - faster.months} bulan lebih cepat`}>
                  Tercapai {etaText(faster)}, bukan {etaText(main.st)}.
                </InsightCard>
              )}
              <List title="Rencana">
                <ListRow label="Terkumpul" sub={`${Math.floor(main.st.used * 100)}% dari ${rupiah(main.goal.target)}`} value={rupiah(main.st.saved)} />
                <ListRow label="Setoran per bulan" sub="Ketuk untuk mengubah target" value={rupiah(main.goal.monthly)} onClick={() => setForm(main.goal)} />
              </List>
              <List title="Setoran terakhir" empty={deposits.length ? undefined : 'Belum ada setoran.'}
                note={deposits.length > RECENT ? `${deposits.length - RECENT} setoran sebelumnya tidak ditampilkan.` : undefined}>
                {deposits.slice(0, RECENT).map(d => (
                  <ListRow key={d.i} label={dayText(d.day)} value={rupiah(d.amount)} action={{ label: `Hapus setoran ${dayText(d.day)}`, icon: Trash2, onClick: () => removeDeposit(d.i), disabled: busy }} />
                ))}
              </List>
            </div>
          )}
        </div>
      </div>

      <GoalForm key={form === 'new' ? 'new' : form?.id || 'none'} open={!!form} goal={form === 'new' ? null : form} busy={busy} onClose={() => setForm(null)}
        onSave={async g => {
          const isNew = !goals.some(x => x.id === g.id);
          if (await (isNew ? save([...goals, g], 'Target dibuat.') : replace(g, 'Target diperbarui.'))) { setPicked(g.id); setForm(null); }
        }}
        onDelete={async g => {
          if (!confirm(`Hapus target "${g.name}" beserta ${g.deposits.length} catatan setorannya?`)) return;
          if (await save(goals.filter(x => x.id !== g.id), 'Target dihapus.')) { setPicked(null); setForm(null); }
        }} />
      {main && <DepositForm key={`${main.goal.id}-${depositing}`} open={depositing} goal={main.goal} left={main.st.left} busy={busy} onClose={() => setDepositing(false)}
        onSave={async d => { if (await replace({ ...main.goal, deposits: [...main.goal.deposits, d] }, 'Setoran dicatat.')) setDepositing(false); }} />}
    </>
  );
}

function GoalForm({ open, goal, busy, onClose, onSave, onDelete }:
  { open: boolean; goal: Goal | null; busy: boolean; onClose: () => void; onSave: (g: Goal) => void; onDelete: (g: Goal) => void }) {
  const [name, setName] = useState(goal?.name || '');
  const [icon, setIcon] = useState(goal?.icon || ICONS[0]);
  const [target, setTarget] = useState(goal?.target || 0);
  const [monthly, setMonthly] = useState(goal?.monthly || 0);
  const [initial, setInitial] = useState(0);

  function submit(e: FormEvent) {
    e.preventDefault();
    onSave({
      id: goal?.id || crypto.randomUUID(), name: name.trim(), icon, target, monthly,
      deposits: goal?.deposits || (initial ? [{ day: todayLocal(), amount: initial }] : []),
    });
  }
  const preview = target && monthly ? goalStatus({ id: '', name, icon, target, monthly, deposits: goal?.deposits || (initial ? [{ day: todayLocal(), amount: initial }] : []) }) : null;

  return (
    <Modal open={open} onClose={onClose} title={goal ? 'Edit target' : 'Target baru'} footer={<>
      {goal ? <Button variant="danger" type="button" disabled={busy} onClick={() => onDelete(goal)}><Trash2 size={16} aria-hidden /> Hapus</Button> : <Button variant="secondary" type="button" onClick={onClose}>Batal</Button>}
      <Button type="submit" form="goal-form" loading={busy}>Simpan</Button>
    </>}>
      <form id="goal-form" onSubmit={submit} className="space-y-4">
        <Field label="Nama target" htmlFor="goal-name"><Input id="goal-name" value={name} onChange={e => setName(e.target.value)} maxLength={40} required autoFocus placeholder="Dana darurat" /></Field>
        <div className="grid grid-cols-5 gap-2" role="group" aria-label="Ikon">
          {ICONS.map(i => <button key={i} type="button" onClick={() => setIcon(i)} aria-label={`Ikon ${glyphName(i)}`} aria-pressed={icon === i} className={cx('grid h-11 place-items-center rounded-2xl border text-title', icon === i ? 'border-accent bg-accent-soft' : 'border-transparent bg-surface-2')}><Glyph emoji={i} /></button>)}
        </div>
        <Field label="Jumlah yang dibutuhkan" htmlFor="goal-target"><Money id="goal-target" value={target} onChange={setTarget} required placeholder="15.000.000" /></Field>
        <Field label="Rencana setoran per bulan" htmlFor="goal-monthly"><Money id="goal-monthly" value={monthly} onChange={setMonthly} required placeholder="1.000.000" /></Field>
        {!goal && <Field label="Sudah terkumpul" htmlFor="goal-initial" hint="Opsional."><Money id="goal-initial" value={initial} onChange={setInitial} placeholder="0" /></Field>}
        {preview && <p className="rounded-2xl bg-accent-soft px-4 py-3 text-sub [&_strong]:font-semibold">{preview.left ? 'Perkiraan tercapai:' : 'Target ini'} <strong>{preview.left ? etaText(preview) : 'sudah tercapai'}</strong></p>}
      </form>
    </Modal>
  );
}

function DepositForm({ open, goal, left, busy, onClose, onSave }:
  { open: boolean; goal: Goal; left: number; busy: boolean; onClose: () => void; onSave: (d: Goal['deposits'][number]) => void }) {
  const [amount, setAmount] = useState(Math.min(goal.monthly, left));
  const [day, setDay] = useState(todayLocal());
  return (
    <Modal open={open} onClose={onClose} title={`Setor untuk ${goal.name}`} footer={<>
      <Button variant="secondary" type="button" onClick={onClose}>Batal</Button><Button type="submit" form="deposit-form" loading={busy}>Catat setoran</Button>
    </>}>
      <form id="deposit-form" onSubmit={e => { e.preventDefault(); onSave({ day, amount }); }} className="space-y-4">
        <Field label="Nominal" htmlFor="dep-amount" hint={`Kurang ${rupiah(left)} lagi.`}><Money id="dep-amount" value={amount} onChange={setAmount} required autoFocus /></Field>
        <Field label="Tanggal" htmlFor="dep-day"><Input id="dep-day" type="date" value={day} max={todayLocal()} onChange={e => setDay(e.target.value)} required /></Field>
        <p className="text-sub text-muted">Setoran tidak dihitung sebagai pengeluaran, jadi saldo di Beranda tidak berubah.</p>
      </form>
    </Modal>
  );
}
