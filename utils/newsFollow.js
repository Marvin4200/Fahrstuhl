/**
 * /news: legt auf Wunsch eines Admins einen Kanal an (oder nutzt einen vorhandenen) und abonniert
 * den News-Kanal #bonk-news auf dem Support-Server Txxle Lab. Nichts passiert ungefragt.
 *
 * Discord verlangt fuer das Abonnieren "Webhooks verwalten" im Zielkanal. Fehlt das Recht,
 * bekommt der Admin einen Einladungslink, der es nachreicht.
 */
const { ChannelType, EmbedBuilder, MessageFlags, PermissionsBitField, Routes } = require("discord.js");

const NEWS_SOURCE_CHANNEL = "1576022502155747330"; // #bonk-news auf Txxle Lab
const NEWS_CHANNEL_NAME = "bonk-news";
const SUPPORT_INVITE = process.env.SUPPORT_INVITE_URL || "https://discord.gg/FmsQuagxGF";
const BASE_PERMISSIONS = 1654096264208n;
const MANAGE_WEBHOOKS = 1n << 29n;

const F = PermissionsBitField.Flags;

function reinviteUrl(client) {
    const q = new URLSearchParams({
        client_id: client.application?.id || client.user.id,
        permissions: (BASE_PERMISSIONS | MANAGE_WEBHOOKS).toString(),
        scope: "bot applications.commands",
    });
    return `https://discord.com/oauth2/authorize?${q.toString()}`;
}

function embed(color, title, description) {
    return new EmbedBuilder().setColor(color).setTitle(title).setDescription(description);
}

async function alreadyFollowing(channel) {
    const hooks = await channel.fetchWebhooks().catch(() => null);
    if (!hooks) return false;
    return hooks.some((h) => h.sourceChannel?.id === NEWS_SOURCE_CHANNEL);
}

/** Handler fuer /news. `L` ist makeL(langOf(interaction)). */
async function runNews(interaction, L) {
    const reply = (payload) => interaction.editReply(payload);
    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

    if (!interaction.memberPermissions?.has(F.ManageGuild)) {
        return reply({ embeds: [embed(0xed4245, L("Berechtigung fehlt", "Permission required"),
            L("Nur Mitglieder mit **Server verwalten** dürfen die News einrichten.", "Only members with **Manage Server** can set up the news."))] });
    }

    const guild = interaction.guild;
    const me = guild.members.me || await guild.members.fetchMe();
    let channel = interaction.options.getChannel("channel");

    if (channel?.id === NEWS_SOURCE_CHANNEL) {
        return reply({ embeds: [embed(0xfee75c, L("Das ist der News-Kanal selbst", "That is the news channel itself"), L("Wähle einen anderen Kanal, in den die News geschickt werden sollen, oder lass das Feld leer.", "Pick a different channel for the news, or leave the field empty."))] });
    }
    if (!channel) {
        channel = guild.channels.cache.find((c) => c.name === NEWS_CHANNEL_NAME && c.type === ChannelType.GuildText) || null;
        if (!channel) {
            if (!me.permissions.has(F.ManageChannels)) {
                return reply({ embeds: [embed(0xfee75c, L("Kanal nötig", "Channel needed"),
                    L(`Ich darf hier keine Kanäle anlegen. Wähle einen Kanal mit \`/news channel:#kanal\` oder gib mir **Kanäle verwalten** und **Webhooks verwalten**:\n${reinviteUrl(interaction.client)}`,
                        `I can't create channels here. Pick one with \`/news channel:#channel\` or give me **Manage Channels** and **Manage Webhooks**:\n${reinviteUrl(interaction.client)}`))] });
            }
            channel = await guild.channels.create({
                name: NEWS_CHANNEL_NAME,
                type: ChannelType.GuildText,
                topic: L("Neuigkeiten zu Bonk", "News about Bonk"),
                permissionOverwrites: [{ id: guild.roles.everyone.id, deny: [F.SendMessages] }],
                reason: `/news von ${interaction.user.tag}`,
            });
        }
    }

    const perms = channel.permissionsFor(me);
    if (!perms?.has(F.ManageWebhooks)) {
        return reply({ embeds: [embed(0xfee75c, L("Recht fehlt: Webhooks verwalten", "Missing permission: Manage Webhooks"),
            L(`Discord braucht **Webhooks verwalten** in ${channel}, damit ich die News dorthin schicken kann. Mit diesem Link bekomme ich das Recht, ohne dass du mich neu einrichten musst:\n${reinviteUrl(interaction.client)}\nDanach \`/news\` noch einmal ausführen.`,
                `Discord needs **Manage Webhooks** in ${channel} so I can post the news there. This link grants it without setting me up again:\n${reinviteUrl(interaction.client)}\nThen run \`/news\` once more.`))] });
    }

    if (await alreadyFollowing(channel)) {
        return reply({ embeds: [embed(0x57f287, L("Schon eingerichtet", "Already set up"),
            L(`Die News kommen schon in ${channel}.`, `The news already arrive in ${channel}.`))] });
    }

    try {
        await interaction.client.rest.post(Routes.channelFollowers(NEWS_SOURCE_CHANNEL), { body: { webhook_channel_id: channel.id } });
    } catch (error) {
        console.warn(`/news: Abonnieren fehlgeschlagen auf ${guild.id} (Zielkanal ${channel.id}, Typ ${channel.type}): ${error.message}`);
        return reply({ embeds: [embed(0xed4245, L("Das hat nicht geklappt", "That didn't work"),
            L(`Discord hat das Abonnieren abgelehnt. Du kannst den Kanal auch von Hand folgen: im Support-Server **#bonk-news** → *Folgen*.\n${SUPPORT_INVITE}`,
                `Discord refused the follow. You can also follow it by hand: in the support server open **#bonk-news** → *Follow*.\n${SUPPORT_INVITE}`))] });
    }

    return reply({ embeds: [embed(0x57f287, L("News eingerichtet", "News set up"),
        L(`Neuigkeiten zu Bonk erscheinen jetzt in ${channel}. Fragen oder Ideen? ${SUPPORT_INVITE}`,
            `News about Bonk now arrive in ${channel}. Questions or ideas? ${SUPPORT_INVITE}`))] });
}

/** Einmaliger Tipp pro Server, nur fuer den, der den Befehl ausgefuehrt hat. */
async function maybeTip(interaction, L, { getGuildConfig, setGuildConfig }) {
    try {
        if (!interaction.guild || !interaction.memberPermissions?.has(F.ManageGuild)) return;
        if (Number(getGuildConfig(interaction.guild.id)?.newsTipSentAt || 0)) return;
        setGuildConfig(interaction.guild.id, { newsTipSentAt: Date.now() });
        await interaction.followUp({
            flags: [MessageFlags.Ephemeral],
            content: L(`💡 Tipp: Mit \`/news\` bekommst du Neuigkeiten zu Bonk in einen Kanal. Hilfe und Ideen: ${SUPPORT_INVITE}`,
                `💡 Tip: \`/news\` sends Bonk news into a channel. Help and ideas: ${SUPPORT_INVITE}`),
        });
    } catch (error) {
        console.warn(`News-Tipp fehlgeschlagen: ${error.message}`);
    }
}

module.exports = { runNews, maybeTip, NEWS_SOURCE_CHANNEL, reinviteUrl };
