import type { Transaction } from './types';

/** Utilitas bersama browser & server. Semua tanggal dihitung dalam zona waktu Asia/Jakarta. */
export const TZ = 'Asia/Jakarta';

/** Spasi setelah "Rp" tidak bisa patah, supaya tidak terpisah dari angkanya di akhir baris. */
export const rupiah = (n: number) => 'Rp\u00a0' + Math.round(n).toLocaleString('id-ID');

export const rupiahShort = (n: number) => {
  const a = Math.abs(n);
  if (a >= 1e9) return `Rp ${(n / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 1 })} M`;
  if (a >= 1e6) return `Rp ${(n / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (a >= 1e3) return `Rp ${(n / 1e3).toLocaleString('id-ID', { maximumFractionDigits: 0 })} rb`;
  return rupiah(n);
};

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' });

/** ISO → "YYYY-MM-DD" (tanggal lokal Jakarta). */
export const localDay = (iso: string) => (iso ? dayFmt.format(new Date(iso)) : '');

export const todayLocal = () => dayFmt.format(new Date());

export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' });

export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** Awal & akhir bulan berjalan (YYYY-MM-DD). */
export function monthRange(ym = todayLocal().slice(0, 7)): { from: string; to: string } {
  const [y, m] = ym.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, '0')}` };
}

export interface TxFilter {
  from?: string; // YYYY-MM-DD inklusif
  to?: string;   // YYYY-MM-DD inklusif
  source?: string; // 'all' | 'manual' | id akun
  status?: Transaction['status'] | 'all';
}

export function filterTx(txs: Transaction[], f: TxFilter): Transaction[] {
  return txs.filter(t => {
    const d = localDay(t.date);
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (f.source && f.source !== 'all' && t.source !== f.source) return false;
    if (f.status && f.status !== 'all' && t.status !== f.status) return false;
    return true;
  });
}

/** Cegah CSV/Excel injection: sel teks yang diawali = + - @ diberi tanda kutip tunggal. */
export const safeCell = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
