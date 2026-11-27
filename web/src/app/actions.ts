'use server';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { setGuildConfig } from '@/lib/api.ts';
import { BASE, env } from '@/lib/env.ts';
import { LANG_COOKIE } from '@/lib/i18n.ts';
import { getSession } from '@/lib/session.ts';

/** Sprache wechseln; bleibt auf derselben Seite. */
export async function setLanguage(form: FormData): Promise<void> {
  const lang = String(form.get('lang') ?? '');
  if (lang !== 'de' && lang !== 'en') return;
  (await cookies()).set(LANG_COOKIE, lang, { path: BASE || '/', maxAge: 365 * 86400, sameSite: 'lax', secure: env.secureCookies });
  // Zurueck zur Seite, von der das Formular kam, aber nur innerhalb dieser Seite.
  const referer = (await headers()).get('referer') ?? '';
  let target = '/';
  try {
    const u = new URL(referer);
    const own = new URL(env.url);
    if (u.host === own.host && u.pathname.startsWith(own.pathname)) target = u.pathname.slice(own.pathname.length) + u.search || '/';
  } catch {
    /* kein gueltiger Referer: Startseite */
  }
  redirect(target || '/');
}

const ROLE_KEYS = new Set(['trollRoleId', 'roleId', 'adminRoleId']);

/** Eine Rolle fuer einen Server speichern. Die Bot-API prueft den Zugriff noch einmal selbst. */
export async function saveRole(form: FormData): Promise<void> {
  const session = await getSession();
  if (!session) redirect('/auth/login');
  const guildId = String(form.get('guildId') ?? '');
  const key = String(form.get('key') ?? '');
  const roleId = String(form.get('roleId') ?? '');
  if (!/^\d{15,25}$/.test(guildId) || !ROLE_KEYS.has(key) || (roleId !== '' && !/^\d{15,25}$/.test(roleId))) {
    redirect(`/servers/${guildId}/settings?error=1`);
  }
  const res = await setGuildConfig(guildId, session.user.id, key, roleId);
  redirect(`/servers/${guildId}/settings?${res.ok ? 'saved' : 'error'}=1`);
}
