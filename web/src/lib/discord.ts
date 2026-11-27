import { env } from './env.ts';

export interface DiscordUser {
  id: string;
  username: string;
  global_name: string | null;
  avatar: string | null;
}

export interface PartialGuild {
  id: string;
  name: string;
  icon: string | null;
  owner: boolean;
  permissions: string;
}

const API = 'https://discord.com/api/v10';

export function authorizeUrl(state: string): string {
  const q = new URLSearchParams({
    client_id: env.clientId,
    redirect_uri: env.redirectUri,
    response_type: 'code',
    scope: 'identify guilds',
    state,
    prompt: 'none',
  });
  return `https://discord.com/oauth2/authorize?${q.toString()}`;
}

export async function exchangeCode(code: string): Promise<{ access_token: string; expires_in: number }> {
  const res = await fetch(`${API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.clientId,
      client_secret: env.clientSecret,
      grant_type: 'authorization_code',
      code,
      redirect_uri: env.redirectUri,
    }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Token exchange failed: ${res.status}`);
  return res.json();
}

async function discordGet<T>(path: string, token: string): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: { Authorization: `Bearer ${token}` }, cache: 'no-store' });
  if (!res.ok) throw new Error(`Discord ${path}: ${res.status}`);
  return res.json() as Promise<T>;
}

export const fetchUser = (token: string) => discordGet<DiscordUser>('/users/@me', token);
export const fetchGuilds = (token: string) => discordGet<PartialGuild[]>('/users/@me/guilds', token);

/** Darf die Person den Server verwalten? Owner, Administrator oder "Server verwalten". */
export function canManage(g: PartialGuild): boolean {
  const p = BigInt(g.permissions || '0');
  return g.owner || (p & 0x8n) === 0x8n || (p & 0x20n) === 0x20n;
}

export function avatarUrl(u: Pick<DiscordUser, 'id' | 'avatar'>): string {
  if (u.avatar) return `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png?size=64`;
  const idx = Number((BigInt(u.id) >> 22n) % 6n);
  return `https://cdn.discordapp.com/embed/avatars/${idx}.png`;
}

export function guildIconUrl(g: { id: string; icon: string | null }): string | null {
  if (!g.icon) return null;
  if (g.icon.startsWith('http')) return g.icon;
  return `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.png?size=128`;
}
