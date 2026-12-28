import { filterTx, fmtDate, localDay, safeCell, type TxFilter } from './format';
import type { Category, Transaction } from './types';

/** Pembuat file CSV/Excel, dipakai server (mode Google) dan browser (tanpa login). */
const HEADERS = ['Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Deskripsi', 'Merchant', 'Sumber', 'Status'];
const STATUS = { approved: 'Disetujui', pending: 'Perlu konfirmasi', ignored: 'Diabaikan' } as const;

export type Cells = (string | number)[];

export function exportRows(txs: Transaction[], cats: Category[], accounts: { id: string; email: string }[], q: TxFilter): Cells[] {
  const catName = new Map(cats.map(c => [c.id, c.name]));
  const srcName = new Map<string, string>([['manual', 'Input manual'], ...accounts.map(a => [a.id, a.email] as [string, string])]);
  return filterTx(txs, q).sort((a, b) => a.date.localeCompare(b.date)).map(t => [
    localDay(t.date),
    t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
    catName.get(t.categoryId) || 'Tanpa kategori',
    t.type === 'income' ? t.amount : -t.amount,
    t.description, t.merchant,
    srcName.get(t.source) || t.sourceEmail || t.source,
    STATUS[t.status],
  ]);
}

export const exportName = (q: TxFilter, ext: string) => `keuanganku_${q.from || 'awal'}_sd_${q.to || 'akhir'}.${ext}`;

export function toCsv(rows: Cells[]): string {
  const esc = (v: string | number) => {
    if (typeof v === 'number') return String(v);
    const s = safeCell(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [HEADERS, ...rows].map(r => r.map(esc).join(',')).join('\r\n');
}

export async function toXlsx(rows: Cells[]): Promise<ArrayBuffer> {
  const { default: ExcelJS } = await import('exceljs');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Keuanganku';
  const ws = wb.addWorksheet('Transaksi', { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.columns = [
    { header: HEADERS[0], width: 12 }, { header: HEADERS[1], width: 13 }, { header: HEADERS[2], width: 22 },
    { header: HEADERS[3], width: 16, style: { numFmt: '"Rp" #,##0;[Red]-"Rp" #,##0' } },
    { header: HEADERS[4], width: 36 }, { header: HEADERS[5], width: 22 }, { header: HEADERS[6], width: 28 }, { header: HEADERS[7], width: 16 },
  ];
  ws.getRow(1).font = { bold: true };
  rows.forEach(r => ws.addRow(r.map(v => (typeof v === 'string' ? safeCell(v) : v))));
  const sum = ws.addRow(['', '', 'Total bersih', rows.reduce((s, r) => s + (r[3] as number), 0)]);
  sum.font = { bold: true };
  ws.addRow([]);
  ws.addRow([`Diekspor ${fmtDate(new Date().toISOString())} · ${rows.length} transaksi`]);
  return await wb.xlsx.writeBuffer() as ArrayBuffer;
}
