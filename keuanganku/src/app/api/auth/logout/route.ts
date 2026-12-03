import { NextResponse } from 'next/server';
import { handle } from '@/lib/repo';
import { clearSession } from '@/lib/session';

export function POST() {
  return handle(async () => {
    await clearSession();
    return NextResponse.json({ ok: true });
  });
}
