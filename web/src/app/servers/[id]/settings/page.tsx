import { saveRole } from '@/app/actions.ts';
import { requireGuild } from '@/lib/access.ts';
import { getDict } from '@/lib/i18n.ts';

export const dynamic = 'force-dynamic';

export default async function Settings({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { id } = await params;
  const { saved, error } = await searchParams;
  const { guild } = await requireGuild(id);
  const { d } = await getDict();
  if (!guild) return null;

  // Rollen ohne @everyone und ohne Bot-Rollen, hoechste zuerst.
  const roles = guild.roles.filter((r) => r.id !== guild.id && !r.managed).sort((a, b) => b.position - a.position);
  const current: Record<'trollRoleId' | 'roleId' | 'adminRoleId', string> = {
    trollRoleId: guild.config.trollRoleId ?? '',
    roleId: guild.config.autoMoveRoleId ?? '',
    adminRoleId: guild.config.adminRoleId ?? '',
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold tracking-tight">{d.dash.settingsTitle}</h1>
      {saved && <div className="rounded-lg border border-success/40 bg-success/10 px-4 py-2 text-sm">✅ {d.dash.saved}</div>}
      {error && <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-2 text-sm">⚠️ {d.dash.saveFailed}</div>}
      <div className="grid gap-4 xl:grid-cols-3">
        {(Object.keys(current) as (keyof typeof current)[]).map((key) => (
          <form key={key} action={saveRole} className="card flex flex-col gap-3 p-5">
            <input type="hidden" name="guildId" value={id} />
            <input type="hidden" name="key" value={key} />
            <div>
              <h2 className="font-semibold">{d.dash.roles[key][0]}</h2>
              <p className="mt-1 text-sm text-muted">{d.dash.roles[key][1]}</p>
            </div>
            <select name="roleId" defaultValue={current[key]} className="input mt-auto" aria-label={d.dash.roles[key][0]}>
              <option value="">{d.dash.none}</option>
              {roles.map((r) => (
                <option key={r.id} value={r.id}>{r.name}</option>
              ))}
            </select>
            <button className="btn btn-primary self-start">{d.dash.save}</button>
          </form>
        ))}
      </div>
    </div>
  );
}
