import { getVoiceSummary } from '@/lib/api.ts';
import { requireGuild } from '@/lib/access.ts';
import { fill, getDict } from '@/lib/i18n.ts';

export const dynamic = 'force-dynamic';

export default async function Stats({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, guild } = await requireGuild(id);
  const { d, lang } = await getDict();
  if (!guild) return null;

  const voice = (await getVoiceSummary(id, session.user.id, 30)).data?.users ?? [];
  const topVoice = [...voice].sort((a, b) => b.totalMs - a.totalMs).slice(0, 10);
  const maxVoice = topVoice[0]?.totalMs || 1;
  const commands = (guild.analytics?.topCommands ?? [])
    .map((c) => ({ name: c.command ?? c.name ?? '?', count: c.count ?? c.uses ?? 0 }))
    .slice(0, 10);
  const maxCmd = commands[0]?.count || 1;
  const fmt = new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US');
  const hm = (ms: number) => {
    const m = Math.round(ms / 60000);
    return fill(d.dash.hours, { h: Math.floor(m / 60), m: m % 60 });
  };

  const bar = (value: number, max: number) => (
    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-2">
      <div className="h-full rounded-full bg-gradient-to-r from-brand to-accent" style={{ width: `${Math.max(3, Math.round((value / max) * 100))}%` }} />
    </div>
  );

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{d.dash.statsTitle}</h1>
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold">{d.dash.topCommands}</h2>
          {commands.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{d.dash.noData}</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {commands.map((c) => (
                <li key={c.name}>
                  <div className="flex justify-between text-sm">
                    <code className="font-mono text-brand-light">/{c.name}</code>
                    <span className="text-muted">{fill(d.dash.uses, { n: fmt.format(c.count) })}</span>
                  </div>
                  {bar(c.count, maxCmd)}
                </li>
              ))}
            </ol>
          )}
        </section>
        <section className="card p-5">
          <h2 className="font-semibold">{d.dash.voiceTitle}</h2>
          {topVoice.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{d.dash.noData}</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {topVoice.map((u, i) => (
                <li key={u.userId}>
                  <div className="flex justify-between gap-3 text-sm">
                    <span className="truncate"><span className="mr-2 text-muted">{i + 1}.</span>{u.displayName}</span>
                    <span className="shrink-0 text-muted">{hm(u.totalMs)} · {fill(d.dash.sessions, { n: u.sessions })}</span>
                  </div>
                  {bar(u.totalMs, maxVoice)}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
