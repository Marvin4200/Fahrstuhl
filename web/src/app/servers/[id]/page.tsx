import Link from 'next/link';
import { requireGuild } from '@/lib/access.ts';
import { fill, getDict } from '@/lib/i18n.ts';

export const dynamic = 'force-dynamic';

export default async function Overview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { guild } = await requireGuild(id);
  const { d, lang } = await getDict();
  if (!guild) return null;

  const perms = guild.permissions;
  const admin = Boolean(perms.administrator);
  const c = d.dash.checks;
  const checks = [
    {
      ok: Boolean(guild.config.trollRoleId),
      title: c.trollRole[0],
      text: guild.config.trollRoleId ? fill(c.trollRole[1], { name: guild.config.trollRoleName ?? '' }) : c.trollRole[2],
      href: `/servers/${id}/settings`,
    },
    ...(['moveMembers', 'muteMembers', 'deafenMembers', 'manageNicknames'] as const).map((k) => ({
      ok: admin || Boolean(perms[k]),
      title: c[k][0],
      text: c[k][1],
      href: null as string | null,
    })),
  ];
  const done = checks.filter((x) => x.ok).length;
  const fmt = new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US');
  const tiles = [
    [fmt.format(guild.memberCount), d.dash.members],
    [fmt.format(guild.channels.voice ?? 0), d.dash.voiceChannels],
    [fmt.format(guild.analytics?.totals?.commands ?? 0), d.dash.commandsUsed],
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{d.dash.overviewTitle}</h1>

      <div className="grid gap-3 sm:grid-cols-3">
        {tiles.map(([n, label]) => (
          <div key={label} className="card p-4">
            <div className="text-2xl font-semibold">{n}</div>
            <div className="text-sm text-muted">{label}</div>
          </div>
        ))}
      </div>

      <section className="card p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-semibold">{d.dash.setup}</h2>
          <span className="text-sm text-muted">{fill(d.dash.setupDone, { done, total: checks.length })}</span>
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div className="h-full rounded-full bg-gradient-to-r from-brand to-accent" style={{ width: `${Math.round((done / checks.length) * 100)}%` }} />
        </div>
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {checks.map((x) => (
            <li key={x.title} className="flex items-start gap-3 rounded-lg border border-border bg-bg/40 p-3">
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-md text-xs font-bold ${x.ok ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'}`}>{x.ok ? '✓' : '!'}</span>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium">{x.title}</div>
                <div className="text-xs text-muted">{x.text}</div>
              </div>
              {!x.ok && x.href && <Link href={x.href} className="shrink-0 text-xs font-semibold text-brand-light hover:underline">{d.dash.fix}</Link>}
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-5">
        <h2 className="font-semibold">{d.dash.activeTrolls}</h2>
        <p className="mt-1 text-sm text-muted">{guild.activeTrolls.total > 0 ? fill(d.dash.activeSome, { n: guild.activeTrolls.total }) : d.dash.activeNone}</p>
      </section>
    </div>
  );
}
