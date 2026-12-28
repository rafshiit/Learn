import { NextResponse } from 'next/server';
import { decrypt } from '@/lib/crypto';
import { revokeToken } from '@/lib/google';
import { deleteAccount, getDb, handle, HttpError, listAccounts } from '@/lib/repo';

/** Putuskan koneksi akun Gmail: cabut token di Google lalu hapus dari database. */
export function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const { id } = await params;
    const { db, session } = await getDb();
    const acc = (await listAccounts(db)).find(a => a.id === id);
    if (!acc) throw new HttpError(404, 'Akun tidak ditemukan.');
    // Revoke mencabut SEMUA izin aplikasi untuk akun itu. Kalau ini juga akun login, sesi (dan akses Sheet) ikut mati,
    // jadi cukup hapus token Gmail yang tersimpan.
    if (acc.email !== session.email) {
      try { await revokeToken(await decrypt(acc.refreshToken)); } catch { /* tetap hapus walau revoke gagal */ }
    }
    await deleteAccount(db, id);
    return NextResponse.json({ ok: true });
  });
}
