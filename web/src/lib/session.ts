import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { cookies } from 'next/headers';
import { BASE, env } from './env.ts';
import { fetchGuilds, type DiscordUser, type PartialGuild } from './discord.ts';

/**
 * Sitzung als verschluesseltes Cookie (AES-256-GCM): kein Redis, keine Datei, nichts auf dem Server.
 * Die Serverliste haelt ein kleiner Speicher im Prozess fuer eine Minute vor.
 */
export const SESSION_COOKIE = 'bonk_session';
const TTL_S = 7 * 86400;
const GUILDS_MAX_AGE_MS = 60_000;
const GUILDS_STALE_MS = 15 * 60_000;

export interface Session {
  user: Pick<DiscordUser, 'id' | 'username' | 'global_name' | 'avatar'>;
  accessToken: string;
  tokenExpires: number;
}

function key(): Buffer {
  if (!env.sessionSecret || env.sessionSecret.length < 32) throw new Error('SESSION_SECRET fehlt oder ist zu kurz (mind. 32 Zeichen)');
  return createHash('sha256').update(env.sessionSecret).digest();
}

export function sealSession(s: Session): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(s), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString('base64url');
}

function unseal(value: string): Session | null {
  try {
    const raw = Buffer.from(value, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key(), raw.subarray(0, 12));
    decipher.setAuthTag(raw.subarray(12, 28));
    const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString('utf8');
    return JSON.parse(json) as Session;
  } catch {
    return null;
  }
}

export const sessionCookie = (value: string) => ({
  name: SESSION_COOKIE,
  value,
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: env.secureCookies,
  path: BASE || '/',
  maxAge: TTL_S,
});

export async function getSession(): Promise<Session | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!value) return null;
  const s = unseal(value);
  if (!s || s.tokenExpires < Date.now()) return null;
  return s;
}

const g = globalThis as unknown as { bonkGuilds?: Map<string, { at: number; guilds: PartialGuild[] }> };
const guildCache = (g.bonkGuilds ??= new Map());

/** Die Discord-Server der Person; hoechstens eine Minute alt. */
export async function getUserGuilds(s: Session): Promise<PartialGuild[]> {
  const hit = guildCache.get(s.user.id);
  if (hit && Date.now() - hit.at < GUILDS_MAX_AGE_MS) return hit.guilds;
  try {
    const guilds = await fetchGuilds(s.accessToken);
    guildCache.set(s.user.id, { at: Date.now(), guilds });
    return guilds;
  } catch {
    // Discord gerade nicht erreichbar: eine alte Liste noch kurz nutzen, aber nicht ewig,
    // damit in Discord entzogene Rechte hier nicht weiter gelten.
    if (hit && Date.now() - hit.at < GUILDS_STALE_MS) return hit.guilds;
    return [];
  }
}
