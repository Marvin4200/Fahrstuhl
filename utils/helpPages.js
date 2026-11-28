/**
 * Help-Seiten fuer /help und die Help-Buttons (help_setup, help_trolls, …).
 * Liegt hier zentral, damit Befehl und Buttons nicht auseinanderlaufen.
 */

const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
const PRICING = require("./pricing");
const { makeL } = require("./i18n");

const PAGES = ["setup", "trolls", "shields", "other"];

function buildHelpEmbeds(lang, { config = {}, dashboardUrl, supportUrl } = {}) {
    const L = makeL(lang);
    const tier = PRICING.TIERS.pro; // Seit dem Wegfall von Premium gilt fuer alle die fruehere Pro-Stufe.
    const dur = (ms) => PRICING.formatDuration(ms, lang);
    const notSet = L("❌ Nicht gesetzt", "❌ Not set");
    const roleDisplay = config.roleId ? `<@&${config.roleId}>` : notSet;
    const trollRoleDisplay = config.trollRoleId ? `<@&${config.trollRoleId}>` : notSet;

    return {
        setup: new EmbedBuilder()
            .setColor(0x5865F2)
            .setTitle(L("⚙️ EINRICHTUNG (zuerst!)", "⚙️ SETUP (required first!)"))
            .setDescription(L("Admins müssen zuerst diese Befehle ausführen:", "Admins must run these commands first:"))
            .addFields(
                {
                    name: L("1️⃣ /settrollrole @rolle", "1️⃣ /settrollrole @role"),
                    value: L("🔐 Lege fest, wer Troll-Befehle nutzen darf\n*(nur Admins)*", "🔐 Choose who can use troll commands\n*(admin-only)*"),
                },
                {
                    name: L("2️⃣ /setrole @rolle", "2️⃣ /setrole @role"),
                    value: L("🚀 Mitglieder mit dieser Rolle werden im Voice automatisch verschoben\n*(Troll-Rolle nötig)*",
                        "🚀 Members with this role get auto-moved in voice\n*(troll role required)*"),
                },
                {
                    name: "📰 /news",
                    value: L("Neuigkeiten zu Bonk in einem Kanal deines Servers\n*(nur Admins, optional)*", "Bonk news in a channel of your server\n*(admin-only, optional)*"),
                },
                {
                    name: L("📋 Aktuelle Einrichtung", "📋 Current setup"),
                    value: L(`**Troll-Rolle:** ${trollRoleDisplay}\n**Auto-Move-Rolle:** ${roleDisplay}`,
                        `**Troll role:** ${trollRoleDisplay}\n**Auto-move role:** ${roleDisplay}`),
                }
            ),
        trolls: new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle(L("😈 TROLL-BEFEHLE", "😈 TROLL COMMANDS"))
            .setDescription(L("Der ganze Spaß! (Troll-Rolle nötig)", "All the fun stuff! (troll role required)"))
            .addFields(
                { name: "🚀 /elevator @user", value: L("Schickt bis zu 3 Leute zufällig durch die Voice-Channels", "Moves up to 3 users randomly through voice channels") },
                { name: "👻 /ghost @user", value: L(`Spukt ${dur(tier.trollDurationMs)} lang um jemanden herum`, `Haunts someone for ${dur(tier.trollDurationMs)}`) },
                { name: "🔇 /mute @user", value: L(`Zufällige Mute-Schübe für ${dur(tier.trollDurationMs)}`, `Random mute bursts for ${dur(tier.trollDurationMs)}`) },
                { name: "🪞 /mirror @user", value: L(`Spiegelt jemanden ${dur(tier.trollDurationMs)} lang`, `Mirrors someone for ${dur(tier.trollDurationMs)}`) },
                { name: "📞 /deafen @user", value: L(`Zufällige Taub-Schübe für ${dur(tier.trollDurationMs)}`, `Random deafen bursts for ${dur(tier.trollDurationMs)}`) },
                { name: "💥 /preset full @user", value: L("Alle Trolls auf einmal!", "Activate ALL trolls at once!") },
                { name: "🎲 /preset random @user", value: L("2–3 zufällige Trolls", "Activate 2–3 random trolls") },
                { name: "🛑 /presetstop @user", value: L("Stoppt sofort alle Trolls", "Stop ALL trolls immediately") },
                { name: "✍️ /settrollmessage", value: L("Eigene Nachricht beim Troll-Start", "Custom message shown when you start a troll") },
                { name: "🎨 /trollcolor", value: L("Eigene Farbe für deine Troll-Embeds", "Custom colour for your troll embeds") }
            ),
        shields: new EmbedBuilder()
            .setColor(0x00FFFF)
            .setTitle(L("🛡️ SHIELD-SYSTEM (kostenloser Schutz!)", "🛡️ SHIELD SYSTEM (free protection!)"))
            .setDescription(L("Schütz dich vor Trolls!", "Protect yourself from trolling!"))
            .addFields(
                {
                    name: "🎁 /claim",
                    value: L(
                        `Ein kostenloses Shield alle ${dur(tier.shieldClaimCooldownMs)}\n+${tier.monthlyBonusShields} Bonus-Shields pro Monat\n💎 Booster des Support-Servers: +10 Bonus-Shields pro Monat`,
                        `A free shield every ${dur(tier.shieldClaimCooldownMs)}\n+${tier.monthlyBonusShields} bonus shields per month\n💎 Support server boosters: +10 bonus shields per month`
                    ),
                },
                { name: "🛡️ /shield", value: L(`Schützt dich ${dur(tier.shieldDurationMs)} lang`, `Protects you for ${dur(tier.shieldDurationMs)}`) },
                { name: "📊 /checkshield", value: L("Zeigt deinen Shield-Status und Vorrat", "Check your shield status & inventory") },
                {
                    name: L("💡 So funktionieren Shields", "💡 How shields work"),
                    value: L("✅ Aktives Shield = du kannst nicht getrollt werden\n✅ Lädt sich kostenlos wieder auf",
                        "✅ Active shield = you can't be trolled\n✅ Recharges for free"),
                }
            ),
        other: new EmbedBuilder()
            .setColor(0x57F287)
            .setTitle(L("📊 WEITERE BEFEHLE", "📊 OTHER COMMANDS"))
            .addFields(
                { name: "📊 /status [user]", value: L("Bot-Status und aktive Trolls, optional für einen Nutzer", "Bot status and active trolls, optionally for one user") },
                { name: "✅ /setup", value: L("Prüft Einrichtung und fehlende Rechte", "Checks setup and missing permissions") },
                { name: "🔔 /notifysettings", value: L("DM, wenn du getrollt wirst (an/aus)", "DM when you're being trolled (on/off)") },
                { name: "🌐 /dashboard", value: L("Links zum Dashboard", "Dashboard links") },
                { name: "📨 /invite", value: L("Bonk auf deinen Server holen", "Add Bonk to your server") },
                { name: "🌐 Dashboard", value: L(`[Bonk-Dashboard öffnen](${dashboardUrl}/)`, `[Open the Bonk dashboard](${dashboardUrl}/)`) },
                { name: L("💬 Support-Server", "💬 Support server"), value: supportUrl }
            ),
    };
}

function buildHelpButtons(lang, dashboardUrl) {
    const L = makeL(lang);
    return new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("help_setup").setLabel(L("⚙️ Einrichtung", "⚙️ Setup")).setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("help_trolls").setLabel("😈 Trolls").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("help_shields").setLabel("🛡️ Shields").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId("help_other").setLabel(L("📊 Weiteres", "📊 Other")).setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setLabel("🌐 Dashboard").setStyle(ButtonStyle.Link).setURL(`${dashboardUrl}/`)
    );
}

module.exports = { PAGES, buildHelpEmbeds, buildHelpButtons };
