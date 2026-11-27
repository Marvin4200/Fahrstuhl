import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { authorizeUrl } from '@/lib/discord.ts';
import { BASE, env } from '@/lib/env.ts';

export const dynamic = 'force-dynamic';

/** Schickt zum Discord-Login. Ein zufaelliger state schuetzt vor untergeschobenen Logins. */
export async function GET() {
  if (!env.clientSecret || !env.sessionSecret) return NextResponse.redirect(`${env.url}/?error=setup`);
  const state = randomBytes(16).toString('hex');
  const res = NextResponse.redirect(authorizeUrl(state));
  res.cookies.set('bonk_oauth_state', state, { httpOnly: true, sameSite: 'lax', secure: env.secureCookies, path: BASE || '/', maxAge: 600 });
  return res;
}
