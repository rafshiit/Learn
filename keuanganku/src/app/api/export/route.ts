import ExcelJS from 'exceljs';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { filterTx, fmtDate, localDay, safeCell } from '@/lib/format';
import { getDb, handle, listAccounts, listCategories, listTransactions } from '@/lib/repo';

const Query = z.object({
  format: z.enum(['csv', 'xlsx']).default('csv'),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  source: z.string().default('all'),
  status: z.enum(['approved', 'pending', 'ignored', 'all']).default('approved'),
});

const HEADERS = ['Tanggal', 'Jenis', 'Kategori', 'Nominal', 'Deskripsi', 'Merchant', 'Sumber', 'Status'];
const STATUS = { approved: 'Disetujui', pending: 'Perlu konfirmasi', ignored: 'Diabaikan' } as const;

export function GET(req: NextRequest) {
  return handle(async () => {
    const q = Query.parse(Object.fromEntries(req.nextUrl.searchParams));
    const { db } = await getDb();
    const [txs, cats, accounts] = await Promise.all([listTransactions(db), listCategories(db), listAccounts(db)]);
    const catName = new Map(cats.map(c => [c.id, c.name]));
    const srcName = new Map<string, string>([['manual', 'Input manual'], ...accounts.map(a => [a.id, a.email] as [string, string])]);

    const rows = filterTx(txs, q)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map(t => ({
        day: localDay(t.date),
        values: [
          localDay(t.date),
          t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
          catName.get(t.categoryId) || 'Tanpa kategori',
          t.type === 'income' ? t.amount : -t.amount,
          t.description, t.merchant,
          srcName.get(t.source) || t.sourceEmail || t.source,
          STATUS[t.status],
        ] as (string | number)[],
      }));

    const label = `${q.from || 'awal'}_sd_${q.to || 'akhir'}`;

    if (q.format === 'csv') {
      const esc = (v: string | number) => {
        if (typeof v === 'number') return String(v);
        const s = safeCell(v);
        return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      };
      const csv = '﻿' + [HEADERS, ...rows.map(r => r.values)].map(r => r.map(esc).join(',')).join('\r\n');
      return new Response(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="keuanganku_${label}.csv"`,
        },
      });
    }

    const wb = new ExcelJS.Workbook();
    wb.creator = 'Keuanganku';
    const ws = wb.addWorksheet('Transaksi', { views: [{ state: 'frozen', ySplit: 1 }] });
    ws.columns = [
      { header: HEADERS[0], width: 12 }, { header: HEADERS[1], width: 13 }, { header: HEADERS[2], width: 22 },
      { header: HEADERS[3], width: 16, style: { numFmt: '"Rp" #,##0;[Red]-"Rp" #,##0' } },
      { header: HEADERS[4], width: 36 }, { header: HEADERS[5], width: 22 }, { header: HEADERS[6], width: 28 }, { header: HEADERS[7], width: 16 },
    ];
    ws.getRow(1).font = { bold: true };
    rows.forEach(r => ws.addRow(r.values.map(v => (typeof v === 'string' ? safeCell(v) : v))));
    const total = rows.reduce((s, r) => s + (r.values[3] as number), 0);
    const sum = ws.addRow(['', '', 'Total bersih', total]);
    sum.font = { bold: true };
    ws.addRow([]);
    ws.addRow([`Diekspor ${fmtDate(new Date().toISOString())} · ${rows.length} transaksi`]);

    const buf = await wb.xlsx.writeBuffer();
    return new Response(buf as ArrayBuffer, {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="keuanganku_${label}.xlsx"`,
      },
    });
  });
}
