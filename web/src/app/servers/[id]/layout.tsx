import Link from 'next/link';
import type { ReactNode } from 'react';
import { NavLink } from '@/components/NavLink.tsx';
import { requireGuild } from '@/lib/access.ts';
import { getDict } from '@/lib/i18n.ts';

/** Jede Seite eines Servers: Navigation links, Seite rechts (wie bei Plexa). */
export default async function ServerLayout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { guild, status } = await requireGuild(id);
  const { d } = await getDict();

  if (!guild) {
    return (
      <div className="card mx-auto max-w-lg p-8 text-center">
        <p className="text-muted">{status === 403 ? d.dash.noAccess : d.dash.notFound}</p>
        <Link href="/servers" className="btn btn-ghost mt-5">← {d.dash.back}</Link>
      </div>
    );
  }

  const base = `/servers/${id}`;
  const items: [string, string, string, boolean][] = [
    [base, '🏠', d.dash.nav.overview, true],
    [`${base}/settings`, '⚙️', d.dash.nav.settings, false],
    [`${base}/stats`, '📊', d.dash.nav.stats, false],
  ];

  return (
    <div className="lg:grid lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-8">
      <aside className="mb-6 lg:mb-0">
        <div className="mb-4 flex items-center gap-3 px-1">
          {guild.iconUrl ? <img src={guild.iconUrl} alt="" className="h-10 w-10 rounded-xl" /> : <span className="grid h-10 w-10 place-items-center rounded-xl bg-surface-2 font-semibold text-muted">{guild.name.slice(0, 1)}</span>}
          <div className="min-w-0">
            <div className="truncate font-semibold">{guild.name}</div>
            <Link href="/servers" className="text-xs text-muted hover:text-text">← {d.dash.back}</Link>
          </div>
        </div>
        <nav aria-label={d.nav.menu} className="flex gap-1 overflow-x-auto lg:flex-col lg:sticky lg:top-20">
          {items.map(([href, icon, label, exact]) => (
            <NavLink key={href} href={href} exact={exact}>
              <span aria-hidden className="w-5 text-center">{icon}</span>
              <span className="whitespace-nowrap">{label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
