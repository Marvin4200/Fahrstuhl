import Link from 'next/link';
import { getStats } from '@/lib/api.ts';
import { inviteUrl, withBase } from '@/lib/env.ts';
import { getDict } from '@/lib/i18n.ts';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { d, lang } = await getDict();
  const { error } = await searchParams;
  const stats = (await getStats()).data;
  const fmt = new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-US');
  const numbers = stats
    ? [
        [fmt.format(stats.guilds), d.landing.stats.servers],
        [fmt.format(stats.users), d.landing.stats.users],
        [fmt.format(stats.totalTrolls), d.landing.stats.trolls],
      ]
    : [];

  return (
    <div className="space-y-24">
      {error && (
        <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm">
          {error === 'setup' ? d.errors.setup : d.errors.login}
        </div>
      )}

      <section className="grid items-center gap-10 pt-6 md:grid-cols-[1.2fr_1fr]">
        <div>
          <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-surface/70 px-3 py-1 text-xs font-medium text-muted">
            <span className="h-1.5 w-1.5 rounded-full bg-success" /> {d.landing.eyebrow}
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">{d.landing.title}</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">{d.landing.sub}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={inviteUrl()} className="btn btn-primary px-5 py-3 text-base">{d.landing.primary}</a>
            <Link href="/servers" className="btn btn-ghost px-5 py-3 text-base">{d.landing.secondary}</Link>
          </div>
          {numbers.length > 0 && (
            <dl className="mt-10 flex flex-wrap gap-x-10 gap-y-4">
              {numbers.map(([n, label]) => (
                <div key={label}>
                  <dt className="sr-only">{label}</dt>
                  <dd className="text-2xl font-semibold">{n}</dd>
                  <dd className="text-sm text-muted">{label}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <div className="relative mx-auto w-full max-w-sm">
          <div className="absolute inset-6 rounded-full bg-brand/30 blur-3xl" aria-hidden />
          <img src={withBase('/bonk-avatar.svg')} alt="Bonk" className="relative w-full rounded-[2rem] border border-border shadow-2xl" />
        </div>
      </section>

      <section id="features" className="scroll-mt-24">
        <h2 className="text-3xl font-semibold tracking-tight">{d.landing.featuresTitle}</h2>
        <p className="mt-2 text-muted">{d.landing.featuresSub}</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {d.landing.features.map(([icon, title, text]) => (
            <div key={title} className="card p-5 transition-colors hover:border-brand/50">
              <div className="text-2xl" aria-hidden>{icon}</div>
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-3xl font-semibold tracking-tight">{d.landing.stepsTitle}</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {d.landing.steps.map(([title, text], i) => (
            <li key={title} className="card p-5">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-brand to-accent text-sm font-bold">{i + 1}</span>
              <h3 className="mt-3 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
        <div className="card mt-6 flex gap-4 p-5">
          <span className="text-2xl" aria-hidden>🛡️</span>
          <div>
            <h3 className="font-semibold">{d.landing.fairTitle}</h3>
            <p className="mt-1 text-sm text-muted">{d.landing.fair}</p>
          </div>
        </div>
      </section>

      <section className="card relative overflow-hidden px-6 py-12 text-center">
        <div className="absolute inset-0 bg-gradient-to-br from-brand/15 to-accent/10" aria-hidden />
        <div className="relative">
          <h2 className="text-3xl font-semibold tracking-tight">{d.landing.ctaTitle}</h2>
          <p className="mt-2 text-muted">{d.landing.ctaSub}</p>
          <a href={inviteUrl()} className="btn btn-primary mt-6 px-5 py-3 text-base">{d.landing.primary}</a>
        </div>
      </section>
    </div>
  );
}
