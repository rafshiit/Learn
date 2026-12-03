'use client';

import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '@/components/data';
import { Button, Card, CategoryBadge, cx, Field, Input, Modal, PageHeader, Segmented, Textarea } from '@/components/ui';
import { PALETTE } from '@/lib/defaults';
import type { Category, TxType } from '@/lib/types';

const ICONS = ['🍔', '☕', '🛒', '🛍️', '🚗', '⛽', '🚌', '🏠', '💡', '📱', '🧾', '🎬', '🎮', '💊', '📚', '✈️', '🎁', '💼', '💸', '📈', '🏦', '🔁', '❤️', '📦'];

export default function KategoriPage() {
  const { data, api, reload, toast } = useApp();
  const [type, setType] = useState<TxType>('expense');
  const [editing, setEditing] = useState<Category | null>(null);
  const [open, setOpen] = useState(false);

  if (!data) return null;
  const cats = data.categories.filter(c => c.type === type);
  const used = (id: string) => data.transactions.filter(t => t.categoryId === id).length;

  async function remove(c: Category) {
    const n = used(c.id);
    if (!confirm(`Hapus kategori "${c.name}"?${n ? `\n\n${n} transaksi akan menjadi "Tanpa kategori".` : ''}`)) return;
    try {
      await api(`/api/categories/${c.id}`, { method: 'DELETE' });
      toast('Kategori dihapus.');
      await reload();
    } catch (e) { toast(e instanceof Error ? e.message : 'Gagal menghapus.', 'error'); }
  }

  return (
    <>
      <PageHeader title="Manajemen Kategori"
        subtitle="Kata kunci dipakai untuk menandai kategori otomatis saat transaksi terdeteksi dari email."
        actions={<Button onClick={() => { setEditing(null); setOpen(true); }}><Plus size={16} /> Kategori baru</Button>} />

      <div className="mb-5">
        <Segmented value={type} onChange={setType} options={[
          { value: 'expense', label: `Pengeluaran (${data.categories.filter(c => c.type === 'expense').length})` },
          { value: 'income', label: `Pemasukan (${data.categories.filter(c => c.type === 'income').length})` },
        ]} />
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cats.map(c => (
          <Card key={c.id} className="flex flex-col gap-3">
            <div className="flex items-start gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl text-xl" style={{ background: `${c.color}22` }} aria-hidden>{c.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.name}</p>
                <p className="text-xs text-muted">{used(c.id)} transaksi</p>
              </div>
              <div className="flex gap-1">
                <button onClick={() => { setEditing(c); setOpen(true); }} aria-label={`Edit ${c.name}`} className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-ink"><Pencil size={16} /></button>
                <button onClick={() => remove(c)} aria-label={`Hapus ${c.name}`} className="rounded-md p-1.5 text-muted hover:bg-surface-2 hover:text-critical"><Trash2 size={16} /></button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {c.keywords.length ? c.keywords.map(k => (
                <span key={k} className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 font-mono text-[11px] text-muted">{k}</span>
              )) : <span className="text-xs text-muted">Tanpa kata kunci — dipakai sebagai kategori cadangan.</span>}
            </div>
          </Card>
        ))}
      </div>

      <CategoryForm open={open} onClose={() => setOpen(false)} category={editing} defaultType={type}
        nextColor={PALETTE[cats.length % PALETTE.length]} />
    </>
  );
}

function CategoryForm({ open, onClose, category, defaultType, nextColor }:
  { open: boolean; onClose: () => void; category: Category | null; defaultType: TxType; nextColor: string }) {
  const { api, reload, toast } = useApp();
  const [type, setType] = useState<TxType>(defaultType);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('🏷️');
  const [color, setColor] = useState(nextColor);
  const [keywords, setKeywords] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    /* eslint-disable react-hooks/set-state-in-effect -- isi ulang form saat modal dibuka */
    setType(category?.type || defaultType);
    setName(category?.name || '');
    setIcon(category?.icon || '🏷️');
    setColor(category?.color || nextColor);
    setKeywords(category?.keywords.join(', ') || '');
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [open, category, defaultType, nextColor]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const body = {
      type, name: name.trim(), icon: icon.trim() || '🏷️', color,
      keywords: [...new Set(keywords.split(/[,\n]/).map(k => k.trim().toLowerCase()).filter(Boolean))],
    };
    try {
      if (category) await api(`/api/categories/${category.id}`, { method: 'PATCH', json: body });
      else await api('/api/categories', { method: 'POST', json: body });
      toast(category ? 'Kategori diperbarui.' : 'Kategori ditambahkan.');
      onClose();
      await reload();
    } catch (err) { toast(err instanceof Error ? err.message : 'Gagal menyimpan.', 'error'); }
    finally { setSaving(false); }
  }

  return (
    <Modal open={open} onClose={onClose} title={category ? `Edit ${category.name}` : 'Kategori baru'}
      footer={<><Button variant="secondary" type="button" onClick={onClose}>Batal</Button><Button type="submit" form="cat-form" loading={saving}>Simpan</Button></>}>
      <form id="cat-form" onSubmit={submit} className="space-y-4">
        <Segmented value={type} onChange={setType} options={[{ value: 'expense', label: 'Pengeluaran' }, { value: 'income', label: 'Pemasukan' }]} />
        <Field label="Nama kategori" htmlFor="cat-name">
          <Input id="cat-name" value={name} onChange={e => setName(e.target.value)} maxLength={40} required autoFocus />
        </Field>
        <Field label="Ikon" htmlFor="cat-icon" hint="Pilih atau ketik emoji sendiri.">
          <div className="flex flex-wrap items-center gap-1.5">
            <Input id="cat-icon" value={icon} onChange={e => setIcon(e.target.value)} maxLength={8} className="w-16 text-center text-lg" />
            {ICONS.map(i => (
              <button key={i} type="button" onClick={() => setIcon(i)} aria-label={`Ikon ${i}`}
                className={cx('grid size-9 place-items-center rounded-lg border text-lg', icon === i ? 'border-accent bg-accent-soft' : 'border-transparent hover:bg-surface-2')}>{i}</button>
            ))}
          </div>
        </Field>
        <Field label="Warna badge" htmlFor="cat-color">
          <div className="flex flex-wrap items-center gap-2">
            {PALETTE.map(p => (
              <button key={p} type="button" onClick={() => setColor(p)} aria-label={`Warna ${p}`}
                className={cx('size-8 rounded-full ring-offset-2 ring-offset-surface', color.toLowerCase() === p && 'ring-2 ring-ink')} style={{ background: p }} />
            ))}
            <input id="cat-color" type="color" value={color} onChange={e => setColor(e.target.value)} className="size-8 cursor-pointer rounded-full border border-line bg-transparent" title="Warna kustom" />
            <span className="ml-2"><CategoryBadge name={name || 'Contoh'} icon={icon} color={color} /></span>
          </div>
        </Field>
        <Field label="Kata kunci otomatis (auto-tagging)" htmlFor="cat-kw"
          hint='Pisahkan dengan koma. Jika deskripsi/email mengandung salah satu kata ini, transaksi otomatis masuk kategori ini. Contoh: grab, gojek, pertamina'>
          <Textarea id="cat-kw" rows={3} value={keywords} onChange={e => setKeywords(e.target.value)} placeholder="grab, gojek, pertamina" />
        </Field>
      </form>
    </Modal>
  );
}
