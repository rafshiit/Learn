'use client';

import { Sparkles, UserRound } from 'lucide-react';
import { useState } from 'react';
import { useIdealDaily, useSaveDaily } from '@/components/budget-cards';
import { useApp } from '@/components/data';
import { Button, Card, Field, Input, Select } from '@/components/ui';
import { rupiah } from '@/lib/format';
import { fixedCategories } from '@/lib/insight';
import { periodAt, rangeLabel } from '@/lib/period';

const digits = (s: string) => Number(s.replace(/[^\d]/g, '') || 0);
const show = (n: number) => (n ? n.toLocaleString('id-ID') : '');

function Money({ id, value, onChange, placeholder }: { id: string; value: number; onChange: (n: number) => void; placeholder: string }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm text-muted">Rp</span>
      <Input id={id} inputMode="numeric" value={show(value)} placeholder={placeholder} onChange={e => onChange(Math.min(digits(e.target.value), 1e13))} className="pl-11 font-semibold tabular" />
    </div>
  );
}

export function ProfileBudget() {
  const { data, api, reload, toast, resetFilter } = useApp();
  const s = data!.settings;
  const [nickname, setNickname] = useState(s.nickname);
  const [monthly, setMonthly] = useState(s.monthlyBudget);
  const [opening, setOpening] = useState(String(s.openingBalance || ''));
  const [payday, setPayday] = useState(s.payday);
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/api/settings', { method: 'PUT', json: { nickname: nickname.trim(), monthlyBudget: monthly, payday, openingBalance: Number(opening.replace(/[^\d-]/g, '')) || 0 } });
      if (payday !== s.payday) resetFilter();
      toast('Profil & budget disimpan.');
      await reload();
    } catch (err) { toast(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Card title={<span className="flex items-center gap-2"><UserRound size={18} /> Profil &amp; Budget Bulanan</span>}>
      <form className="space-y-4" onSubmit={save}>
        <Field label="Nama panggilan" htmlFor="pf-nick">
          <Input id="pf-nick" value={nickname} maxLength={30} placeholder={data!.me.name.split(' ')[0] || 'Namamu'} onChange={e => setNickname(e.target.value)} />
        </Field>
        <Field label="Saldo awal (Rp)" htmlFor="pf-opening" hint="Dipakai untuk menghitung Saldo Akhir.">
          <Input id="pf-opening" value={opening} placeholder="0" onChange={e => setOpening(e.target.value)} className="tabular" />
        </Field>
        <Field label="Budget pengeluaran bulanan" htmlFor="pf-month" hint="Kosongkan untuk mematikan.">
          <Money id="pf-month" value={monthly} onChange={setMonthly} placeholder="5.000.000" />
        </Field>
        <Field label="Tanggal gajian" htmlFor="pf-payday" hint={payday === 1 ? 'Budget dan statistik mengikuti bulan kalender.' : `Budget dan statistik dihitung dari gajian ke gajian. Periode sekarang: ${rangeLabel(periodAt(payday))}.`}>
          <Select id="pf-payday" value={payday} onChange={e => setPayday(Number(e.target.value))}>
            {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i ? `Tanggal ${i + 1}` : 'Tanggal 1 (bulan kalender)'}</option>)}
          </Select>
        </Field>
        <Button type="submit" loading={saving}>Simpan</Button>
      </form>
    </Card>
  );
}

export function DailyBudget() {
  const { data, api, reload, toast } = useApp();
  const s = data!.settings;
  const ideal = useIdealDaily();
  const useIdeal = useSaveDaily();
  const [draft, setDraft] = useState<number | null>(null); // null = ikuti nilai tersimpan
  const [fixed, setFixed] = useState(() => fixedCategories(s, data!.categories));
  const [saving, setSaving] = useState(false);
  const amount = draft ?? s.dailyBudget;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/api/settings', { method: 'PUT', json: { dailyBudget: amount, fixedCategoryIds: [...fixed] } });
      toast(amount ? 'Budget harian disimpan.' : 'Budget harian dimatikan.');
      await reload();
      setDraft(null);
    } catch (err) { toast(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error'); }
    finally { setSaving(false); }
  }

  return (
    <div id="budget" className="scroll-mt-4">
      <Card title="Budget Harian">
        <form className="space-y-4" onSubmit={save}>
          <Field label="Batas belanja per hari" htmlFor="pf-day" hint="Kosongkan untuk mematikan.">
            <Money id="pf-day" value={amount} onChange={setDraft} placeholder="150.000" />
          </Field>
          <fieldset>
            <legend className="text-[13px] font-bold">Kategori sewa &amp; tagihan</legend>
            <p className="mb-2 text-xs text-muted">Yang dipilih tidak dihitung di budget harian.</p>
            <div className="flex flex-wrap gap-2">
              {data!.categories.filter(c => c.type === 'expense').map(c => (
                <label key={c.id} className="cursor-pointer rounded-full bg-surface-2 px-3 py-2 text-[13px] font-semibold text-muted transition has-checked:bg-accent-soft has-checked:text-accent has-focus-visible:outline-2 has-focus-visible:outline-accent">
                  <input type="checkbox" className="sr-only" checked={fixed.has(c.id)}
                    onChange={() => setFixed(f => { const n = new Set(f); if (!n.delete(c.id)) n.add(c.id); return n; })} />
                  <span aria-hidden>{c.icon}</span> {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          <Button type="submit" loading={saving}>Simpan</Button>
        </form>

        {ideal && (
          <div className="mt-5 rounded-2xl bg-accent-soft p-4">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-xs font-bold text-accent"><Sparkles size={14} aria-hidden /> Ideal untukmu</p>
                <p className="font-display text-lg font-bold tabular">{rupiah(ideal.perDay)}<span className="text-xs text-muted">/hari</span></p>
              </div>
              <Button size="sm" disabled={!ideal.perDay || s.dailyBudget === ideal.perDay} loading={useIdeal.saving}
                onClick={async () => { await useIdeal.save(ideal.perDay); setDraft(null); }}>
                {ideal.perDay && s.dailyBudget === ideal.perDay ? 'Dipakai' : 'Pakai ini'}
              </Button>
            </div>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-[13px] tabular [&>div]:flex [&>div]:justify-between [&_dd]:font-semibold [&_dt]:text-muted">
              <div><dt>Pemasukan per periode</dt><dd>{rupiah(ideal.income)}</dd></div>
              <div><dt>− Tabungan 20%</dt><dd className="text-pos">{rupiah(ideal.save)}</dd></div>
              <div><dt>− Sewa &amp; tagihan</dt><dd className="text-critical">{rupiah(ideal.fixed)}</dd></div>
              <div><dt>÷ Hari dalam periode</dt><dd>{ideal.days}</dd></div>
            </dl>
            <p className="mt-2 text-xs text-muted">{ideal.perDay ? 'Dihitung dari rata-rata hingga 3 periode terakhir.' : 'Sewa & tagihan sudah menghabiskan sisa pemasukan setelah tabungan.'}</p>
          </div>
        )}
      </Card>
    </div>
  );
}
