import { NextResponse, type NextRequest } from 'next/server';
import { buildAuthUrl } from '@/lib/google';
import { createState } from '@/lib/oauth-state';
import { handle } from '@/lib/repo';

export function GET(req: NextRequest) {
  return handle(async () => {
    const state = await createState('login');
    return NextResponse.redirect(buildAuthUrl(req.nextUrl.origin, 'login', state));
  });
}
