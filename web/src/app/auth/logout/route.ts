import { NextResponse } from 'next/server';
import { BASE, env } from '@/lib/env.ts';
import { SESSION_COOKIE } from '@/lib/session.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const res = NextResponse.redirect(`${env.url}/`);
  res.cookies.set(SESSION_COOKIE, '', { path: BASE || '/', maxAge: 0 });
  return res;
}
