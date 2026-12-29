import { TZ, todayLocal } from './format';

/** Periode keuangan: dari tanggal gajian sampai sehari sebelum gajian berikutnya. payday = 1 → bulan kalender. */
export interface Range { from: string; to: string }

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Jumlah hari dari `from` sampai `to`, keduanya ikut dihitung. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5) + 1;

/** Nomor urut bulan (tahun × 12 + bulan) dari YYYY-MM-DD. */
export const monthIndex = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1;

/** Awal periode untuk bulan ke-`idx` (tahun × 12 + bulan). Gajian tgl 31 jatuh di hari terakhir pada bulan pendek. */
export function startOf(idx: number, payday: number): string {
  const y = Math.floor(idx / 12), m = idx % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(payday, last))).toISOString().slice(0, 10);
}

/** Periode yang memuat `day`, digeser `offset` periode. */
export function periodAt(payday: number, day = todayLocal(), offset = 0): Range {
  let idx = monthIndex(day);
  if (day < startOf(idx, payday)) idx--;
  idx += offset;
  return { from: startOf(idx, payday), to: addDays(startOf(idx + 1, payday), -1) };
}

export const fmt = (day: string, o: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00+07:00`).toLocaleDateString('id-ID', { timeZone: TZ, ...o });

export function rangeLabel({ from, to }: Range): string {
  const wholeMonth = from.endsWith('-01') && periodAt(1, from).to === to;
  if (wholeMonth) return fmt(from, { month: 'long', year: 'numeric' });
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  return `${fmt(from, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) })} – ${fmt(to, { day: 'numeric', month: 'short', year: 'numeric' })}`;
}

export const dayName = (day: string) => fmt(day, { weekday: 'long', day: 'numeric', month: 'short' });
export const shortStart = (r: Range, payday: number) => fmt(r.from, payday === 1 ? { month: 'short' } : { day: 'numeric', month: 'short' });
