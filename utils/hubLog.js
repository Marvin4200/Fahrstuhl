/**
 * Owner-only log for the support server (Txxle Lab): a line in a private channel whenever the bot is added to or
 * removed from a server, plus one pinned message that lists every server with its member count.
 * Works through a webhook of that channel; off while the variables are empty. No command, no setting.
 *
 *  HUB_LOG_WEBHOOK  webhook URL of the log channel (secret, only in .env)
 *  HUB_LOG_STICKY   id of the pinned message the webhook created (edited, never re-posted)
 *
 * Same behaviour as framework/hub-log.ts in Plexa. Created by omnix/scripts/hub-log-setup.ts.
 */
const WEBHOOK_PREFIX = "https://discord.com/api/webhooks/";
const LIST_LIMIT = 3900;
const FRESH_MS = 10 * 60 * 1000;

const webhookOf = (env = process.env) => {
    const url = String(env.HUB_LOG_WEBHOOK || "").trim();
    return url.startsWith(WEBHOOK_PREFIX) ? url.replace(/\/$/, "") : null;
};

const days = (ms) => {
    const d = Math.floor(ms / 86400000);
    if (d >= 1) return `${d} day${d === 1 ? "" : "s"}`;
    const h = Math.floor(ms / 3600000);
    return h >= 1 ? `${h} hour${h === 1 ? "" : "s"}` : "under an hour";
};

async function send(fetchFn, method, url, body) {
    try {
        const res = await fetchFn(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
        return res.ok;
    } catch {
        return false;
    }
}

/** Every server with its member count, biggest first. */
function serverListText(servers) {
    const sorted = [...servers].sort((a, b) => b.members - a.members || a.name.localeCompare(b.name));
    const lines = [];
    let used = 0;
    for (const [i, s] of sorted.entries()) {
        const line = `${i + 1}. ${String(s.name).replace(/[\r\n`*_~|>]/g, " ").slice(0, 60)} (${s.members})`;
        if (used + line.length + 1 > LIST_LIMIT) {
            lines.push(`… and ${sorted.length - i} more`);
            break;
        }
        lines.push(line);
        used += line.length + 1;
    }
    return lines.join("\n");
}

const collectServers = (client) => client.guilds.cache.map((g) => ({ name: g.name, members: g.memberCount || 0 }));

async function updateSticky(botName, servers, env = process.env, fetchFn = fetch, now = Date.now()) {
    const hook = webhookOf(env);
    const id = String(env.HUB_LOG_STICKY || "").trim();
    if (!hook || !/^\d{15,25}$/.test(id)) return false;
    const total = servers.length;
    const members = servers.reduce((sum, s) => sum + s.members, 0);
    return send(fetchFn, "PATCH", `${hook}/messages/${id}`, {
        allowed_mentions: { parse: [] },
        embeds: [{
            title: `${botName} is on ${total} server${total === 1 ? "" : "s"}`,
            description: serverListText(servers) || "No servers.",
            color: 0x5865f2,
            footer: { text: `${members} members in total. Updated` },
            timestamp: new Date(now).toISOString(),
        }],
    });
}

async function postHubLog(kind, botName, guild, servers, env = process.env, fetchFn = fetch, now = Date.now()) {
    const hook = webhookOf(env);
    if (!hook) return false;
    const fields = [
        { name: "Server", value: String(guild.name || "unknown").slice(0, 200), inline: true },
        { name: "ID", value: `\`${guild.id}\``, inline: true },
        { name: "Members", value: String(guild.memberCount || 0), inline: true },
        { name: "Servers now", value: String(servers.length), inline: true },
    ];
    if (kind === "leave" && guild.joinedTimestamp) fields.push({ name: "Was there for", value: days(now - guild.joinedTimestamp), inline: true });
    const ok = await send(fetchFn, "POST", hook, {
        allowed_mentions: { parse: [] },
        embeds: [{ title: kind === "join" ? `➕ ${botName} was added` : `➖ ${botName} was removed`, color: kind === "join" ? 0x57f287 : 0xed4245, fields, timestamp: new Date(now).toISOString() }],
    });
    await updateSticky(botName, servers, env, fetchFn, now);
    return ok;
}

/** Hooks for the bot: call from guildCreate / guildDelete and once at start. Never throws. */
function attach(client, botName) {
    const onJoin = (guild) => {
        if (guild.joinedTimestamp && Date.now() - guild.joinedTimestamp > FRESH_MS) return;
        postHubLog("join", botName, guild, collectServers(client)).catch(() => { });
    };
    const onLeave = (guild) => {
        if (guild.available === false) return;
        postHubLog("leave", botName, guild, collectServers(client)).catch(() => { });
    };
    const refresh = () => updateSticky(botName, collectServers(client)).catch(() => { });
    setTimeout(refresh, 90 * 1000).unref();
    setInterval(refresh, 60 * 60 * 1000).unref();
    return { onJoin, onLeave };
}

module.exports = { attach, postHubLog, updateSticky, serverListText, webhookOf };
