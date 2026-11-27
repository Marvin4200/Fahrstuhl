import { NextResponse, type NextRequest } from 'next/server';
import { exchangeCode, fetchUser } from '@/lib/discord.ts';
import { BASE, env } from '@/lib/env.ts';
import { sealSession, sessionCookie } from '@/lib/session.ts';

export const dynamic = 'force-dynamic';

/**
 * Discord schickt hierher zurueck. Der Pfad heisst noch wie beim alten PHP-Dashboard,
 * damit die im Developer Portal eingetragene Redirect-URL weiter passt.
 */
export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get('code');
  const state = req.nextUrl.searchParams.get('state');
  const expected = req.cookies.get('bonk_oauth_state')?.value;
  // prompt=none ging nicht (noch nie zugestimmt): einmal mit Zustimmungsdialog.
  if (!code && req.nextUrl.searchParams.get('error') && state && state === expected) {
    const url = new URL('https://discord.com/oauth2/authorize');
    url.search = new URLSearchParams({ client_id: env.clientId, redirect_uri: env.redirectUri, response_type: 'code', scope: 'identify guilds', state }).toString();
    return NextResponse.redirect(url.toString());
  }
  if (!code || !state || state !== expected) return NextResponse.redirect(`${env.url}/?error=login`);
  try {
    const token = await exchangeCode(code);
    const user = await fetchUser(token.access_token);
    const sealed = sealSession({
      user: { id: user.id, username: user.username, global_name: user.global_name, avatar: user.avatar },
      accessToken: token.access_token,
      tokenExpires: Date.now() + token.expires_in * 1000,
    });
    const res = NextResponse.redirect(`${env.url}/servers`);
    res.cookies.set(sessionCookie(sealed));
    res.cookies.set('bonk_oauth_state', '', { path: BASE || '/', maxAge: 0 });
    return res;
  } catch (err) {
    console.error('Login failed', err);
    return NextResponse.redirect(`${env.url}/?error=login`);
  }
}
