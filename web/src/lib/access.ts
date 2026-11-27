import { redirect } from 'next/navigation';
import { getGuild, type GuildDetails } from './api.ts';
import { getSession, type Session } from './session.ts';

/** Eingeloggt sein muss man fuer alles unter /servers. */
export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect('/auth/login');
  return session;
}

/**
 * Laedt einen Server fuer die eingeloggte Person. Ob sie ihn verwalten darf, entscheidet die Bot-API
 * (Owner, Discord-Admin, "Server verwalten" oder Dashboard-Admin-Rolle).
 */
export async function requireGuild(id: string): Promise<{ session: Session; guild: GuildDetails | null; status: number }> {
  const session = await requireSession();
  if (!/^\d{15,25}$/.test(id)) return { session, guild: null, status: 404 };
  const res = await getGuild(id, session.user.id);
  return { session, guild: res.ok ? res.data : null, status: res.status };
}
