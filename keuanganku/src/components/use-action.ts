'use client';

import { useState } from 'react';
import { useApp } from './data';

/** Jalankan perubahan data: kunci tombol, kirim, muat ulang, beri kabar. true = berhasil. */
export function useAction() {
  const { reload, toast } = useApp();
  const [busy, setBusy] = useState(false);
  async function run(action: () => Promise<unknown>, done: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      await action();
      await reload();
      toast(done);
      return true;
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Gagal menyimpan.', 'error');
      return false;
    } finally { setBusy(false); }
  }
  return { busy, run };
}
