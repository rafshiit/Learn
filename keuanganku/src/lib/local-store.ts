/** Kunci penyimpanan browser untuk mode tanpa login. Terpisah dari local-api supaya mode Google tidak ikut memuat zod. */
export const LOCAL_KEY = 'kk_local_v1';
export const MODE_KEY = 'kk_mode';
export type Mode = 'local' | 'cloud';

/** Jumlah data di perangkat yang belum dipindahkan ke Google Sheet. null = tidak ada. */
export function localLeftover(): { transactions: number } | null {
  try {
    const s = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
    return s?.dirty ? { transactions: s.transactions.length } : null;
  } catch { return null; }
}
