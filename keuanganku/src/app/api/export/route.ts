import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { exportName, exportRows, toCsv, toXlsx } from '@/lib/export-file';
import { getDb, handle, listAccounts, listCategories, listTransactions } from '@/lib/repo';

const Query = z.object({
  format: z.enum(['csv', 'xlsx']).default('csv'),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  source: z.string().default('all'),
  status: z.enum(['approved', 'pending', 'ignored', 'all']).default('approved'),
});

const TYPE = { csv: 'text/csv; charset=utf-8', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };

export function GET(req: NextRequest) {
  return handle(async () => {
    const q = Query.parse(Object.fromEntries(req.nextUrl.searchParams));
    const { db } = await getDb();
    const [txs, cats, accounts] = await Promise.all([listTransactions(db), listCategories(db), listAccounts(db)]);
    const rows = exportRows(txs, cats, accounts, q);
    return new Response(q.format === 'csv' ? toCsv(rows) : await toXlsx(rows), {
      headers: { 'Content-Type': TYPE[q.format], 'Content-Disposition': `attachment; filename="${exportName(q, q.format)}"` },
    });
  });
}
