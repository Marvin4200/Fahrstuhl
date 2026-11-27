import { env } from './env.ts';

/**
 * Zugriff auf die Bot-API (nur serverseitig; der Token verlaesst den Server nie).
 * Die API prueft selbst noch einmal, ob die Person den Server verwalten darf.
 */
async function call<T>(path: string, init: RequestInit = {}, userId?: string): Promise<{ ok: boolean; status: number; data: T | null }> {
  const headers: Record<string, string> = { Authorization: `Bearer ${env.apiToken}`, 'X-Dashboard-Mode': 'user' };
  if (userId) headers['X-Dashboard-User-Id'] = userId;
  if (init.body) headers['Content-Type'] = 'application/json';
  try {
    const res = await fetch(`${env.apiBase}${path}`, { ...init, headers: { ...headers, ...(init.headers as Record<string, string>) }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    const json = (await res.json().catch(() => null)) as { data?: T; stats?: T } | null;
    return { ok: res.ok, status: res.status, data: (json?.data ?? json?.stats ?? null) as T | null };
  } catch {
    return { ok: false, status: 0, data: null };
  }
}

export interface BotStats { commands: number; users: number; totalTrolls: number; topCommand: string; guilds: number }
export interface BotGuild { id: string; name: string; memberCount: number; icon: string | null }
export interface Role { id: string; name: string; color: string; position: number; managed: boolean }
export interface GuildDetails {
  id: string;
  name: string;
  iconUrl: string | null;
  memberCount: number;
  channels: { voice: number; text: number; total: number };
  roles: Role[];
  config: { trollRoleId?: string | null; trollRoleName?: string | null; adminRoleId?: string | null; autoMoveRoleId?: string | null };
  permissions: Record<string, boolean | number>;
  activeTrolls: { total: number; details: Record<string, unknown[]> };
  analytics: { topCommands: { name?: string; command?: string; count?: number; uses?: number }[]; totals: { commands: number; users: number; errors: number } };
}
export interface VoiceUser { userId: string; displayName: string; totalMs: number; sessions: number; activeSessions: number }
export interface UserStats { shieldsOwned: number; activeShieldExpiry: number; shieldActive: boolean }

export const getStats = () => call<BotStats>('/stats');
export const getBotGuilds = () => call<{ guilds: BotGuild[] }>('/guilds');
export const getGuild = (id: string, userId: string) => call<GuildDetails>(`/guilds/${encodeURIComponent(id)}`, {}, userId);
export const getVoiceSummary = (id: string, userId: string, days = 30) =>
  call<{ users: VoiceUser[] }>(`/voice/usage/summary?guildId=${encodeURIComponent(id)}&days=${days}`, {}, userId);
export const getUserStats = (userId: string) => call<UserStats>(`/user/${encodeURIComponent(userId)}`, {}, userId);
export const setGuildConfig = (id: string, userId: string, key: string, roleId: string) =>
  call<{ success?: boolean; message?: string }>(`/guilds/${encodeURIComponent(id)}/config`, { method: 'POST', body: JSON.stringify({ key, roleId }) }, userId);
