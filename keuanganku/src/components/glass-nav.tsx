'use client';

import { ChartPie, Home, LayoutGrid, List, Plus, HomeSolid, ListSolid, ChartPieSolid, LayoutGridSolid } from '@/components/icons';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition, type MouseEvent, type PointerEvent } from 'react';
import { cx } from './ui';

// Kolom ke-3 (indeks 2) milik tombol tambah, jadi gelembung tidak pernah berhenti di sana.
const TABS = [
  { slot: 0, href: '/', label: 'Beranda', icon: Home, solid: HomeSolid },
  { slot: 1, href: '/transaksi', label: 'Transaksi', icon: List, solid: ListSolid },
  { slot: 3, href: '/statistik', label: 'Statistik', icon: ChartPie, solid: ChartPieSolid },
  { slot: 4, href: null, label: 'Lainnya', icon: LayoutGrid, solid: LayoutGridSolid },
] as const;
const MORE_SLOT = 4;
const SLOTS = 5;
const DRAG_START = 6; // px; di bawah ini dianggap ketukan biasa

const nearestSlot = (pos: number) => TABS.reduce((best, t) => (Math.abs(t.slot - pos) < Math.abs(best - pos) ? t.slot : best), 0 as number);

interface Drag { /** Posisi kiri gelembung dalam satuan kolom (0–4). */ pos: number; /** Peregangan mengikuti kecepatan jari. */ stretch: number }

/** Navigasi bawah: ketuk menu, atau geser gelembung kaca lalu lepas di menu tujuan. */
export function GlassNav({ pathname, pending, canAdd, moreOpen, onAdd, onMore }:
  { pathname: string; pending: number; canAdd: boolean; moreOpen: boolean; onAdd: () => void; onMore: () => void }) {
  const router = useRouter();
  const row = useRef<HTMLDivElement>(null);
  const start = useRef<{ x: number; lastX: number; grab: number; moved: boolean } | null>(null);
  const swallowClick = useRef(false);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [goal, setGoal] = useState(0);
  const [navigating, startNavigation] = useTransition();

  const active = TABS.find(t => t.href && (t.href === '/' ? pathname === '/' : pathname.startsWith(t.href)))?.slot ?? MORE_SLOT;
  const settled = moreOpen ? MORE_SLOT : navigating ? goal : active;
  const lit = drag ? nearestSlot(drag.pos) : settled;

  function down(e: PointerEvent<HTMLDivElement>) {
    swallowClick.current = false;
    if (e.button !== 0 || !e.isPrimary || (e.target as Element).closest('[data-add]')) return;
    const box = row.current!.getBoundingClientRect();
    const at = ((e.clientX - box.left) / box.width) * SLOTS;
    // Dipegang di gelembungnya → jaga jarak jari; di tempat lain → gelembung datang ke jari.
    const onBubble = at >= settled && at <= settled + 1;
    start.current = { x: e.clientX, lastX: e.clientX, grab: onBubble ? at - settled : 0.5, moved: false };
  }

  function move(e: PointerEvent<HTMLDivElement>) {
    const s = start.current;
    if (!s) return;
    if (!s.moved) {
      if (Math.abs(e.clientX - s.x) < DRAG_START) return;
      s.moved = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    const box = row.current!.getBoundingClientRect();
    const pos = ((e.clientX - box.left) / box.width) * SLOTS - s.grab;
    const stretch = Math.min(Math.abs(e.clientX - s.lastX) / 80, 0.2);
    s.lastX = e.clientX;
    setDrag({ pos: Math.min(Math.max(pos, 0), SLOTS - 1), stretch });
  }

  function end(commit: boolean) {
    const s = start.current;
    start.current = null;
    if (!s?.moved) return;
    // Geseran bukan ketukan. Layar sentuh tidak mengirim klik setelahnya, jadi penanda ini harus kedaluwarsa sendiri.
    swallowClick.current = true;
    setTimeout(() => { swallowClick.current = false; }, 50);
    setDrag(null);
    if (!commit || !drag) return;
    const slot = nearestSlot(drag.pos);
    const tab = TABS.find(t => t.slot === slot)!;
    if (!tab.href) onMore();
    else if (slot !== active) go(slot, tab.href);
  }

  function go(slot: number, href: string) {
    setGoal(slot);
    startNavigation(() => router.push(href));
  }

  function clickCapture(e: MouseEvent) {
    if (!swallowClick.current) return;
    swallowClick.current = false;
    e.preventDefault();
    e.stopPropagation();
  }

  const tabClass = (slot: number) => cx(
    'relative flex h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-[22px] text-caption transition-colors',
    'focus-visible:outline-2 focus-visible:outline-accent [&_svg]:transition-transform [&_svg]:duration-200',
    lit === slot ? 'font-semibold text-accent' : 'text-ink/75', drag && lit === slot && '[&_svg]:-translate-y-0.5 [&_svg]:scale-115');

  return (
    <nav aria-label="Navigasi utama" className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-[448px] px-4 pb-3 lg:hidden">
      <div className="relative touch-none select-none p-1.5 [-webkit-touch-callout:none]"
        onPointerDown={down} onPointerMove={move} onPointerUp={() => end(true)} onPointerCancel={() => end(false)} onClickCapture={clickCapture}>
        <div className="glass absolute inset-0 rounded-[30px]" aria-hidden />
        <div ref={row} className="relative grid grid-cols-5">
          <div aria-hidden data-dragging={drag ? '' : undefined} className="glass-bubble absolute inset-y-0 left-0 w-1/5 rounded-[24px]"
            style={{ transform: `translateX(${(drag ? drag.pos : settled) * 100}%) scale(${drag ? 1.1 + drag.stretch : 1}, ${drag ? 1.1 - drag.stretch / 2 : 1})` }} />
          {TABS.map(({ slot, href, label, icon, solid }) => {
            const Icon = lit === slot ? solid : icon;
            const style = { gridColumn: slot + 1, gridRow: 1 };
            if (!href) return (
              <button key={slot} type="button" onClick={onMore} aria-haspopup="dialog" className={tabClass(slot)} style={style}><Icon size={21} aria-hidden />{label}</button>
            );
            return (
              <Link key={slot} href={href} draggable={false} aria-current={active === slot ? 'page' : undefined} className={tabClass(slot)} style={style}
                onNavigate={e => { e.preventDefault(); if (slot !== active) go(slot, href); else router.push(href); }}>
                <Icon size={21} aria-hidden />{label}
                {slot === 1 && pending > 0 && (
                  <span className="absolute right-2 top-1 rounded-full bg-critical px-1.5 text-caption font-semibold text-white tabular dark:text-black">
                    {pending}<span className="sr-only"> perlu konfirmasi</span>
                  </span>
                )}
              </Link>
            );
          })}
          <button type="button" data-add onClick={onAdd} disabled={!canAdd} aria-label="Tambah transaksi" style={{ gridColumn: 3, gridRow: 1 }}
            className="glass-add relative mx-auto grid size-14 place-items-center rounded-[22px] text-white transition active:scale-95 focus-visible:outline-2 focus-visible:outline-accent disabled:opacity-60 motion-reduce:active:scale-100">
            <Plus size={26} aria-hidden />
          </button>
        </div>
      </div>
    </nav>
  );
}
