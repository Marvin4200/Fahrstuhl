import type { Metadata } from 'next';
import Link from 'next/link';
import { getBotGuilds, getUserStats } from '@/lib/api.ts';
import { requireSession } from '@/lib/access.ts';
import { canManage, guildIconUrl } from '@/lib/discord.ts';
import { inviteUrl } from '@/lib/env.ts';
import { fill, getDict } from '@/lib/i18n.ts';
import { getUserGuilds } from '@/lib/session.ts';

export const metadata: Metadata = { title: 'Servers' };
export const dynamic = 'force-dynamic';

export default async function Servers() {
  const session = await requireSession();
  const { d, lang } = await getDict();
  const [userGuilds, bot, me] = await Promise.all([getUserGuilds(session), getBotGuilds(), getUserStats(session.user.id)]);
  const botIds = new Set((bot.data?.guilds ?? []).map((g) => g.id));
  const members = new Map((bot.data?.guilds ?? []).map((g) => [g.id, g.memberCount]));
  const manageable = userGuilds.filter(canManage).sort((a, b) => Number(botIds.has(b.id)) - Number(botIds.has(a.id)) || a.name.localeCompare(b.name));
  const fmt = new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US');
  const shield = me.data;
  const shieldUntil = shield?.shieldActive ? new Intl.DateTimeFormat(lang, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(shield.activeShieldExpiry)) : null;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{d.dash.servers}</h1>
          <p className="mt-1 text-muted">{d.dash.serversSub}</p>
        </div>
        {shield && (
          <div className="card flex items-center gap-3 px-4 py-3 text-sm">
            <span className="text-xl" aria-hidden>🛡️</span>
            <div>
              <div className="font-medium">{d.dash.shields}: {fmt.format(shield.shieldsOwned)}</div>
              <div className="text-muted">{shieldUntil ? fill(d.dash.shieldActive, { time: shieldUntil }) : d.dash.shieldInactive}</div>
            </div>
          </div>
        )}
      </div>

      {manageable.length === 0 ? (
        <div className="card mt-8 p-8 text-center text-muted">
          <p>{d.dash.noServers}</p>
          <a href={inviteUrl()} className="btn btn-primary mt-5">{d.nav.invite}</a>
        </div>
      ) : (
        <ul className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {manageable.map((g) => {
            const has = botIds.has(g.id);
            const icon = guildIconUrl(g);
            const inner = (
              <>
                {icon ? <img src={icon} alt="" className="h-12 w-12 rounded-xl" /> : <span className="grid h-12 w-12 place-items-center rounded-xl bg-surface-2 text-lg font-semibold text-muted">{g.name.slice(0, 1)}</span>}
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{g.name}</div>
                  <div className="text-sm text-muted">{has ? `${fmt.format(members.get(g.id) ?? 0)} ${d.dash.members}` : '—'}</div>
                </div>
                <span className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold ${has ? 'bg-brand/15 text-brand-light' : 'border border-border text-muted'}`}>{has ? d.dash.manage : d.dash.addBot}</span>
              </>
            );
            return (
              <li key={g.id}>
                {has ? (
                  <Link href={`/servers/${g.id}`} className="card flex items-center gap-3 p-4 transition-colors hover:border-brand/50">{inner}</Link>
                ) : (
                  <a href={inviteUrl(g.id)} className="card flex items-center gap-3 p-4 opacity-80 transition-colors hover:border-brand/50 hover:opacity-100">{inner}</a>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
