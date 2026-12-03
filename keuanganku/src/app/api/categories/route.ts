import { NextResponse } from 'next/server';
import { randomId } from '@/lib/crypto';
import { addCategory, getDb, handle, readJson } from '@/lib/repo';
import { CategoryInput } from '@/lib/schemas';

export function POST(req: Request) {
  return handle(async () => {
    const input = CategoryInput.parse(await readJson(req));
    const { db } = await getDb();
    const cat = { id: randomId(), ...input };
    await addCategory(db, cat);
    return NextResponse.json(cat, { status: 201 });
  });
}
