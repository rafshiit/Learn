'use client';

import { Bot, CheckCircle2, ExternalLink, Filter, Mail, OctagonAlert, Plus, RefreshCw, Sheet, Unplug, AlertTriangle } from '@/components/icons';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { ConnectGoogle, ImportLocal } from '@/components/connect';
import { useApp } from '@/components/data';
import { Button, Card, Field, Input, PageHeader, Select, StatusPill, Textarea } from '@/components/ui';
import { DEFAULT_AI_MODEL } from '@/lib/defaults';
import { fmtDateTime } from '@/lib/format';
import { merchantMemory } from '@/lib/parser';
import { MAX_GMAIL_ACCOUNTS, type AiProvider, type ConnectedAccountPublic } from '@/lib/types';
import { DataTools } from './data-tools';
import { DailyBudget, ProfileBudget } from './profile-budget';

export function SettingsView() {
  const { data, toast, mode } = useApp();
  const params = useSearchParams();
  const router = useRouter();

  // Pesan hasil redirect OAuth Gmail
  useEffect(() => {
    const ok = params.get('connected'), err = params.get('error');
    if (ok) toast(`Akun ${ok} berhasil terhubung. Klik "Sync Sekarang" untuk mengambil email.`);
    const login = params.get('login');
    if (login) toast(params.get('gmail') ? `${login} terhubung, termasuk Gmail.` : `${login} terhubung. Gmail belum ikut; tambahkan di bawah.`);
    if (err) toast(err, 'error');
    if (ok || err || login) router.replace('/pengaturan');
  }, [params, router, toast]);

  if (!data) return null;

  return (
    <>
      <PageHeader title="Pengaturan & Integrasi" subtitle="Budget, koneksi Google, dan data." />
      <ImportLocal />
      <div key={mode} className="space-y-3 lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-12 lg:gap-y-6 lg:space-y-0">
        <div className="space-y-3 lg:space-y-5">
          <ProfileBudget />
          <DailyBudget />
        </div>
        <div className="space-y-3 lg:space-y-5">
        <div id="google" className="scroll-mt-4 space-y-3 lg:space-y-5">
          {mode === 'cloud' ? <><GmailAccounts /><AiParser /><EmailRules /></> : <ConnectGoogle />}
        </div>
        <DataTools />
        {mode === 'cloud' && <DatabaseInfo />}
        </div>
      </div>
    </>
  );
}

// ================================================================ Akun Gmail

function GmailAccounts() {
  const { data, api, reload, toast } = useApp();
  const [busy, setBusy] = useState('');
  const accounts = data?.accounts || [];

  async function sync(acc?: ConnectedAccountPublic) {
    setBusy('sync' + (acc?.id || 'all'));
    try {
      const r = await api<{ results: { email: string; added: number; skipped: number; remaining: number; error?: string }[] }>(
        '/api/gmail/sync', { method: 'POST', json: acc ? { accountId: acc.id } : {} });
      for (const x of r.results) {
        if (x.error) toast(`${x.email}: ${x.error}`, 'error');
        else toast(`${x.email}: ${x.added} transaksi baru masuk "Perlu Konfirmasi"${x.remaining ? `, masih ada ${x.remaining} email — klik Sync lagi` : ''}.`);
      }
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Sync gagal.', 'error'); }
    finally { setBusy(''); }
  }

  async function disconnect(acc: ConnectedAccountPublic) {
    if (!confirm(`Putuskan koneksi ${acc.email}?\n\nEmail dari akun ini tidak dibaca lagi. Transaksi yang sudah tercatat tetap ada.`)) return;
    setBusy('del' + acc.id);
    try {
      await api(`/api/accounts/${acc.id}`, { method: 'DELETE' });
      toast(`${acc.email} diputuskan.`);
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal.', 'error'); }
    finally { setBusy(''); }
  }

  async function test() {
    setBusy('test');
    try {
      const { results } = await api<{ results: { name: string; ok: boolean; message: string }[] }>('/api/gmail/test', { method: 'POST' });
      for (const r of results) toast(`${r.name}: ${r.message}`, r.ok ? 'ok' : 'error');
    } catch (e) { toast(e instanceof Error ? e.message : 'Tes gagal.', 'error'); }
    finally { setBusy(''); }
  }

  async function resetSync() {
    if (!confirm('Baca ulang email pada sync berikutnya?\n\nEmail yang dulu dilewati, atau yang transaksinya sudah kamu hapus, akan dibaca lagi. Transaksi yang masih ada tidak akan dobel.')) return;
    setBusy('reset');
    try {
      const { count } = await api<{ count: number }>('/api/gmail/reset', { method: 'POST' });
      toast(count ? `${count} email akan dibaca ulang kalau masih dalam rentang hari sync.` : 'Tidak ada email yang perlu dibaca ulang.');
    } catch (e) { toast(e instanceof Error ? e.message : 'Reset gagal.', 'error'); }
    finally { setBusy(''); }
  }

  const status = (a: ConnectedAccountPublic) =>
    a.status === 'active' ? <StatusPill tone="good"><CheckCircle2 size={12} /> Aktif</StatusPill>
      : a.status === 'expired' ? <StatusPill tone="critical"><OctagonAlert size={12} /> Kedaluwarsa</StatusPill>
        : <StatusPill tone="warning"><AlertTriangle size={12} /> Error</StatusPill>;

  return (
    <Card title={<span className="flex items-center gap-2"><Mail size={18} /> Koneksi Akun Google (Gmail Sync)</span>}
      action={accounts.length > 0 && <Button size="sm" variant="secondary" onClick={() => sync()} loading={busy === 'syncall'}>
        {busy !== 'syncall' && <RefreshCw size={14} />} Sync semua</Button>}>
      <p className="mb-4 text-sm text-muted">
        Hubungkan hingga {MAX_GMAIL_ACCOUNTS} akun Gmail dengan izin <strong>baca saja</strong> (<code className="text-xs">gmail.readonly</code>).
      </p>

      <ul className="space-y-3">
        {accounts.map((a, i) => (
          <li key={a.id} className="border-b border-line pb-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-medium uppercase tracking-wide text-muted">Akun Google {i + 1}</p>
                <p className="truncate font-medium">{a.email}</p>
                <p className="mt-0.5 text-xs text-muted">Sinkron terakhir: {a.lastSync ? fmtDateTime(a.lastSync) : 'belum pernah'}</p>
              </div>
              {status(a)}
            </div>
            {a.lastError && <p className="mt-2 rounded-xl bg-surface px-3 py-2 text-xs text-muted">{a.lastError}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {a.status === 'expired' ? (
                <a href={`/api/gmail/connect?reconnect=${a.id}`} className="inline-flex h-9 items-center gap-2 rounded-xl bg-primary px-3 text-[13px] font-bold text-on-primary hover:opacity-90"><RefreshCw size={14} /> Hubungkan ulang</a>
              ) : (
                <Button size="sm" onClick={() => sync(a)} loading={busy === 'sync' + a.id}>{busy !== 'sync' + a.id && <RefreshCw size={14} />} Sync Sekarang</Button>
              )}
              <Button size="sm" variant="danger" onClick={() => disconnect(a)} loading={busy === 'del' + a.id}><Unplug size={14} /> Putuskan Koneksi</Button>
            </div>
          </li>
        ))}
      </ul>

      {accounts.length < MAX_GMAIL_ACCOUNTS ? (
        <a href="/api/gmail/connect" className="mt-3 flex items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-4 text-sm font-medium text-accent hover:bg-surface-2">
          <Plus size={16} /> Hubungkan akun Gmail {accounts.length ? 'kedua' : ''}
        </a>
      ) : (
        <p className="mt-3 text-xs text-muted">Batas {MAX_GMAIL_ACCOUNTS} akun tercapai. Putuskan salah satu untuk mengganti.</p>
      )}

      {accounts.length > 0 && (
        <div className="mt-4 border-t border-line pt-4">
          <div className="flex gap-2 *:flex-1">
            <Button size="sm" variant="secondary" onClick={test} loading={busy === 'test'}>Tes koneksi</Button>
            <Button size="sm" variant="secondary" onClick={resetSync} loading={busy === 'reset'}>Reset sync</Button>
          </div>
          <p className="mt-3 text-xs text-muted">
            {merchantMemory(data?.transactions || []).size} merchant diingat kategorinya. Nomor rekening &amp; kartu disamarkan sebelum teks email dikirim ke AI.
          </p>
        </div>
      )}
    </Card>
  );
}

// ================================================================ Parser AI

function AiParser() {
  const { data, api, reload, toast } = useApp();
  const s = data!.settings;
  const [provider, setProvider] = useState<AiProvider>(s.aiProvider);
  const [model, setModel] = useState(s.aiModel);
  const [key, setKey] = useState('');
  const [saving, setSaving] = useState(false);

  async function save(clearKey = false) {
    setSaving(true);
    try {
      await api('/api/settings', {
        method: 'PUT',
        json: { aiProvider: provider, aiModel: model.trim(), ...(clearKey ? { apiKey: '' } : key.trim() ? { apiKey: key.trim() } : {}) },
      });
      setKey('');
      toast(clearKey ? 'API key dihapus.' : 'Pengaturan AI disimpan.');
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal menyimpan.', 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Card title={<span className="flex items-center gap-2"><Bot size={18} /> Konfigurasi API &amp; AI Parser</span>}>
      <p className="mb-4 text-sm text-muted">
        Dengan AI, nominal, tanggal, merchant, dan jenis transaksi diekstrak lebih akurat dari format email yang beragam.
        Tanpa AI, aplikasi memakai pencocokan pola (regex). API key disimpan <strong>terenkripsi</strong> dan tidak pernah dikirim balik ke browser.
      </p>
      <form className="space-y-4" onSubmit={e => { e.preventDefault(); void save(); }}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Penyedia AI" htmlFor="ai-provider">
            <Select id="ai-provider" value={provider} onChange={e => setProvider(e.target.value as AiProvider)}>
              <option value="none">Tanpa AI (regex)</option>
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI</option>
            </Select>
          </Field>
          <Field label="Model" htmlFor="ai-model" hint="Kosongkan untuk default.">
            <Input id="ai-model" value={model} disabled={provider === 'none'} onChange={e => setModel(e.target.value)}
              placeholder={provider === 'none' ? '—' : DEFAULT_AI_MODEL[provider]} />
          </Field>
        </div>
        <Field label="API Key" htmlFor="ai-key"
          hint={s.hasApiKey ? <>Tersimpan: <code>{s.apiKeyHint}</code>. Isi kolom ini hanya untuk mengganti.</> : 'Belum ada API key.'}>
          <Input id="ai-key" type="password" autoComplete="off" value={key} disabled={provider === 'none'} onChange={e => setKey(e.target.value)}
            placeholder={provider === 'gemini' ? 'AIza…' : provider === 'openai' ? 'sk-…' : ''} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" loading={saving}>Simpan</Button>
          {s.hasApiKey && <Button type="button" variant="danger" onClick={() => save(true)} disabled={saving}>Hapus API key</Button>}
        </div>
      </form>
    </Card>
  );
}

// ================================================================ Aturan filter email

const lines = (s: string) => [...new Set(s.split(/[\n,]/).map(x => x.trim()).filter(Boolean))];

function EmailRules() {
  const { data, api, reload, toast } = useApp();
  const s = data!.settings;
  const [senders, setSenders] = useState(s.senderWhitelist.join('\n'));
  const [subjects, setSubjects] = useState(s.subjectKeywords.join('\n'));
  const [days, setDays] = useState(String(s.syncDays));
  const [saving, setSaving] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/api/settings', {
        method: 'PUT',
        json: {
          senderWhitelist: lines(senders), subjectKeywords: lines(subjects),
          syncDays: Math.min(Math.max(Number(days) || 30, 1), 365),
        },
      });
      toast('Aturan disimpan.');
      await reload();
    } catch (err) { toast(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Card title={<span className="flex items-center gap-2"><Filter size={18} /> Aturan Filter Email</span>}>
      <form className="space-y-4" onSubmit={save}>
        <Field label="Pengirim yang dipantau (whitelist)" htmlFor="rules-senders"
          hint="Satu per baris. Bisa domain (bca.co.id) atau alamat lengkap (noreply@bank.co.id).">
          <Textarea id="rules-senders" rows={7} value={senders} onChange={e => setSenders(e.target.value)} className="font-mono text-[13px]" />
        </Field>
        <Field label="Kata kunci subjek (opsional)" htmlFor="rules-subjects"
          hint="Satu per baris, mis. Transaksi Berhasil, Transfer, Pembayaran. Kosongkan untuk mengambil semua email dari pengirim di atas.">
          <Textarea id="rules-subjects" rows={3} value={subjects} onChange={e => setSubjects(e.target.value)} />
        </Field>
        <Field label="Ambil email (hari terakhir)" htmlFor="rules-days">
          <Input id="rules-days" type="number" min={1} max={365} value={days} onChange={e => setDays(e.target.value)} />
        </Field>
        <Button type="submit" loading={saving}>Simpan aturan</Button>
      </form>
    </Card>
  );
}

// ================================================================ Info database

function DatabaseInfo() {
  const { data } = useApp();
  return (
    <Card title={<span className="flex items-center gap-2"><Sheet size={18} /> Penyimpanan Data</span>}>
      <p className="text-sm text-muted">
        Semua data disimpan di Google Sheet <strong>Keuanganku DB</strong> di Google Drive akun <strong>{data?.me.email}</strong>.
        Token Gmail &amp; API key disimpan terenkripsi.
      </p>
      <a href={data?.me.sheetUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-accent">
        Buka Google Sheet <ExternalLink size={14} />
      </a>
    </Card>
  );
}
