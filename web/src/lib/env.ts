/** Einstellungen aus der Umgebung. Alles Geheime bleibt auf dem Server. */
export const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** Fuer <a href>, Weiterleitungen und Cookies: Next setzt den Base-Path nur bei <Link> selbst davor. */
export const withBase = (path: string): string => `${BASE}${path}`;

export const env = {
  /** Oeffentliche Adresse inklusive Base-Path, z.B. https://txxle.de/bonk */
  url: (process.env.PUBLIC_URL ?? process.env.DASHBOARD_PUBLIC_URL ?? 'https://txxle.de/bonk').replace(/\/+$/, ''),
  apiBase: (process.env.BOT_API_BASE ?? 'http://fahrstuhl-docker:3002').replace(/\/+$/, ''),
  apiToken: process.env.BOT_API_TOKEN ?? '',
  clientId: process.env.DISCORD_CLIENT_ID ?? '1487187616674611321',
  clientSecret: process.env.DISCORD_CLIENT_SECRET ?? '',
  redirectUri: process.env.DISCORD_REDIRECT_URI ?? 'https://txxle.de/bonk/callback.php',
  sessionSecret: process.env.SESSION_SECRET ?? '',
  supportUrl: process.env.SUPPORT_INVITE_URL ?? 'https://discord.gg/FmsQuagxGF',
  secureCookies: (process.env.PUBLIC_URL ?? process.env.DASHBOARD_PUBLIC_URL ?? 'https://').startsWith('https://'),
};

export const BOT_PERMISSIONS = '1654096264208';

export const inviteUrl = (guildId?: string): string => {
  const q = new URLSearchParams({ client_id: env.clientId, permissions: BOT_PERMISSIONS, scope: 'bot applications.commands' });
  if (guildId) {
    q.set('guild_id', guildId);
    q.set('disable_guild_select', 'true');
  }
  return `https://discord.com/oauth2/authorize?${q.toString()}`;
};
