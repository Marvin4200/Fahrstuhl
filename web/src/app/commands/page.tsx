import type { Metadata } from 'next';
import { getDict } from '@/lib/i18n.ts';

export const metadata: Metadata = { title: 'Commands' };

const GROUPS: { id: 'trolls' | 'shields' | 'setup' | 'info'; items: [string, string][] }[] = [
  { id: 'trolls', items: [['elevator', '@user'], ['ghost', '@user'], ['mute', '@user'], ['deafen', '@user'], ['mirror', '@user'], ['preset', 'full|random @user'], ['presetstop', '@user'], ['settrollmessage', '[text]'], ['trollcolor', '[#hex]']] },
  { id: 'shields', items: [['claim', ''], ['shield', ''], ['checkshield', '']] },
  { id: 'setup', items: [['settrollrole', '@role'], ['setrole', '@role'], ['setup', '']] },
  { id: 'info', items: [['help', ''], ['status', '[@user]'], ['notifysettings', '[on/off]'], ['dashboard', ''], ['invite', ''], ['serverinfo', '']] },
];

export default async function Commands() {
  const { d } = await getDict();
  return (
    <div>
      <h1 className="text-3xl font-semibold tracking-tight">{d.commands.title}</h1>
      <p className="mt-2 text-muted">{d.commands.sub}</p>
      <div className="mt-8 space-y-10">
        {GROUPS.map((g) => (
          <section key={g.id}>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">{d.commands.groups[g.id]}</h2>
            <ul className="grid gap-3 md:grid-cols-2">
              {g.items.map(([name, args]) => (
                <li key={name} className="card p-4">
                  <code className="font-mono text-sm text-brand-light">/{name}{args && <span className="text-muted"> {args}</span>}</code>
                  <p className="mt-1 text-sm text-muted">{d.commands.list[name as keyof typeof d.commands.list]}</p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
