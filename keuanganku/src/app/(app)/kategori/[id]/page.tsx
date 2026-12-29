'use client';

import { Gauge, TrendingUpSolid } from '@/components/icons';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { PeriodBars } from '@/components/charts';
import { useApp } from '@/components/data';
import { ActionRow, FilterChips, Header, HeroNumber, heroRupiah, InsightCard, List, ListRow } from '@/components/kit';
import { Button, Field, Modal, Money } from '@/components/ui';
import { useAction } from '@/components/use-action';
import { rupiah, todayLocal } from '@/lib/format';
import { rangeLabel } from '@/lib/period';
import { explainCategory, type Cause } from '@/lib/plan';

const TOP = 6;

/** "14x, biasanya 8x" atau, kalau frekuensinya sama, harga rata-rata per transaksi. */
function causeNote(c: Cause, compared: boolean) {
  if (!compared) return `${c.count}x`;
  const usual = Math.round(c.usualCount);
  if (!c.usualCount) return `${c.count}x, biasanya tidak ada`;
  if (usual !== c.count) return `${c.count}x, biasanya ${usual || 'kurang dari 1'}x`;
  return `${c.count}x, sesering biasanya`;
}

export default function DetailKategoriPage() {
  const { id } = useParams<{ id: string }>();
  const { data, api, catById, filter, sourceLabel } = useApp();
  const { busy, run } = useAction();
  const [view, setView] = useState<'all' | 'up' | 'down'>('all');
  const [limiting, setLimiting] = useState(false);
  if (!data) return null;

  const cat = catById.get(id);
  const back = { label: 'Kembali ke Kategori', href: '/kategori' };
  if (!cat) return <Header title="Kategori tidak ditemukan" sub="Mungkin sudah dihapus." back={back} />;

  const today = todayLocal();
  const x = explainCategory(data.transactions, id, cat.type, data.settings.payday, filter.to < today ? filter.to : today, filter.source);
  const diff = x.usual === null ? 0 : Math.round(x.total - x.usual);
  const expense = cat.type === 'expense';
  const over = diff > 0;
  const driver = x.usual !== null && over ? [...x.causes].sort((a, b) => (b.value - b.usual) - (a.value - a.usual))[0] : null;
  const budget = data.budgets.find(b => b.categoryId === id)?.amount || 0;
  const question = !expense ? 'Dari mana pemasukan ini?' : over ? 'Kenapa lebih boros dari biasanya?' : 'Uangnya keluar untuk apa?';
  const change = (c: Cause) => Math.round(c.value - c.usual);
  const shown = x.causes.filter(c => view === 'all' || (view === 'up' ? change(c) > 0 : change(c) < 0));
  const rest = shown.slice(TOP);
  const period = `${rangeLabel(x.period)}${filter.source === 'all' ? '' : `, ${sourceLabel(filter.source)}`}`;

  return (
    <>
      <div className="space-y-3 lg:space-y-6">
        <Header title={cat.name} sub={question} back={back} />
        <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start lg:gap-8 xl:grid-cols-[minmax(0,1fr)_400px] xl:gap-12 lg:space-y-0">
          <div className="space-y-6">
            <HeroNumber value={heroRupiah(x.total)} chart={<PeriodBars data={x.history} />}>
              {period}, {x.usual === null ? 'belum ada periode sebelumnya untuk dibandingkan.' : !diff ? 'sama seperti biasanya.'
                : <><strong className={expense ? (over ? 'text-critical!' : 'text-good!') : ''}>{rupiah(Math.abs(diff))} {over ? 'di atas' : 'di bawah'} biasanya</strong>{x.running && ' sampai tanggal ini'}.</>}
            </HeroNumber>
            {expense && <ActionRow label={budget ? `Ubah batas ${rupiah(budget)}` : 'Atur batas bulanan'} icon={Gauge} onClick={() => setLimiting(true)} disabled={busy} />}
          </div>
          <div className="space-y-6">
            {driver && driver.value > driver.usual && (
              <InsightCard icon={TrendingUpSolid} title={`${driver.name} naik ${rupiah(driver.value - driver.usual)}`}>
                {causeNote(driver, true)}. Ini kenaikan terbesar di kategori ini.
              </InsightCard>
            )}
            <div className="space-y-3">
              {x.usual !== null && x.causes.length > 1 && <FilterChips label="Saring rincian" value={view} onChange={setView} options={[{ value: 'all', label: 'Semua' }, { value: 'up', label: 'Naik' }, { value: 'down', label: 'Turun' }]} />}
              <List title={expense ? 'Dipakai untuk' : 'Berasal dari'} empty={shown.length ? undefined : !x.causes.length ? 'Belum ada transaksi di periode ini.' : view === 'up' ? 'Tidak ada yang naik.' : 'Tidak ada yang turun.'}
                note={rest.length ? `${rest.length} lainnya, total ${rupiah(rest.reduce((s, c) => s + c.value, 0))}` : undefined}>
                {shown.slice(0, TOP).map(c => {
                  const up = x.usual === null ? 0 : change(c);
                  return <ListRow key={c.name} label={c.name} sub={causeNote(c, x.usual !== null)} value={rupiah(c.value)}
                    tag={up ? `${up > 0 ? '+' : '−'} ${rupiah(Math.abs(up))}` : undefined} tagTone={expense && up > 0 ? 'critical' : undefined} />;
                })}
              </List>
            </div>
          </div>
        </div>
      </div>

      <LimitForm key={String(limiting)} open={limiting} name={cat.name} value={budget} usual={x.usual} busy={busy} onClose={() => setLimiting(false)}
        onSave={async amount => {
          if (await run(() => api('/api/budgets', { method: 'PUT', json: { categoryId: id, amount } }), amount ? `Batas ${cat.name} disimpan.` : `Batas ${cat.name} dihapus.`)) setLimiting(false);
        }} />
    </>
  );
}

function LimitForm({ open, name, value, usual, busy, onClose, onSave }:
  { open: boolean; name: string; value: number; usual: number | null; busy: boolean; onClose: () => void; onSave: (n: number) => void }) {
  const [amount, setAmount] = useState(value);
  return (
    <Modal open={open} onClose={onClose} title={`Batas ${name}`} footer={<>
      <Button variant="secondary" type="button" onClick={onClose}>Batal</Button><Button type="submit" form="limit-form" loading={busy}>Simpan</Button>
    </>}>
      <form id="limit-form" onSubmit={e => { e.preventDefault(); onSave(amount); }}>
        <Field label="Batas per bulan" htmlFor="limit-amount" hint={`${usual ? `Biasanya kamu memakai ${rupiah(usual)}. ` : ''}Kosongkan untuk menghapus batas.`}>
          <Money id="limit-amount" value={amount} onChange={setAmount} autoFocus placeholder="0" />
        </Field>
      </form>
    </Modal>
  );
}
