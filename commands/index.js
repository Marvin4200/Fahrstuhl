const { ChannelType, SlashCommandBuilder, ContextMenuCommandBuilder, ApplicationCommandType, EmbedBuilder, MessageFlags, PermissionsBitField, AttachmentBuilder } = require("discord.js");
const { MIGRATED_TO_ESELMODERATOR, migrationRedirectMessage } = require("../utils/eselModeratorMigration");
const { COLORS, EMOJIS, FOOTERS, createLoadingEmbed, deferWithLoading } = require("../utils/designSystem");
const { sendServerLog } = require("../utils/serverLogger");
const ticketManager = require("../utils/ticketManager");
const { parseBoolean } = require("../utils/valueParsers");
const { version: BOT_VERSION } = require("../package.json");
const PRICING = require("../utils/pricing");
const { langOf, makeL } = require("../utils/i18n");
const { runNews, maybeTip } = require("../utils/newsFollow");
const { buildHelpEmbeds, buildHelpButtons } = require("../utils/helpPages");
const { localizeCommands } = require("../utils/commandLocalizations");

function dashboardBaseUrl() {
    const raw = String(process.env.DASHBOARD_PUBLIC_URL || process.env.DASHBOARD_URL || "https://txxle.de/bonk").trim();
    const rawBasePath = String(process.env.DASHBOARD_BASE_URL || "/bonk").trim();
    const normalizedBasePath = (() => {
        const trimmed = rawBasePath.replace(/^\/+|\/+$/g, "");
        return trimmed ? `/${trimmed}` : "/bonk";
    })();

    try {
        const parsed = new URL(raw);
        let pathname = parsed.pathname.replace(/\/+$/g, "");
        if (!pathname || pathname === "/") {
            pathname = normalizedBasePath;
        }
        return `${parsed.origin}${pathname}`;
    } catch (_error) {
        return raw.replace(/\/+$/g, "");
    }
}

// Seiten des Dashboards (web/): /servers, /servers/<id>, /servers/<id>/settings, /servers/<id>/stats.
// Die alten PHP-Namen ("portal", "serverconfig") werden auf die neuen Routen abgebildet.
const DASHBOARD_ROUTES = { portal: "", overview: "", serverconfig: "/settings", settings: "/settings", stats: "/stats" };
function DASHBOARD_PATH(page, guildId) {
    const id = /^\d{15,25}$/.test(String(guildId || "")) ? String(guildId) : "";
    if (!id) return "/servers";
    const suffix = DASHBOARD_ROUTES[String(page || "portal")] ?? "";
    return `/servers/${id}${suffix}`;
}
function dashboardPageUrl(page, params = {}) {
    return `${dashboardBaseUrl()}${DASHBOARD_PATH(page, params && params.guildId)}`;
}

const commands = [
    new SlashCommandBuilder()
        .setName("elevator")
        .setDescription("🚀 Schick User zufällig durch die Voice-Channels")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user to troll")
                .setRequired(true)
        )
        .addUserOption(option =>
            option.setName("user2")
                .setDescription("Second user (optional)")
                .setRequired(false)
        )
        .addUserOption(option =>
            option.setName("user3")
                .setDescription("Third user (optional)")
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("ghost")
        .setDescription("👻 Haunt a user for 1m, 5m or 10m depending on tier")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user to haunt")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("mute")
        .setDescription("🔇 Randomly mute a user for a timed duration based on tier")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user to mute")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("mirror")
        .setDescription("🪞 Mirror a user for 1m, 5m or 10m depending on tier")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user to mirror")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("deafen")
        .setDescription("📞 Randomly deafen a user for a timed duration based on tier")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user to deafen")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("setrole")
        .setDescription("⚙️ Set automatic role - members with this role get auto-moved in voice channels")
        .addRoleOption(option =>
            option.setName("role")
                .setDescription("The role")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("settrollrole")
        .setDescription("🔐 Set troll role - only users with this role can use troll commands (admin-only)")
        .addRoleOption(option =>
            option.setName("role")
                .setDescription("The role")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("news")
        .setDescription("📰 Get Bonk news in a channel of your server")
        .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
        .addChannelOption(option =>
            option.setName("channel")
                .setDescription("Channel for the news (default: a new #bonk-news)")
                .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("help")
        .setDescription("📖 Shows all commands, features, and how to set up the bot"),
    new SlashCommandBuilder()
        .setName("preset")
        .setDescription("💥 Activate multiple trolls at once - Full Attack or Random mode")
        .addStringOption(option =>
            option.setName("type")
                .setDescription("Preset type")
                .setRequired(true)
                .addChoices(
                    { name: "Full Attack", value: "full" },
                    { name: "Random", value: "random" }
                )
        )
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("presetstop")
        .setDescription("🛑 Stop ALL active trolls for a user immediately")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user")
                .setRequired(true)
        ),
    new SlashCommandBuilder()
        .setName("globalstop")
        .setDescription("🛑 Emergency stop - disable all troll functions on all servers (dev-only)"),
    new SlashCommandBuilder()
        .setName("claim")
        .setDescription("🛡️ Hol dir regelmäßig ein kostenloses Shield"),
    new SlashCommandBuilder()
        .setName("shield")
        .setDescription("🛡️ Aktiviere ein Shield und werde für eine Weile immun gegen alle Trolls")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user to troll (optional)")
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("checkshield")
        .setDescription("🛡️ Check your shield status and inventory")
    ,
    new SlashCommandBuilder()
        .setName("status")
        .setDescription("📊 See all active trolls on this server or for a specific user")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user (optional)")
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("addshield")
        .setDescription("Give shields to a user (owner-only)")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user")
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option.setName("amount")
                .setDescription("Number of shields")
                .setMinValue(1)
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("removeshield")
        .setDescription("Remove shields from a user (owner-only)")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user")
                .setRequired(true)
        )
        .addIntegerOption(option =>
            option.setName("amount")
                .setDescription("Number of shields")
                .setMinValue(1)
                .setRequired(false)
        ),
     new SlashCommandBuilder()
        .setName("reloadcache")
        .setDescription("Reload cache from database (owner-only)"),
    new SlashCommandBuilder()
        .setName("synccommands")
        .setDescription("Re-register slash commands on all servers (owner-only)"),
    new SlashCommandBuilder()
        .setName("dbstatus")
        .setDescription("Shows current DB/cache status (owner-only)"),
    new SlashCommandBuilder()
        .setName("testsetupdm")
        .setDescription("Send a test setup reminder DM to yourself (owner-only)"),
    new SlashCommandBuilder()
        .setName("trollcolor")
        .setDescription("🎨 Set a custom colour for your troll embeds")
        .addStringOption(option =>
            option.setName("hex")
                .setDescription("Hex colour, e.g. #ff0055 — leave empty to reset")
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("notifysettings")
        .setDescription("📬 Toggle troll notifications - Get DM when you're being trolled")
        .addBooleanOption(option =>
            option.setName("enabled")
                .setDescription("Enable or disable DM notifications")
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("invite")
        .setDescription("📨 Get the invite link to add Bonk to your server"),
    new SlashCommandBuilder()
        .setName("dashboard")
        .setDescription("🌐 Get the Bonk dashboard link and server setup shortcuts"),
    new SlashCommandBuilder()
        .setName("setup")
        .setDescription("✅ Check server setup, modules and missing permissions"),
    new SlashCommandBuilder()
        .setName("serverinfo")
        .setDescription("🏰 Show server stats, modules and bot permissions"),
    new SlashCommandBuilder()
        .setName("rank")
        .setDescription("📈 Show your server level or another user's rank")
        .addUserOption(option =>
            option.setName("user")
                .setDescription("The user")
                .setRequired(false)
        ),
    new SlashCommandBuilder()
        .setName("leaderboard")
        .setDescription("🏆 Show this server's leveling leaderboard")
        .addIntegerOption(option =>
            option.setName("page")
                .setDescription("Leaderboard page number")
                .setRequired(false)
                .setMinValue(1)
                .setMaxValue(200)
        ),
    new SlashCommandBuilder()
        .setName("ticket")
        .setDescription("🎫 Open, manage and close private support tickets")
        .addSubcommand(subcommand =>
            subcommand
                .setName("open")
                .setDescription("Open a private support ticket")
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("What do you need help with?")
                        .setRequired(false)
                        .setMaxLength(120)
                )
                .addStringOption(option =>
                    option.setName("priority")
                        .setDescription("How urgent is this ticket?")
                        .setRequired(false)
                        .addChoices(
                            { name: "Normal", value: "normal" },
                            { name: "High", value: "high" },
                            { name: "Low", value: "low" }
                        )
                )
                .addStringOption(option =>
                    option.setName("type")
                        .setDescription("What kind of ticket is this?")
                        .setRequired(false)
                        .addChoices(
                            { name: "Support", value: "Support" },
                            { name: "Report", value: "Report" },
                            { name: "Appeal", value: "Appeal" },
                            { name: "Partnership", value: "Partnership" },
                            { name: "Other", value: "Other" }
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("close")
                .setDescription("Close this ticket channel")
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("Why is this ticket being closed?")
                        .setRequired(false)
                        .setMaxLength(160)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("note")
                .setDescription("Add an internal staff note to this ticket")
                .addStringOption(option =>
                    option.setName("text")
                        .setDescription("Internal note for the ticket archive")
                        .setRequired(true)
                        .setMaxLength(1000)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("adduser")
                .setDescription("Give another member access to this ticket")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("Member to add")
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("removeuser")
                .setDescription("Remove a directly added member from this ticket")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("Member to remove")
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("claim")
                .setDescription("Claim this ticket as the handling staff member")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("unclaim")
                .setDescription("Release this ticket back to the team")
        ),
    new SlashCommandBuilder()
        .setName("mod")
        .setDescription("🛡️ Moderate your server and track cases")
        .addSubcommand(subcommand =>
            subcommand
                .setName("warn")
                .setDescription("Warn a member and save the case")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The member to warn")
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("Why are they being warned?")
                        .setRequired(false)
                        .setMaxLength(250)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("timeout")
                .setDescription("Timeout a member and save the case")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The member to timeout")
                        .setRequired(true)
                )
                .addIntegerOption(option =>
                    option.setName("minutes")
                        .setDescription("Timeout duration in minutes")
                        .setRequired(true)
                        .setMinValue(1)
                        .setMaxValue(10080)
                )
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("Why are they being timed out?")
                        .setRequired(false)
                        .setMaxLength(250)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("untimeout")
                .setDescription("Remove an active timeout")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The member to untimeout")
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("Why is the timeout removed?")
                        .setRequired(false)
                        .setMaxLength(250)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("ban")
                .setDescription("Ban a member from the server")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The member to ban")
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("Why are they being banned?")
                        .setRequired(false)
                        .setMaxLength(250)
                )
                .addIntegerOption(option =>
                    option.setName("delete_messages")
                        .setDescription("Delete message history from last X hours (default: 0)")
                        .setRequired(false)
                        .setMinValue(0)
                        .setMaxValue(168)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("kick")
                .setDescription("Kick a member from the server")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The member to kick")
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("Why are they being kicked?")
                        .setRequired(false)
                        .setMaxLength(250)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("history")
                .setDescription("Show recent moderation cases for a member")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The member")
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("cases")
                .setDescription("Browse all mod cases for this server with optional filters")
                .addStringOption(option =>
                    option.setName("type")
                        .setDescription("Filter by case type")
                        .setRequired(false)
                        .addChoices(
                            { name: "Warn", value: "warn" },
                            { name: "Timeout", value: "timeout" },
                            { name: "Kick", value: "kick" },
                            { name: "Ban", value: "ban" },
                            { name: "Unban", value: "unban" },
                            { name: "AutoMod", value: "automod" },
                        )
                )
                .addIntegerOption(option =>
                    option.setName("page")
                        .setDescription("Page number (default: 1)")
                        .setRequired(false)
                        .setMinValue(1)
                        .setMaxValue(100)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("unban")
                .setDescription("Unban a previously banned user by ID")
                .addStringOption(option =>
                    option.setName("userid")
                        .setDescription("The Discord user ID to unban")
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option.setName("reason")
                        .setDescription("Why are they being unbanned?")
                        .setRequired(false)
                        .setMaxLength(250)
                )
        ),
    new SlashCommandBuilder()
        .setName("settrollmessage")
        .setDescription("✍️ Set a custom message shown when you start a troll")
        .addStringOption(option =>
            option.setName("message")
                .setDescription("Your custom troll message (max 100 chars). Leave empty to reset.")
                .setRequired(false)
                .setMaxLength(100)
        ),
    new SlashCommandBuilder()
        .setName("voice")
        .setDescription("🔊 Manage your temporary voice channel")
        .addSubcommand(subcommand =>
            subcommand
                .setName("rename")
                .setDescription("Rename your temp voice channel")
                .addStringOption(option =>
                    option.setName("name")
                        .setDescription("New channel name (max 90 chars)")
                        .setRequired(true)
                        .setMaxLength(90)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("lock")
                .setDescription("Lock your temp voice channel (nobody can join)")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("unlock")
                .setDescription("Unlock your temp voice channel (everyone can join again)")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("limit")
                .setDescription("Set a user limit for your temp voice channel")
                .addIntegerOption(option =>
                    option.setName("slots")
                        .setDescription("Max users (0 = no limit)")
                        .setRequired(true)
                        .setMinValue(0)
                        .setMaxValue(99)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("kick")
                .setDescription("Kick a user from your temp voice channel")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The user to kick from the channel")
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("claim")
                .setDescription("Claim ownership of a temp voice channel (if owner left)")
        ),
    new SlashCommandBuilder()
        .setName("serverbackup")
        .setDescription("💾 Backup and view your server structure (roles, channels, emojis, settings)")
        .setDefaultMemberPermissions(PermissionsBitField.Flags.Administrator)
        .addSubcommand(subcommand =>
            subcommand
                .setName("create")
                .setDescription("Create a full server backup (roles, channels, emojis, settings)")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("list")
                .setDescription("List existing server backups")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("info")
                .setDescription("Show details of a specific backup")
                .addStringOption(option =>
                    option.setName("filename")
                        .setDescription("Backup ID (from /serverbackup list)")
                        .setRequired(true)
                )
        ),
    new SlashCommandBuilder()
        .setName("leveling")
        .setDescription("📈 Manage leveling data for this server")
        .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
        .addSubcommand(subcommand =>
            subcommand
                .setName("resetuser")
                .setDescription("Reset XP and level for a specific member")
                .addUserOption(option =>
                    option.setName("user")
                        .setDescription("The member to reset")
                        .setRequired(true)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("resetserver")
                .setDescription("Reset ALL leveling data for this server (cannot be undone)")
        ),
    new SlashCommandBuilder()
        .setName("freegames")
        .setDescription("🎮 Free game notifications from Epic Games Store")
        .setDefaultMemberPermissions(PermissionsBitField.Flags.ManageGuild)
        .addSubcommand(subcommand =>
            subcommand
                .setName("setup")
                .setDescription("Enable free game notifications and set the announcement channel")
                .addChannelOption(option =>
                    option.setName("channel")
                        .setDescription("Channel to post free game announcements in")
                        .setRequired(true)
                )
                .addStringOption(option =>
                    option.setName("filter")
                        .setDescription("Which games to show (default: all)")
                        .setRequired(false)
                        .addChoices(
                            { name: "Alle Spiele (Epic, GOG, Steam, GamerPower, itch.io)", value: "all" },
                            { name: "Nur seriöse Stores (Epic, GOG, Steam)", value: "serious" },
                        )
                )
                .addRoleOption(option =>
                    option.setName("mention-role")
                        .setDescription("Role to mention with each announcement (optional)")
                        .setRequired(false)
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("filter")
                .setDescription("Change which games get posted (serious stores only or all)")
                .addStringOption(option =>
                    option.setName("mode")
                        .setDescription("Filter mode")
                        .setRequired(true)
                        .addChoices(
                            { name: "Alle Spiele (Epic, GOG, Steam, GamerPower, itch.io)", value: "all" },
                            { name: "Nur seriöse Stores (Epic, GOG, Steam)", value: "serious" },
                        )
                )
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("disable")
                .setDescription("Disable free game notifications for this server")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("status")
                .setDescription("Show current free game notification settings")
        )
        .addSubcommand(subcommand =>
            subcommand
                .setName("test")
                .setDescription("Post the currently free games right now (owner-only)")
        ),
].map(cmd => cmd.toJSON());

async function handleInteraction(interaction, dependencies) {
    const {
        client,
        logToMaster,
        getGuildConfig,
        setGuildConfig,
        safeReply,
        incrementStat,
        startAutoMove,
        stopAutoMove,
        startGhostVisit,
        startSilentPost,
        startMirror,
        startDeafTroll,
        getTrollKey,
        isUserImmune,
        cleanupUserOperations,
        stopAllMirrors,
        activeMoves,
        activeMoveEnds,
        initialChannels,
        activeGhosts,
        activeSilentPost,
        activeMirror,
        activeDeafTroll,
        globalStop,
        setGlobalStop,
        getUserStats,
        setUserStats,
        reloadCache,
        getCacheStatus,
        getBackupStatus,
        getDbStatus,
        syncSlashCommands,
        DEV_GUILD_ID,
        OWNER_ID,
        rateLimiter,
        auditLogger,
        notificationManager
    } = dependencies;

    // Antworten in der Discord-Sprache dessen, der den Befehl ausfuehrt (DE oder EN).
    const lang = langOf(interaction);
    const L = makeL(lang);
    const dur = (ms) => PRICING.formatDuration(ms, lang);

    try {
        // Kontextmenues sind keine ChatInput-Commands und wuerden vom Filter
        // darunter verworfen - deshalb hier vorher abfangen.
        if (await handleQuoteContextMenu(interaction, safeReply)) return;

        if (!interaction.isChatInputCommand()) return;
        if (!interaction.inGuild()) {
            return safeReply(interaction, { content: L("Dieser Befehl funktioniert nur auf Servern.", "This command only works in servers.") });
        }

        // Track command execution for analytics
        const commandStatsManager = require('../utils/commandStatsManager');
        commandStatsManager.trackCommand(interaction.commandName);
        
        // Track to database for dashboard analytics (async, no await)
        const { getInstance } = require('../utils/analyticsDatabase');
        const analyticsTimeout = setTimeout(() => {}, 5000);
        getInstance().then(db => {
            clearTimeout(analyticsTimeout);
            db.trackExecution(interaction.commandName, interaction.user.id, interaction.guild.id);
        }).catch(err => {
            clearTimeout(analyticsTimeout);
            console.error('Analytics tracking error:', err);
        });

        // ===== CHECK BLACKLIST =====
        const blacklistManager = require('../utils/blacklistManager');
        blacklistManager.refresh(); // Reload from file (catches Dashboard changes)
        const blacklistEntry = blacklistManager.isBlacklisted(interaction.user.id, interaction.guildId);
        if (blacklistEntry) {
            const reason = blacklistEntry.reason || L('Du bist gesperrt', 'You are blacklisted');
            return safeReply(interaction, {
                content: L(`🚫 **Du bist gesperrt** – ${reason}`, `🚫 **You are blacklisted** – ${reason}`),
                flags: [MessageFlags.Ephemeral]
            });
        }

        // Check if command is enabled via Flags
        const flagsManager = require('../utils/flagsManager');
        if (!flagsManager.isEnabled(interaction.commandName, interaction.guildId)) {
            const disableReason = flagsManager.getDisableReason(interaction.commandName, interaction.guildId);
            return safeReply(interaction, {
                content: `⚠️ ${disableReason}`,
                flags: [MessageFlags.Ephemeral]
            });
        }

        // Check premium access for command
        const premiumManager = require('../utils/premiumManager');
        const isPremiumUser = await premiumManager.isPremium(interaction.user.id).catch(() => false);
        const isProUser = isPremiumUser ? await premiumManager.isPro(interaction.user.id).catch(() => false) : false;
        // Premium gibt es nicht mehr: isPremium/isPro sind immer true, alle Befehle frei.

        const cooldownCommands = new Set([
            "elevator",
            "ghost",
            "mute",
            "mirror",
            "deafen",
            "preset",
        ]);

        if (cooldownCommands.has(interaction.commandName)) {
            const cooldown = rateLimiter.check(interaction.user.id, interaction.commandName, isPremiumUser, isProUser);
            if (!cooldown.ok) {
                const cooldownEmbed = rateLimiter.getCooldownEmbed(cooldown.retryAfter, interaction.commandName, isPremiumUser, isProUser, lang);
                return safeReply(interaction, {
                    embeds: [cooldownEmbed],
                    flags: [MessageFlags.Ephemeral]
                });
            }
        }

        // Log command usage to audit trail
        auditLogger.logCommand(interaction);

        const buildTrollRoleNotSetEmbed = () => new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle(L("❌ Troll-Rolle fehlt", "❌ Troll role missing"))
            .setDescription(L("Es ist noch keine Troll-Rolle gesetzt.\nEin Admin muss sie mit `/settrollrole` festlegen.",
                "No troll role is set yet.\nAn admin has to set one with `/settrollrole`."));

        const buildMissingRoleEmbed = (roleId) => new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle(L("❌ Rolle fehlt", "❌ Missing role"))
            .setDescription(L(`Du brauchst die Rolle <@&${roleId}>, um Troll-Befehle zu nutzen!`, `You need the role <@&${roleId}> to use troll commands!`));

        const buildNotFoundEmbed = () => new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle(L("❌ Fehler", "❌ Error"))
            .setDescription(L("Person nicht gefunden!", "User not found!"));

        const buildNoVoiceEmbed = () => new EmbedBuilder()
            .setColor(0xED4245)
            .setTitle(L("❌ Fehler", "❌ Error"))
            .setDescription(L("Die Person ist in keinem Voice-Channel!", "User is not in a voice channel!"));

        const buildImmuneEmbed = (member, immunity) => new EmbedBuilder()
            .setColor(0x00FFFF)
            .setTitle(L("🛡️ Shield aktiv!", "🛡️ Shield active!"))
            .setDescription(L(`${member.user.username} ist durch ein Shield geschützt!\nLäuft ab: <t:${Math.floor(immunity.expiry / 1000)}:R>`,
                `${member.user.username} is protected by a shield!\nExpires: <t:${Math.floor(immunity.expiry / 1000)}:R>`))
            .setFooter({ text: L("Hol dir dein eigenes Shield mit /claim!", "Get your own shield with /claim!") });

        const buildAlreadyActiveEmbed = (title, description) => new EmbedBuilder()
            .setColor(0xFEE75C)
            .setTitle(title)
            .setDescription(description);

        const clearStoredTimeout = (entry) => {
            if (!entry) return;
            if (typeof entry.hasRef === "function") {
                clearTimeout(entry);
                return;
            }
            if (typeof entry === "object") {
                if (entry.loopTimeout) clearTimeout(entry.loopTimeout);
                if (entry.stopTimeout) clearTimeout(entry.stopTimeout);
                return;
            }
            clearTimeout(entry);
        };

        // Durations come from utils/pricing.js so the bot and the sales page can
        // never disagree about what a tier actually buys you.
        const getTimedTrollDurationMs = () =>
            PRICING.tierFor(isPremiumUser, isProUser).trollDurationMs;

        // Paid tiers can stamp their own colour on their troll embeds. Purely
        // cosmetic, but it's the one perk that's visible to everyone else in the
        // channel — which is exactly what makes it worth paying for.
        const trollEmbedColor = (fallback) => {
            if (!PRICING.tierFor(isPremiumUser, isProUser).customEmbedColor) return fallback;
            const custom = require("../utils/userPrefs").getTrollColor(interaction.user.id);
            return (custom === null || custom === undefined) ? fallback : custom;
        };

        const getTimedTrollDurationLabel = () => dur(PRICING.tierFor(isPremiumUser, isProUser).trollDurationMs);
        const trollFooter = L("Viel Spaß beim Chaos! 😈", "Enjoy the chaos! 😈");
        const configFooter = L("Nur für Admins", "Admin-only action");
        const unknownError = L("Unbekannter Fehler", "Unknown error");

        const checkTrollRole = () => {
            const config = getGuildConfig(interaction.guild.id);
            const trollRoleId = config.trollRoleId;

            if (!trollRoleId) {
                return { ok: false, embed: buildTrollRoleNotSetEmbed() };
            }

            if (!interaction.member.roles.cache.has(trollRoleId)) {
                return { ok: false, embed: buildMissingRoleEmbed(trollRoleId) };
            }

            return { ok: true, config };
        };

        const runTrollPrecheck = ({ freshMember, requireVoice = false }) => {
            const roleCheck = checkTrollRole();
            if (!roleCheck.ok) {
                return { ok: false, embed: roleCheck.embed };
            }

            if (!freshMember) {
                return { ok: false, embed: buildNotFoundEmbed() };
            }

            if (requireVoice && !freshMember.voice.channel) {
                return { ok: false, embed: buildNoVoiceEmbed() };
            }

            const config = roleCheck.config;
            const userStats = getUserStats(freshMember.id);
            const immunity = isUserImmune(freshMember, config, userStats);

            if (immunity.immune) {
                return { ok: false, embed: buildImmuneEmbed(freshMember, immunity) };
            }

            return { ok: true };
        };

        void logToMaster({
            title: "⌨️ Command Used",
            description: `> \`/${interaction.commandName}\``,
            color: 0x5865F2,
            author: { name: interaction.user.username, iconURL: interaction.user.displayAvatarURL({ dynamic: true }) },
            fields: [
                { name: "User", value: `<@${interaction.user.id}> (\`${interaction.user.id}\`)`, inline: true },
                { name: "Server", value: `${interaction.guild.name} (\`${interaction.guildId}\`)`, inline: true },
                { name: "Channel", value: `<#${interaction.channelId}>`, inline: true }
            ]
        }, "COMMANDS").catch((err) => {
            console.error("Command logging failed:", err);
        });

        // Trigger webhook for command execution
        const webhooksManager = require('../utils/webhooksManager');
        webhooksManager.triggerCommandExecution({
            commandName: interaction.commandName,
            userId: interaction.user.id,
            guildId: interaction.guildId,
            timestamp: new Date().toISOString()
        }).catch(err => {
            console.error("Webhook trigger failed:", err);
        });

        if (globalStop && !["help", "dashboard", "ticket", "globalstop", "claim", "shield", "checkshield", "status", "addshield", "removeshield", "reloadcache", "synccommands", "dbstatus", "testsetupdm"].includes(interaction.commandName)) {
            const globalStopEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0xED4245)
                .setTitle("🛑 Global Stop")
                .setDescription(L("Der Bot ist gerade im **Global-Stop-Modus**. Alle Troll-Funktionen sind aus!",
                    "The bot is currently in **Global Stop Mode**. All troll functions are disabled!"));
            return safeReply(interaction, { embeds: [globalStopEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        const needsFreshMember = [
            "elevator",
            "ghost",
            "mute",
            "mirror",
            "deafen",
            "preset",
            "presetstop",
            "status"
        ].includes(interaction.commandName);

        const memberOption = needsFreshMember ? interaction.options.getMember("user") : null;
        let freshMember = null;

        if (memberOption) {
            try {
                freshMember = await interaction.guild.members.fetch(memberOption.id);
            } catch (err) {
                console.error("Fetch Member Error:", err);
            }
        }

        if (interaction.commandName === "rueckblick") {
            const days = interaction.options.getInteger("tage") || 7;
            const channel = interaction.options.getChannel("kanal");

            await interaction.deferReply().catch(() => {});

            // Kanal merken, damit der woechentliche Post weiss, wohin.
            if (channel) {
                if (!channel.isTextBased?.()) {
                    return interaction.editReply({ content: "Das muss ein Textkanal sein." }).catch(() => {});
                }
                setGuildConfig(interaction.guild.id, { recapChannelId: channel.id });
            }

            try {
                const { buildRecapEmbed } = require("../utils/weeklyRecap");
                const { embed } = await buildRecapEmbed(days);
                const note = channel
                    ? `\nAb jetzt kommt der Rückblick jeden Montag automatisch in <#${channel.id}>.`
                    : "";
                await interaction.editReply({ content: note || undefined, embeds: [embed] });
            } catch (err) {
                await interaction.editReply({
                    content: `Der Rückblick liess sich nicht bauen: ${err.message}`
                }).catch(() => {});
            }
            return;
        }

        if (interaction.commandName === "help") {
            const embeds = buildHelpEmbeds(lang, {
                config: getGuildConfig(interaction.guild.id),
                dashboardUrl: dashboardBaseUrl(),
                supportUrl: PRICING.SUPPORT_INVITE,
            });
            return safeReply(interaction, {
                embeds: [embeds.setup],
                components: [buildHelpButtons(lang, dashboardBaseUrl())],
                flags: [require("discord.js").MessageFlags.Ephemeral]
            });
        }

        if (interaction.commandName === "setrole") {
            const roleCheck = checkTrollRole();
            if (!roleCheck.ok) {
                return safeReply(interaction, { embeds: [roleCheck.embed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }
            const role = interaction.options.getRole("role");
            setGuildConfig(interaction.guild.id, { roleId: role.id });
            await logToMaster({
                title: "⚙️ Config Update",
                description: `Automatic role in **${interaction.guild.name}** set to \`${role.name}\`.`,
                color: 0x5865F2
            }, "SYSTEM");

            const successEmbed = new EmbedBuilder()
                .setColor(COLORS.SUCCESS)
                .setTitle(L(`${EMOJIS.SUCCESS} Auto-Move-Rolle gesetzt`, `${EMOJIS.SUCCESS} Auto-Move Role Set`))
                .setDescription(L(`Mitglieder mit <@&${role.id}> werden jetzt automatisch durch die Voice-Channels verschoben!`,
                    `Members with <@&${role.id}> will now automatically be moved through voice channels!`))
                .addFields(
                    { name: L('Rolle', 'Role'), value: `<@&${role.id}>`, inline: true },
                    { name: 'Status', value: L('✅ Aktiv', '✅ Active'), inline: true }
                )
                .setFooter({ text: configFooter })
                .setTimestamp();
            return safeReply(interaction, { embeds: [successEmbed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "news") {
            return runNews(interaction, L);
        }

        if (interaction.commandName === "settrollrole") {
            if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
                const errorEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR)
                    .setTitle(L(`${EMOJIS.ERROR} Admin-Rechte nötig`, `${EMOJIS.ERROR} Admin Permission Required`))
                    .setDescription(L("Nur **Server-Admins** dürfen die Troll-Rolle setzen!", "Only **server administrators** can set the troll role!"));
                return safeReply(interaction, { embeds: [errorEmbed], flags: [MessageFlags.Ephemeral] });
            }

            const role = interaction.options.getRole("role");
            setGuildConfig(interaction.guild.id, { trollRoleId: role.id });
            await logToMaster({
                title: "⚙️ Config Update",
                description: `Troll role in **${interaction.guild.name}** set to \`${role.name}\`.`,
                color: 0x5865F2
            }, "SYSTEM");

            const successEmbed = new EmbedBuilder()
                .setColor(COLORS.SUCCESS)
                .setTitle(L(`${EMOJIS.SUCCESS} Troll-Rolle gesetzt`, `${EMOJIS.SUCCESS} Troll Role Configured`))
                .setDescription(L(`Nur Mitglieder mit <@&${role.id}> dürfen jetzt Troll-Befehle nutzen!`,
                    `Only users with <@&${role.id}> can now use troll commands!`))
                .addFields(
                    { name: L('Troll-Rolle', 'Troll Role'), value: `<@&${role.id}>`, inline: true },
                    { name: 'Status', value: L('✅ Aktiv', '✅ Active'), inline: true }
                )
                .setFooter({ text: configFooter })
                .setTimestamp();
            await safeReply(interaction, { embeds: [successEmbed], flags: [MessageFlags.Ephemeral] });
            await maybeTip(interaction, L, { getGuildConfig, setGuildConfig });
            return;
        }

        if (interaction.commandName === "elevator") {
                // Get all target users
                const user1 = interaction.options.getUser("user");
                const user2 = interaction.options.getUser("user2");
                const user3 = interaction.options.getUser("user3");
                const targetUsers = [user1, user2, user3].filter(u => u !== null);

                // Premium check: only Pro users can use multi-target
                const elevatorTier = PRICING.tierFor(isPremiumUser, isProUser);

                // Check each target
                let failedTargets = [];
                for (const targetUser of targetUsers) {
                    const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
                    if (!targetMember || !targetMember.voice.channel) {
                        failedTargets.push(targetUser.username);
                    }
                }

                if (failedTargets.length === targetUsers.length) {
                    const noVoiceEmbed = buildAlreadyActiveEmbed(
                        L("🎙️ Nicht im Voice", "🎙️ Not in voice"),
                        L(`Keine der Personen ist in einem Voice-Channel.\n**Betroffen:** ${failedTargets.join(", ")}`,
                            `None of the targets are in a voice channel.\n**Failed:** ${failedTargets.join(", ")}`)
                    );
                    return safeReply(interaction, { embeds: [noVoiceEmbed], flags: [MessageFlags.Ephemeral] });
                }

                // Duration: 60s for Pro, 30s for Basic
                const durationMs = isProUser ? 60000 : 30000;
                const durationSecs = durationMs / 1000;

                const update = await deferWithLoading(
                    interaction,
                    L(`${EMOJIS.ELEVATOR} Fahrstuhl startet …`, `${EMOJIS.ELEVATOR} Starting Elevator...`),
                    L(`Fahrstuhl für **${targetUsers.map(u => u.username).join(", ")}** wird vorbereitet …`,
                        `Initializing elevator for **${targetUsers.map(u => u.username).join(", ")}**...`)
                );

                try {
                    const userPrefs = require("../utils/userPrefs");
                    const defaultMsg = L("Macht euch bereit fürs Chaos! 🎢", "Get ready for chaos! 🎢");
                    const customMsg = userPrefs.getCustomTrollMessage(interaction.user.id) || defaultMsg;

                    // Process all targets
                    let results = [];
                    for (const targetUser of targetUsers) {
                        const targetMember = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
                        if (!targetMember || !targetMember.voice.channel) {
                            results.push(`❌ ${targetUser.username}`);
                            continue;
                        }

                        const trollKey = getTrollKey(interaction.guild.id, targetMember.id);
                        if (activeMoves.has(trollKey)) {
                            results.push(L(`⚠️ ${targetUser.username} (läuft schon)`, `⚠️ ${targetUser.username} (already running)`));
                            continue;
                        }

                        incrementStat("elevator");
                        startAutoMove(targetMember, true, durationMs);
                        results.push(`✅ ${targetUser.username}`);
                    }

                    const startEmbed = new EmbedBuilder()
                        .setColor(COLORS.TROLL)
                        .setTitle(L(`${EMOJIS.ELEVATOR} Fahrstuhl aktiviert!`, `${EMOJIS.ELEVATOR} Elevator Activated!`))
                        .setDescription(customMsg)
                        .addFields(
                            { name: L('Ziele', 'Targets'), value: results.join("\n"), inline: false },
                            { name: L('Dauer', 'Duration'), value: `⏱️ ${dur(durationMs)}`, inline: true },
                            { name: L('Anzahl', 'Count'), value: L(`${targetUsers.length} Person(en)`, `${targetUsers.length} user(s)`), inline: true }
                        )
                        .setThumbnail(user1.displayAvatarURL())
                        .setFooter({ text: trollFooter })
                        .setTimestamp();

                    await update({ embeds: [startEmbed] });
                } catch (e) {
                    const errEmbed = new EmbedBuilder()
                        .setColor(COLORS.ERROR)
                        .setTitle(L(`${EMOJIS.ERROR} Fahrstuhl konnte nicht starten`, `${EMOJIS.ERROR} Failed to start elevator`))
                        .setDescription(e.message || unknownError);
                    await update({ embeds: [errEmbed] });
                }
        }

        if (interaction.commandName === "ghost") {
            const precheck = runTrollPrecheck({ freshMember });
            if (!precheck.ok) {
                return safeReply(interaction, { embeds: [precheck.embed], flags: [MessageFlags.Ephemeral] });
            }

            const trollKey = getTrollKey(interaction.guild.id, freshMember.id);
            if (activeGhosts.has(trollKey)) {
                const alreadyEmbed = buildAlreadyActiveEmbed(
                    L("👻 Ghost läuft schon", "👻 Ghost already active"),
                    L(`Bei **${freshMember.user.username}** spukt es schon.\nMit \`/presetstop\` stoppst du alle Trolls bei dieser Person.`,
                        `Ghost is already haunting **${freshMember.user.username}**.\nUse \`/presetstop\` to stop all active trolls for that user.`)
                );
                return safeReply(interaction, { embeds: [alreadyEmbed], flags: [MessageFlags.Ephemeral] });
            }

            const durationMs = getTimedTrollDurationMs();
            const durationLabel = getTimedTrollDurationLabel();

            const update = await deferWithLoading(interaction, L(`${EMOJIS.GHOST} Geist wird gerufen …`, `${EMOJIS.GHOST} Summoning Ghost...`),
                L(`Geist für **${freshMember.user.username}** wird gerufen …`, `Summoning ghost for **${freshMember.user.username}**...`));

            try {
                const started = await startGhostVisit(freshMember, durationMs);
                if (!started) throw new Error(L("Ghost konnte nicht gestartet werden.", "Ghost could not be started."));
                const ghostDesc = require("../utils/userPrefs").getCustomTrollMessage(interaction.user.id)
                    || L(`Bei **${freshMember.user.username}** spukt es jetzt **${durationLabel}** lang! 👻`,
                        `The ghost will now haunt **${freshMember.user.username}** for **${durationLabel}**! 👻`);
                const ghostEmbed = new EmbedBuilder()
                    .setColor(trollEmbedColor(COLORS.SUCCESS))
                    .setTitle(L(`${EMOJIS.GHOST} Ghost aktiviert!`, `${EMOJIS.GHOST} Ghost Activated!`))
                    .setDescription(ghostDesc)
                    .addFields(
                        { name: L('Ziel', 'Target'), value: freshMember.user.username, inline: true },
                        { name: L('Dauer', 'Duration'), value: durationLabel, inline: true },
                        { name: 'Status', value: L(`${EMOJIS.ACTIVE} Spukt`, `${EMOJIS.ACTIVE} Haunting`), inline: true }
                    )
                    .setThumbnail(freshMember.user.displayAvatarURL())
                    .setFooter({ text: trollFooter })
                    .setTimestamp();

                notificationManager.sendTrollNotification(
                    freshMember.user,
                    "👻 Ghost",
                    interaction.guild.name,
                    durationLabel,
                    lang
                ).catch(() => {});

                await update({ embeds: [ghostEmbed] });
            } catch (e) {
                const errEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR)
                    .setTitle(L(`${EMOJIS.ERROR} Geist konnte nicht gerufen werden`, `${EMOJIS.ERROR} Failed to summon ghost`))
                    .setDescription(e.message || unknownError);
                await update({ embeds: [errEmbed] });
            }
        }

        if (interaction.commandName === "mute") {
            const precheck = runTrollPrecheck({ freshMember });
            if (!precheck.ok) {
                return safeReply(interaction, { embeds: [precheck.embed], flags: [MessageFlags.Ephemeral] });
            }

            const trollKey = getTrollKey(interaction.guild.id, freshMember.id);
            if (activeSilentPost.has(trollKey)) {
                const alreadyEmbed = buildAlreadyActiveEmbed(
                    L("🔇 Stille Post läuft schon", "🔇 Silent Post already active"),
                    L(`Stille Post läuft bei **${freshMember.user.username}** schon.\nMit \`/presetstop\` stoppst du alle Trolls bei dieser Person.`,
                        `Silent Post is already active for **${freshMember.user.username}**.\nUse \`/presetstop\` to stop all active trolls for that user.`)
                );
                return safeReply(interaction, { embeds: [alreadyEmbed], flags: [MessageFlags.Ephemeral] });
            }

            const durationMs = getTimedTrollDurationMs();
            const durationLabel = getTimedTrollDurationLabel();

            const update = await deferWithLoading(interaction, L(`${EMOJIS.MUTE} Stille Post startet …`, `${EMOJIS.MUTE} Activating Silent Post...`),
                L(`**${freshMember.user.username}** wird stummgeschaltet …`, `Silencing **${freshMember.user.username}**...`));

            try {
                const started = await startSilentPost(freshMember, durationMs);
                if (!started) throw new Error(L("Stille Post konnte nicht gestartet werden.", "Silent Post could not be started."));
                const silentDesc = require("../utils/userPrefs").getCustomTrollMessage(interaction.user.id)
                    || L(`**${freshMember.user.username}** wird jetzt **${durationLabel}** lang zufällig stummgeschaltet! 🔇`,
                        `**${freshMember.user.username}** will now get randomly muted for **${durationLabel}**! 🔇`);
                const silentEmbed = new EmbedBuilder()
                    .setColor(trollEmbedColor(COLORS.SUCCESS))
                    .setTitle(L(`${EMOJIS.MUTE} Stille Post aktiviert!`, `${EMOJIS.MUTE} Silent Post Activated!`))
                    .setDescription(silentDesc)
                    .addFields(
                        { name: L('Ziel', 'Target'), value: freshMember.user.username, inline: true },
                        { name: L('Dauer', 'Duration'), value: durationLabel, inline: true },
                        { name: 'Status', value: L(`${EMOJIS.ACTIVE} Stumm`, `${EMOJIS.ACTIVE} Silencing`), inline: true }
                    )
                    .setThumbnail(freshMember.user.displayAvatarURL())
                    .setFooter({ text: trollFooter })
                    .setTimestamp();

                notificationManager.sendTrollNotification(
                    freshMember.user,
                    L("🔇 Stille Post (1–3 Sekunden lange Schübe)", "🔇 Silent Post (1–3 second bursts)"),
                    interaction.guild.name,
                    durationLabel,
                    lang
                ).catch(() => {});

                await update({ embeds: [silentEmbed] });
            } catch (e) {
                const errEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR)
                    .setTitle(L(`${EMOJIS.ERROR} Stille Post konnte nicht starten`, `${EMOJIS.ERROR} Failed to activate silent post`))
                    .setDescription(e.message || unknownError);
                await update({ embeds: [errEmbed] });
            }
        }

        if (interaction.commandName === "mirror") {
            const precheck = runTrollPrecheck({ freshMember });
            if (!precheck.ok) {
                return safeReply(interaction, { embeds: [precheck.embed], flags: [MessageFlags.Ephemeral] });
            }

            const trollKey = getTrollKey(interaction.guild.id, freshMember.id);
            if (activeMirror.has(trollKey)) {
                const alreadyEmbed = buildAlreadyActiveEmbed(
                    L("🪞 Mirror läuft schon", "🪞 Mirror already active"),
                    L(`Mirror läuft bei **${freshMember.user.username}** schon.\nMit \`/presetstop\` stoppst du alle Trolls bei dieser Person.`,
                        `Mirror is already active for **${freshMember.user.username}**.\nUse \`/presetstop\` to stop all active trolls for that user.`)
                );
                return safeReply(interaction, { embeds: [alreadyEmbed], flags: [MessageFlags.Ephemeral] });
            }

            const durationMs = getTimedTrollDurationMs();
            const durationLabel = getTimedTrollDurationLabel();

            const update = await deferWithLoading(interaction, L(`${EMOJIS.MIRROR} Spiegel wird aufgestellt …`, `${EMOJIS.MIRROR} Creating Mirror...`),
                L(`**${freshMember.user.username}** wird kopiert …`, `Copying **${freshMember.user.username}**'s identity...`));

            try {
                const started = await startMirror(freshMember, durationMs);
                if (!started) throw new Error(L("Mirror konnte nicht gestartet werden.", "Mirror could not be started."));
                const mirrorDesc = require("../utils/userPrefs").getCustomTrollMessage(interaction.user.id)
                    || L(`Der Bot kopiert jetzt **${durationLabel}** lang **${freshMember.user.username}**! 🪞`,
                        `The bot is now copying **${freshMember.user.username}**'s identity for **${durationLabel}**! 🪞`);
                const mirrorEmbed = new EmbedBuilder()
                    .setColor(trollEmbedColor(COLORS.SUCCESS))
                    .setTitle(L(`${EMOJIS.MIRROR} Mirror aktiviert!`, `${EMOJIS.MIRROR} Mirror Activated!`))
                    .setDescription(mirrorDesc)
                    .addFields(
                        { name: L('Ziel', 'Target'), value: freshMember.user.username, inline: true },
                        { name: L('Dauer', 'Duration'), value: durationLabel, inline: true },
                        { name: 'Status', value: L(`${EMOJIS.ACTIVE} Spiegelt`, `${EMOJIS.ACTIVE} Mirroring`), inline: true }
                    )
                    .setThumbnail(freshMember.user.displayAvatarURL())
                    .setFooter({ text: trollFooter })
                    .setTimestamp();

                notificationManager.sendTrollNotification(
                    freshMember.user,
                    "🪞 Mirror",
                    interaction.guild.name,
                    durationLabel,
                    lang
                ).catch(() => {});

                await update({ embeds: [mirrorEmbed] });
            } catch (e) {
                const errEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR)
                    .setTitle(L(`${EMOJIS.ERROR} Mirror konnte nicht starten`, `${EMOJIS.ERROR} Failed to create mirror`))
                    .setDescription(e.message || unknownError);
                await update({ embeds: [errEmbed] });
            }
        }

        if (interaction.commandName === "deafen") {
            const precheck = runTrollPrecheck({ freshMember });
            if (!precheck.ok) {
                return safeReply(interaction, { embeds: [precheck.embed], flags: [MessageFlags.Ephemeral] });
            }

            const trollKey = getTrollKey(interaction.guild.id, freshMember.id);
            if (activeDeafTroll.has(trollKey)) {
                const alreadyEmbed = buildAlreadyActiveEmbed(
                    L("📞 Tote Leitung läuft schon", "📞 Deafen already active"),
                    L(`Tote Leitung läuft bei **${freshMember.user.username}** schon.\nMit \`/presetstop\` stoppst du alle Trolls bei dieser Person.`,
                        `Deafen is already active for **${freshMember.user.username}**.\nUse \`/presetstop\` to stop all active trolls for that user.`)
                );
                return safeReply(interaction, { embeds: [alreadyEmbed], flags: [MessageFlags.Ephemeral] });
            }

            const durationMs = getTimedTrollDurationMs();
            const durationLabel = getTimedTrollDurationLabel();

            const update = await deferWithLoading(interaction, L(`${EMOJIS.DEAFEN} Tote Leitung startet …`, `${EMOJIS.DEAFEN} Activating Deafen...`),
                L(`**${freshMember.user.username}** wird taub geschaltet …`, `Deafening **${freshMember.user.username}**...`));

            try {
                const started = await startDeafTroll(freshMember, durationMs);
                if (!started) throw new Error(L("Tote Leitung konnte nicht gestartet werden.", "Deafen could not be started."));
                const deafDesc = require("../utils/userPrefs").getCustomTrollMessage(interaction.user.id)
                    || L(`**${freshMember.user.username}** wird jetzt **${durationLabel}** lang zufällig taub geschaltet! 📞`,
                        `**${freshMember.user.username}** will now get randomly deafened for **${durationLabel}**! 📞`);
                const deafEmbed = new EmbedBuilder()
                    .setColor(trollEmbedColor(COLORS.SUCCESS))
                    .setTitle(L(`${EMOJIS.DEAFEN} Tote Leitung aktiviert!`, `${EMOJIS.DEAFEN} Deafen Activated!`))
                    .setDescription(deafDesc)
                    .addFields(
                        { name: L('Ziel', 'Target'), value: freshMember.user.username, inline: true },
                        { name: L('Dauer', 'Duration'), value: durationLabel, inline: true },
                        { name: 'Status', value: L(`${EMOJIS.ACTIVE} Taub`, `${EMOJIS.ACTIVE} Deafening`), inline: true }
                    )
                    .setThumbnail(freshMember.user.displayAvatarURL())
                    .setFooter({ text: trollFooter })
                    .setTimestamp();

                notificationManager.sendTrollNotification(
                    freshMember.user,
                    L("📞 Tote Leitung (2–5 Sekunden lange Schübe)", "📞 Deafen (2–5 second bursts)"),
                    interaction.guild.name,
                    durationLabel,
                    lang
                ).catch(() => {});

                await update({ embeds: [deafEmbed] });
            } catch (e) {
                const errEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR)
                    .setTitle(L(`${EMOJIS.ERROR} Tote Leitung konnte nicht starten`, `${EMOJIS.ERROR} Failed to activate deafen`))
                    .setDescription(e.message || unknownError);
                await update({ embeds: [errEmbed] });
            }
        }

        if (interaction.commandName === "preset") {
            const precheck = runTrollPrecheck({ freshMember, requireVoice: true });
            if (!precheck.ok) {
                return safeReply(interaction, { embeds: [precheck.embed], flags: [MessageFlags.Ephemeral] });
            }

            const presetType = interaction.options.getString("type");
            const update = await deferWithLoading(interaction,
                presetType === "full" ? L("💥 Volle Attacke startet …", "💥 Launching Full Attack...") : L("🎲 Zufalls-Attacke startet …", "🎲 Launching Random Attack..."),
                L(`Trolls für **${freshMember.user.username}** werden gestartet …`, `Activating trolls for **${freshMember.user.username}**...`));

            try {
                const userPrefs = require("../utils/userPrefs");
                const customMsg = userPrefs.getCustomTrollMessage(interaction.user.id) || null;
                const silentName = L("🔇 Stille Post", "🔇 Silent Post");
                const deafName = L("📞 Tote Leitung", "📞 Deafen");
                const timedDurationMs = getTimedTrollDurationMs();
                const timedDurationLabel = getTimedTrollDurationLabel();

                const presetTrollKey = getTrollKey(interaction.guild.id, freshMember.id);

                if (presetType === "full") {
                    // Await + catch each effect individually (like the "random" branch below) so a
                    // rejected promise doesn't become an unhandled rejection, and so the reported
                    // "Active Effects" reflects what actually started instead of always claiming success.
                    const fullResults = [];
                    const runFullTroll = async (name, alreadyActive, fn) => {
                        if (alreadyActive) { fullResults.push(L(`${EMOJIS.SUCCESS} ${name} (läuft schon)`, `${EMOJIS.SUCCESS} ${name} (already active)`)); return; }
                        try {
                            await fn();
                            fullResults.push(`${EMOJIS.SUCCESS} ${name}`);
                        } catch (trollErr) {
                            console.error(`Preset full troll error (${name}):`, trollErr);
                            fullResults.push(`${EMOJIS.ERROR} ${name}`);
                        }
                    };

                    await runFullTroll('🚀 Elevator', false, () => startAutoMove(freshMember, true));
                    await runFullTroll('👻 Ghost', activeGhosts.has(presetTrollKey), () => startGhostVisit(freshMember, timedDurationMs));
                    await runFullTroll(silentName, activeSilentPost.has(presetTrollKey), () => startSilentPost(freshMember, timedDurationMs));
                    await runFullTroll('🪞 Mirror', activeMirror.has(presetTrollKey), () => startMirror(freshMember, timedDurationMs));
                    await runFullTroll(deafName, activeDeafTroll.has(presetTrollKey), () => startDeafTroll(freshMember, timedDurationMs));

                    const fullEmbed = new EmbedBuilder()
                        .setColor(COLORS.TROLL)
                        .setTitle(L("💥 VOLLE ATTACKE – CHAOS-MODUS", "💥 FULL ATTACK – CHAOS MODE"))
                        .setDescription(customMsg || L(`Anschnallen! Alle Trolls sind bei **${freshMember.user.username}** aktiv! 😈`,
                            `Buckle up! All troll functions activated for **${freshMember.user.username}**! 😈`))
                        .addFields(
                            { name: L('Ziel', 'Target'), value: freshMember.user.username, inline: true },
                            { name: L('Stärke', 'Intensity'), value: L('🔴 MAXIMUM', '🔴 MAXIMUM'), inline: true },
                            { name: L('Dauer', 'Timed effects'), value: timedDurationLabel, inline: true },
                            { name: L('Aktive Effekte', 'Active effects'), value: fullResults.join('\n'), inline: false }
                        )
                        .setThumbnail(freshMember.user.displayAvatarURL())
                        .setFooter({ text: trollFooter })
                        .setTimestamp();

                    await update({ embeds: [fullEmbed] });
                    incrementStat("preset_full");
                } else if (presetType === "random") {
                    const trolls = [
                        { name: "🚀 Elevator", func: () => startAutoMove(freshMember, true) },
                        { name: "👻 Ghost", func: () => !activeGhosts.has(presetTrollKey) ? startGhostVisit(freshMember, timedDurationMs) : Promise.resolve(false) },
                        { name: silentName, func: () => !activeSilentPost.has(presetTrollKey) ? startSilentPost(freshMember, timedDurationMs) : Promise.resolve(false) },
                        { name: "🪞 Mirror", func: () => !activeMirror.has(presetTrollKey) ? startMirror(freshMember, timedDurationMs) : Promise.resolve(false) },
                        { name: deafName, func: () => !activeDeafTroll.has(presetTrollKey) ? startDeafTroll(freshMember, timedDurationMs) : Promise.resolve(false) }
                    ];

                    const numToActivate = Math.floor(Math.random() * 2) + 2;
                    
                    // Fisher-Yates shuffle for unbiased random selection
                    const shuffled = [...trolls];
                    for (let i = shuffled.length - 1; i > 0; i--) {
                        const j = Math.floor(Math.random() * (i + 1));
                        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
                    }
                    const selected = shuffled.slice(0, numToActivate);

                    let results = [];
                    for (const troll of selected) {
                        try {
                            await troll.func();
                            results.push(`${EMOJIS.SUCCESS} ${troll.name}`);
                        } catch (trollErr) {
                            console.error(`Preset random troll error (${troll.name}):`, trollErr);
                            results.push(`❌ ${troll.name}`);
                        }
                    }

                    const randomEmbed = new EmbedBuilder()
                        .setColor(COLORS.WARNING)
                        .setTitle(L("🎲 ZUFALLS-ATTACKE – CHAOS-MODUS", "🎲 RANDOM ATTACK – CHAOS MODE"))
                        .setDescription(customMsg || L(`Überraschung! **${freshMember.user.username}** hat zufällige Trolls abbekommen! 🎭`,
                            `Surprise! **${freshMember.user.username}** has been hit with random trolls! 🎭`))
                        .addFields(
                            { name: L('Ziel', 'Target'), value: freshMember.user.username, inline: true },
                            { name: L('Anzahl Effekte', 'Number of effects'), value: `${selected.length}/5`, inline: true },
                            { name: L('Dauer', 'Timed effects'), value: timedDurationLabel, inline: true },
                            { name: L('Aktive Effekte', 'Active effects'), value: results.join('\n'), inline: false }
                        )
                        .setThumbnail(freshMember.user.displayAvatarURL())
                        .setFooter({ text: trollFooter })
                        .setTimestamp();

                    await update({ embeds: [randomEmbed] });
                    incrementStat("preset_random");
                }
            } catch (e) {
                const errEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR)
                    .setTitle(L(`${EMOJIS.ERROR} Attacke konnte nicht starten`, `${EMOJIS.ERROR} Failed to launch attack`))
                    .setDescription(e.message || unknownError);
                await update({ embeds: [errEmbed] });
            }
        }

        if (interaction.commandName === "presetstop") {
            const roleCheck = checkTrollRole();
            if (!roleCheck.ok) {
                return safeReply(interaction, { embeds: [roleCheck.embed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            if (!freshMember) {
                return safeReply(interaction, { embeds: [buildNotFoundEmbed()], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            const update = await deferWithLoading(interaction, L("🛑 Trolls werden gestoppt …", "🛑 Stopping Trolls..."),
                L(`Alle Trolls bei **${freshMember.user.username}** werden gestoppt …`, `Stopping all active trolls for **${freshMember.user.username}**...`));

            try {
                const trollKey = getTrollKey(interaction.guild.id, freshMember.id);
                if (activeMoves.has(trollKey)) {
                    await stopAutoMove(freshMember.id, interaction.guild.id);
                }

                await cleanupUserOperations(interaction.guild.id, freshMember.id, activeMoves, initialChannels, activeGhosts, activeSilentPost, activeMirror, activeDeafTroll, activeMoveEnds);

                const stopEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(COLORS.SUCCESS)
                    .setTitle(L("🛑 Trolls gestoppt", "🛑 Trolls Stopped"))
                    .setDescription(L(`Alle Trolls bei **${freshMember.user.username}** wurden sofort gestoppt.`,
                        `All active trolls for **${freshMember.user.username}** have been stopped immediately.`))
                    .setThumbnail(freshMember.user.displayAvatarURL())
                    .setFooter({ text: L('Chaos pausiert.', 'Chaos paused.') });

                await update({ embeds: [stopEmbed] });
                incrementStat("presetstop");
            } catch (e) {
                const errEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR)
                    .setTitle(L(`${EMOJIS.ERROR} Trolls konnten nicht gestoppt werden`, `${EMOJIS.ERROR} Failed to stop trolls`))
                    .setDescription(e.message || unknownError);
                await update({ embeds: [errEmbed] });
            }
        }

        if (interaction.commandName === "globalstop") {
            const application = await interaction.client.application.fetch();
            if (interaction.user.id !== application.owner.id && interaction.user.id !== "740958995887685696") {
                const devOnlyEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle("❌ Dev-Only")
                    .setDescription("This command is reserved for the bot developer only!");
                return safeReply(interaction, { embeds: [devOnlyEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            const newState = !globalStop;
            setGlobalStop(newState);

            const globalEmbed = new (require("discord.js").EmbedBuilder)().setTimestamp();

            if (newState) {
                activeMoves.forEach((interval) => clearInterval(interval));
                activeGhosts.forEach((entry) => clearStoredTimeout(entry));
                activeSilentPost.forEach((entry) => clearStoredTimeout(entry));
                activeDeafTroll.forEach((entry) => clearStoredTimeout(entry));

                activeMoves.clear();
                activeMoveEnds.clear();
                activeGhosts.clear();
                activeSilentPost.clear();
                initialChannels.clear();
                activeDeafTroll.clear();
                await stopAllMirrors({ log: false });

                await logToMaster({
                    title: "🛑 GLOBAL STOP ACTIVATED",
                    description: `By **${interaction.user.username}**\nAll troll functions on all servers have been stopped.`,
                    color: 0xED4245,
                    thumbnail: interaction.user.displayAvatarURL()
                }, "SYSTEM");

                globalEmbed
                    .setColor(0xED4245)
                    .setTitle("🛑 GLOBAL STOP ACTIVATED")
                    .setDescription("All active trolls on all servers have been stopped. New trolls cannot be started for now.");
            } else {
                await logToMaster({
                    title: "🟢 GLOBAL STOP DEACTIVATED",
                    description: `By **${interaction.user.username}**\nTroll functions are available again.`,
                    color: 0x57F287,
                    thumbnail: interaction.user.displayAvatarURL()
                }, "SYSTEM");

                globalEmbed
                    .setColor(0x57F287)
                    .setTitle("🟢 GLOBAL STOP DEACTIVATED")
                    .setDescription("Troll functions are now globally available again.");
            }
            return safeReply(interaction, { embeds: [globalEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "claim") {
            const stats = getUserStats(interaction.user.id);
            const now = Date.now();
            const oneDay = 24 * 60 * 60 * 1000;

            const claimTier = PRICING.tierFor(isPremiumUser, isProUser);

            const devGuild = client.guilds.cache.get(DEV_GUILD_ID) || await client.guilds.fetch(DEV_GUILD_ID).catch(() => null);
            const memberOnDev = devGuild ? await devGuild.members.fetch(interaction.user.id).catch(() => null) : null;

            const claimCooldownMs = claimTier.shieldClaimCooldownMs;
            const lastClaim = stats.lastDailyClaim || 0;

            if (now - lastClaim < claimCooldownMs) {
                const waitTime = claimCooldownMs - (now - lastClaim);
                let hours = Math.floor(waitTime / (60 * 60 * 1000));
                let mins = Math.floor((waitTime % (60 * 60 * 1000)) / (60 * 1000));

                if (mins === 60) {
                    hours += 1;
                    mins = 0;
                }

                const waitEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle(L("⏱️ Noch nicht!", "⏱️ Wait!"))
                    .setDescription(L(`Du hast dein kostenloses Shield schon abgeholt.\nKomm in **${hours} Std. ${mins} Min.** wieder!`,
                        `You have already claimed your free shield.\nCome back in **${hours}h ${mins}m**!`));

                return safeReply(interaction, { embeds: [waitEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            let amount = 1;
            // memberOnDev is null for paying users who aren't on the dev guild —
            // they're allowed past the join gate above, so this must not assume
            // a member object exists. Booster status simply doesn't apply then.
            let isBooster = Boolean(memberOnDev && memberOnDev.premiumSinceTimestamp !== null);

            const lastMonthly = stats.lastMonthlyBonus || 0;
            const oneMonth = 30 * oneDay;
            let bonusApplied = false;

            if (isBooster && (now - lastMonthly > oneMonth)) {
                amount += 10;
                bonusApplied = true;
            }

            // Monthly bonus shields for paying users. Premium used to get nothing
            // here — a paid tier whose only benefits are "slightly faster" is a
            // hard sell, so it now carries a real recurring payout too.
            const userPrefs = require("../utils/userPrefs");
            const lastPremiumBonus = userPrefs.getLastPremiumMonthlyBonus(interaction.user.id);
            const monthlyBonus = claimTier.monthlyBonusShields || 0;
            let premiumBonusApplied = false;
            if (monthlyBonus > 0 && (now - lastPremiumBonus > oneMonth)) {
                amount += monthlyBonus;
                premiumBonusApplied = true;
                userPrefs.setLastPremiumMonthlyBonus(interaction.user.id, now);
            }

            setUserStats(interaction.user.id, {
                shieldsOwned: stats.shieldsOwned + amount,
                lastDailyClaim: now,
                ...(bonusApplied ? { lastMonthlyBonus: now } : {})
            });

            const nextClaimIn = dur(claimCooldownMs);
            let footerText = L(`In ${nextClaimIn} gibt es mehr!`, `Come back in ${nextClaimIn} for more!`);
            if (bonusApplied && premiumBonusApplied) {
                footerText = L(`💎 Inklusive 10 Booster- und ${monthlyBonus} Monatsbonus-Shields!`, `💎 Includes 10 booster and ${monthlyBonus} monthly bonus shields!`);
            } else if (bonusApplied) {
                footerText = L("💎 Inklusive 10 Bonus-Shields für deinen Server-Boost!", "💎 Includes 10 bonus shields for your server boost!");
            } else if (premiumBonusApplied) {
                footerText = L(`🎁 Inklusive ${monthlyBonus} Monatsbonus-Shields!`, `🎁 Includes ${monthlyBonus} monthly bonus shields!`);
            }

            const claimEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0x57F287)
                .setTitle(L("✅ Shield(s) erhalten!", "✅ Shield(s) received!"))
                .setDescription(L(`Du hast **${amount} Shield(s)** bekommen.\nDu hast jetzt insgesamt: **${stats.shieldsOwned + amount}**`,
                    `You have received **${amount} shield(s)**.\nYou now have a total of: **${stats.shieldsOwned + amount}**`))
                .setFooter({ text: footerText });

            return safeReply(interaction, { embeds: [claimEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "shield") {
            const stats = getUserStats(interaction.user.id);

            if (stats.shieldsOwned <= 0) {
                const noShieldsEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle(L("❌ Keine Shields", "❌ No shields"))
                    .setDescription(L("Du hast keine Shields mehr!\nHol dir neue mit `/claim`.", "You have no shields left!\nGet new ones with `/claim`."));
                return safeReply(interaction, { embeds: [noShieldsEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            const now = Date.now();
            const shieldTier = PRICING.tierFor(isPremiumUser, isProUser);
            // One shield protects longer on paid tiers — the same item is simply
            // worth more, so the inventory a user already has goes further.
            const shieldMs = shieldTier.shieldDurationMs;
            const baseTime = stats.activeShieldExpiry && stats.activeShieldExpiry > now ? stats.activeShieldExpiry : now;
            const expiry = baseTime + shieldMs;
            setUserStats(interaction.user.id, {
                shieldsOwned: stats.shieldsOwned - 1,
                activeShieldExpiry: expiry
            });

            const activeEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0x00FFFF)
                .setTitle(L("🛡️ SHIELD AKTIVIERT", "🛡️ SHIELD ACTIVATED"))
                .setDescription(L(
                    `Dein Schutz wurde um **${dur(shieldMs)}** verlängert!\nLäuft ab: <t:${Math.floor(expiry / 1000)}:F>`,
                    `Your protection was extended by **${dur(shieldMs)}**!\nExpires: <t:${Math.floor(expiry / 1000)}:F>`
                ))
                .setFooter({ text: L(`Shields im Vorrat: ${stats.shieldsOwned - 1}`, `Shields in inventory: ${stats.shieldsOwned - 1}`) });


            return safeReply(interaction, { embeds: [activeEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "checkshield") {
            const stats = getUserStats(interaction.user.id);
            const isActive = (stats?.activeShieldExpiry || 0) > Date.now();

            const checkEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(isActive ? 0x00FFFF : 0x5865F2)
                .setTitle(L("🛡️ Dein Shield-Status", "🛡️ Your Shield Status"))
                .addFields(
                    { name: L("Vorrat", "Inventory"), value: L(`📦 **${stats.shieldsOwned} Shields** verfügbar`, `📦 **${stats.shieldsOwned} shields** available`), inline: true },
                    { name: "Status", value: isActive ? L("✅ **AKTIV**", "✅ **ACTIVE**") : L("❌ **INAKTIV**", "❌ **INACTIVE**"), inline: true }
                );

            if (isActive) {
                checkEmbed.addFields({ name: L("Läuft ab", "Expires"), value: `<t:${Math.floor(stats.activeShieldExpiry / 1000)}:R> (<t:${Math.floor(stats.activeShieldExpiry / 1000)}:t>)` });
            } else {
                checkEmbed.setDescription(L("Mit `/shield` aktivierst du eins deiner Shields.", "Use `/shield` to activate one of your shields."));
            }

            return safeReply(interaction, { embeds: [checkEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "status") {
            const targetUser = interaction.options.getUser("user");
            const guildId = interaction.guild.id;

            if (targetUser) {
                const roleCheck = checkTrollRole();
                if (!roleCheck.ok) {
                    return safeReply(interaction, { embeds: [roleCheck.embed], flags: [require("discord.js").MessageFlags.Ephemeral] });
                }
            }

            const countActiveInGuild = (map) => {
                let count = 0;
                for (const key of map.keys()) {
                    if (key.startsWith(`${guildId}-`)) count++;
                }
                return count;
            };

            if (!targetUser) {
                const totalMoves = countActiveInGuild(activeMoves);
                const totalGhosts = countActiveInGuild(activeGhosts);
                const totalSilent = countActiveInGuild(activeSilentPost);
                const totalMirror = countActiveInGuild(activeMirror);
                const totalDeaf = countActiveInGuild(activeDeafTroll);

                const globalMoves = activeMoves.size;
                const globalGhosts = activeGhosts.size;
                const globalSilent = activeSilentPost.size;
                const globalMirror = activeMirror.size;
                const globalDeaf = activeDeafTroll.size;

                const uptimeSeconds = Math.floor((client.uptime || 0) / 1000);
                const uptimeText = `${Math.floor(uptimeSeconds / 86400)}d ${Math.floor((uptimeSeconds % 86400) / 3600)}h ${Math.floor((uptimeSeconds % 3600) / 60)}m`;
                const dashboardUrl = `${dashboardBaseUrl()}/`;

                const summaryEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0x5865F2)
                    .setTitle(L("📊 Bot- & Server-Status", "📊 Bot & Server Status"))
                    .setDescription(`**${interaction.guild.name}**`)
                    .addFields(
                        { name: "🤖 Bot", value: L(`Online\nPing: **${Math.round(client.ws.ping)} ms**\nLaufzeit: **${uptimeText}**\nVersion: **v${BOT_VERSION}**`,
                            `Online\nPing: **${Math.round(client.ws.ping)}ms**\nUptime: **${uptimeText}**\nVersion: **v${BOT_VERSION}**`), inline: true },
                        { name: L("🌐 Netzwerk", "🌐 Network"), value: L(`Server: **${client.guilds.cache.size}**`, `Servers: **${client.guilds.cache.size}**`), inline: true },
                        { name: "🎛️ Dashboard", value: L(`[Dashboard öffnen](${dashboardUrl})`, `[Open dashboard](${dashboardUrl})`), inline: true },

                        { name: "🚀 Elevator", value: `${totalMoves} / ${globalMoves}`, inline: true },
                        { name: "👻 Ghost", value: `${totalGhosts} / ${globalGhosts}`, inline: true },
                        { name: L("🔇 Stille Post", "🔇 Silent Post"), value: `${totalSilent} / ${globalSilent}`, inline: true },
                        { name: "🪞 Mirror", value: `${totalMirror} / ${globalMirror}`, inline: true },
                        { name: L("📞 Tote Leitung", "📞 Deafen"), value: `${totalDeaf} / ${globalDeaf}`, inline: true }
                    )
                    .setFooter({ text: L("Zahlen: dieser Server / alle Server. Mit /status @user siehst du Details zu einer Person.",
                        "Counts show this server / all servers. Use /status @user for user details.") });

                return safeReply(interaction, { embeds: [summaryEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            let freshMember = null;
            try {
                freshMember = await interaction.guild.members.fetch(targetUser.id);
            } catch (err) { }

            if (!freshMember) {
                return safeReply(interaction, { embeds: [buildNotFoundEmbed()], flags: [MessageFlags.Ephemeral] });
            }

            const trollKey = getTrollKey(guildId, freshMember.id);
            const now = Date.now();
            const moveEnd = activeMoveEnds.get(trollKey);
            const moveRemaining = moveEnd && moveEnd > now ? Math.ceil((moveEnd - now) / 1000) : null;
            const moveRemainingText = moveRemaining ? `${Math.floor(moveRemaining / 60)}m ${moveRemaining % 60}s` : null;

            const statuses = [
                { name: "🚀 Elevator", active: activeMoves.has(trollKey), detail: moveRemainingText },
                { name: "👻 Ghost", active: activeGhosts.has(trollKey) },
                { name: L("🔇 Stille Post", "🔇 Silent Post"), active: activeSilentPost.has(trollKey) },
                { name: "🪞 Mirror", active: activeMirror.has(trollKey) },
                { name: L("📞 Tote Leitung", "📞 Deafen"), active: activeDeafTroll.has(trollKey) }
            ];

            const activeList = statuses
                .filter(s => s.active)
                .map(s => `✅ ${s.name}${s.detail ? ` (${s.detail})` : ""}`);
            const inactiveList = statuses.filter(s => !s.active).map(s => `❌ ${s.name}`);

            const stats = getUserStats(freshMember.id);
            const shieldActive = (stats?.activeShieldExpiry || 0) > Date.now();
            const shieldText = shieldActive
                ? L(`🛡️ Aktiv bis <t:${Math.floor(stats.activeShieldExpiry / 1000)}:R>`, `🛡️ Active until <t:${Math.floor(stats.activeShieldExpiry / 1000)}:R>`)
                : L("🛡️ Inaktiv", "🛡️ Inactive");

            const premiumBadge = "";

            const userEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0x5865F2)
                .setTitle("📊 Status")
                .setDescription(L(`**Person:** ${freshMember.user.username}${premiumBadge}`, `**User:** ${freshMember.user.username}${premiumBadge}`))
                .addFields(
                    { name: L("Aktiv", "Active"), value: activeList.length ? activeList.join("\n") : L("Keine", "None"), inline: false },
                    { name: L("Inaktiv", "Inactive"), value: inactiveList.length ? inactiveList.join("\n") : L("Keine", "None"), inline: false },
                    { name: "Shields", value: L(`Vorrat: **${stats.shieldsOwned}**\n${shieldText}`, `Inventory: **${stats.shieldsOwned}**\n${shieldText}`), inline: false }
                )
                .setThumbnail(freshMember.user.displayAvatarURL());

            return safeReply(interaction, { embeds: [userEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "dashboard") {
            const dashboardUrl = dashboardBaseUrl();
            const serverUrl = dashboardPageUrl("portal", { guildId: interaction.guildId });
            const isAdmin = interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator);

            const embed = new EmbedBuilder()
                .setColor(0x667eea)
                .setTitle("🌐 Bonk Dashboard")
                .setDescription(L("Dashboard öffnen, Server einrichten und Statistiken ansehen.", "Open the dashboard, set up your server and check stats."))
                .addFields(
                    { name: "Dashboard", value: L(`[Öffnen](${dashboardUrl})`, `[Open](${dashboardUrl})`), inline: true },
                    { name: L("Server-Einrichtung", "Server setup"), value: `[Portal](${serverUrl})`, inline: true },
                    { name: L("Zugriff", "Access"), value: isAdmin
                        ? L("Du bist Server-Admin und kannst die Einstellungen verwalten.", "You're a server admin and can manage the settings.")
                        : L("Nach dem Login siehst du deine Server.", "After logging in you'll see your servers."), inline: false }
                )
                .setTimestamp();

            return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "setup") {
            const config = getGuildConfig(interaction.guildId);
            const guildId = interaction.guildId;
            const me = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
            const perms = me?.permissions;

            // Rechte, die die Troll-Befehle wirklich brauchen.
            const permissionChecks = [
                [L("Kanäle sehen", "View Channels"), PermissionsBitField.Flags.ViewChannel],
                [L("Nachrichten senden", "Send Messages"), PermissionsBitField.Flags.SendMessages],
                [L("Mitglieder verschieben", "Move Members"), PermissionsBitField.Flags.MoveMembers],
                [L("Mitglieder stummschalten", "Mute Members"), PermissionsBitField.Flags.MuteMembers],
                [L("Mitglieder taub schalten", "Deafen Members"), PermissionsBitField.Flags.DeafenMembers],
                [L("Spitznamen verwalten", "Manage Nicknames"), PermissionsBitField.Flags.ManageNicknames],
            ];
            const missingPerms = permissionChecks
                .filter(([, flag]) => !(perms?.has(flag) ?? false))
                .map(([label]) => `⚠️ ${label}`);

            const setupItems = [
                config.trollRoleId
                    ? L(`✅ Troll-Rolle: <@&${config.trollRoleId}>`, `✅ Troll role: <@&${config.trollRoleId}>`)
                    : L("⚠️ Troll-Rolle fehlt – `/settrollrole`", "⚠️ Troll role missing – `/settrollrole`"),
                config.roleId
                    ? L(`✅ Auto-Move-Rolle: <@&${config.roleId}>`, `✅ Auto-move role: <@&${config.roleId}>`)
                    : L("⚪ Auto-Move-Rolle (optional) – `/setrole`", "⚪ Auto-move role (optional) – `/setrole`"),
            ];

            const overallOk = missingPerms.length === 0 && Boolean(config.trollRoleId);

            const embed = new EmbedBuilder()
                .setColor(missingPerms.length ? 0xFF6B6B : overallOk ? 0x51cf66 : 0xFEE75C)
                .setTitle(`${overallOk ? "✅" : "🧙"} ${L("Bonk-Einrichtung", "Bonk setup")}: ${interaction.guild.name}`)
                .setDescription(overallOk
                    ? L("Alles eingerichtet – viel Spaß! 🎉", "All set up – have fun! 🎉")
                    : L("Hier ist noch etwas offen:", "A few things are still missing:"))
                .addFields(
                    { name: L("Einrichtung", "Setup"), value: setupItems.join("\n"), inline: false },
                    {
                        name: L("Fehlende Bot-Rechte", "Missing bot permissions"),
                        value: missingPerms.length
                            ? `${missingPerms.join("\n")}\n${L("Gib dem Bot diese Rechte in den Server-Einstellungen.", "Grant these in your server settings.")}`
                            : L("✅ Alles OK", "✅ All good"),
                        inline: false,
                    },
                    {
                        name: "Dashboard",
                        value: [
                            `[📊 Portal](${dashboardPageUrl("portal", { guildId })})`,
                            `[⚙️ ${L("Einstellungen", "Settings")}](${dashboardPageUrl("serverconfig", { guildId })})`,
                        ].join(" • "),
                        inline: false,
                    }
                )
                .setFooter({ text: L("Tipp: /help zeigt alle Befehle.", "Tip: /help shows all commands.") })
                .setTimestamp();

            return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "serverinfo") {
            const me = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
            const perms = me?.permissions;
            const counts = {
                text: interaction.guild.channels.cache.filter(channel => channel.type === 0).size,
                voice: interaction.guild.channels.cache.filter(channel => channel.type === 2).size,
                roles: Math.max(0, interaction.guild.roles.cache.size - 1),
            };
            const permLine = (flag, de, en) => `${perms?.has(flag) ? "✅" : "⚠️"} ${L(de, en)}`;
            const embed = new EmbedBuilder()
                .setColor(0x667eea)
                .setTitle(`🏰 ${interaction.guild.name}`)
                .setThumbnail(interaction.guild.iconURL({ size: 128 }))
                .addFields(
                    { name: L("Mitglieder", "Members"), value: String(interaction.guild.memberCount || 0), inline: true },
                    { name: L("Kanäle", "Channels"), value: L(`${counts.text} Text\n${counts.voice} Voice`, `${counts.text} text\n${counts.voice} voice`), inline: true },
                    { name: L("Rollen", "Roles"), value: String(counts.roles), inline: true },
                    {
                        name: L("Bot-Rechte", "Bot permissions"),
                        value: [
                            permLine(PermissionsBitField.Flags.MoveMembers, "Mitglieder verschieben", "Move Members"),
                            permLine(PermissionsBitField.Flags.MuteMembers, "Mitglieder stummschalten", "Mute Members"),
                            permLine(PermissionsBitField.Flags.DeafenMembers, "Mitglieder taub schalten", "Deafen Members"),
                            permLine(PermissionsBitField.Flags.ManageNicknames, "Spitznamen verwalten", "Manage Nicknames"),
                        ].join("\n"),
                        inline: true,
                    },
                    { name: "Dashboard", value: L(`[Öffnen](${dashboardPageUrl("portal", { guildId: interaction.guildId })})`, `[Open](${dashboardPageUrl("portal", { guildId: interaction.guildId })})`), inline: false }
                )
                .setFooter({ text: `Server ID: ${interaction.guildId}` })
                .setTimestamp();
            return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "rank") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Leveling (/rank)")); }
            const config = getGuildConfig(interaction.guildId);
            const enabled = parseBoolean(config.modules?.leveling, false);
            if (!enabled) {
                return safeReply(interaction, {
                    content: "📈 Leveling is disabled on this server. Enable it in the Bonk Dashboard under Modules.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const targetUser = interaction.options.getUser("user") || interaction.user;
            const leveling = require("../utils/levelingManager");
            const settings = leveling.getLevelSettings(config);
            const rank = await leveling.getUserLevel(interaction.guildId, targetUser.id);
            const progress = rank.nextLevelXp > 0 ? Math.round((rank.currentXp / rank.nextLevelXp) * 100) : 0;
            const cooldownSeconds = Math.max(0, Math.round(settings.cooldownMs / 1000));
            const embed = new EmbedBuilder()
                .setColor(0x667eea)
                .setTitle(`📈 Rank: ${targetUser.username}`)
                .setThumbnail(targetUser.displayAvatarURL({ size: 128 }))
                .addFields(
                    { name: "Level", value: `**${rank.level}**`, inline: true },
                    { name: "XP", value: `**${rank.xp}** total`, inline: true },
                    { name: "Rank", value: rank.rank ? `#${rank.rank}` : "Not ranked yet", inline: true },
                    { name: "Progress", value: `${rank.currentXp}/${rank.nextLevelXp} XP (${progress}%)`, inline: false },
                    { name: "Messages", value: String(rank.messageCount || 0), inline: true }
                )
                .setFooter({ text: cooldownSeconds > 0 ? `XP counts once every ${cooldownSeconds}s per user.` : "Every message earns XP while Leveling is enabled." });
            return safeReply(interaction, { embeds: [embed] });
        }

        if (interaction.commandName === "leaderboard") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Leveling (/leaderboard)")); }
            const config = getGuildConfig(interaction.guildId);
            const enabled = parseBoolean(config.modules?.leveling, false);
            if (!enabled) {
                return safeReply(interaction, {
                    content: "📈 Leveling is disabled on this server. Enable it in the Bonk Dashboard under Modules.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const leveling = require("../utils/levelingManager");
            const page = Math.max(1, interaction.options.getInteger("page") || 1);
            const pageSize = 10;
            const total = await leveling.getLeaderboardTotal(interaction.guildId);
            const totalPages = Math.max(1, Math.ceil(total / pageSize));
            const safePage = Math.min(page, totalPages);
            const offset = (safePage - 1) * pageSize;
            const rows = await leveling.getLeaderboard(interaction.guildId, pageSize, offset);
            const lines = await Promise.all(rows.map(async (row) => {
                const member = await interaction.guild.members.fetch(row.userId).catch(() => null);
                const name = member?.displayName || `<@${row.userId}>`;
                return `**#${row.rank}** ${name} — Level **${row.level}**, ${row.xp} XP`;
            }));
            const embed = new EmbedBuilder()
                .setColor(0x51cf66)
                .setTitle(`🏆 ${interaction.guild.name} Leaderboard`)
                .setDescription(lines.length ? lines.join("\n") : "No XP has been tracked yet.")
                .setFooter({ text: `Page ${safePage}/${totalPages} · ${total} tracked users` });
            return safeReply(interaction, { embeds: [embed] });
        }

        if (interaction.commandName === "leveling") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Leveling-Verwaltung (/leveling)")); }
            const config = getGuildConfig(interaction.guildId);
            const enabled = parseBoolean(config.modules?.leveling, false);
            if (!enabled) {
                return safeReply(interaction, {
                    content: "📈 Leveling is disabled on this server. Enable it in the Bonk Dashboard under Modules.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const hasManageGuild = interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)
                || interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator);
            if (!hasManageGuild) {
                return safeReply(interaction, {
                    content: "📈 You need **Manage Server** permission to manage leveling data.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const leveling = require("../utils/levelingManager");
            const subcommand = interaction.options.getSubcommand();

            if (subcommand === "resetuser") {
                const targetUser = interaction.options.getUser("user");
                const affected = await leveling.resetUserXp(interaction.guildId, targetUser.id);
                const embed = new EmbedBuilder()
                    .setColor(0xFEE75C)
                    .setTitle("📈 XP Reset")
                    .setDescription(affected > 0
                        ? `XP and level data for **${targetUser.username}** has been reset.`
                        : `**${targetUser.username}** had no XP data on this server.`)
                    .setTimestamp();
                return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }

            if (subcommand === "resetserver") {
                const affected = await leveling.resetGuildXp(interaction.guildId);
                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle("📈 Server XP Reset")
                    .setDescription(`All leveling data for **${interaction.guild.name}** has been wiped.\n${affected} records deleted.`)
                    .setTimestamp();
                return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }
        }

        if (interaction.commandName === "ticket") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Tickets (/ticket)")); }
            const config = getGuildConfig(interaction.guildId);
            const enabled = parseBoolean(config.modules?.tickets, false);
            if (!enabled) {
                return safeReply(interaction, {
                    content: "🎫 Tickets are disabled on this server. Enable them in the Bonk Dashboard under Modules.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const settings = config.tickets || {};
            const subcommand = interaction.options.getSubcommand();
            if (subcommand === "open") {
                const reason = interaction.options.getString("reason") || "No reason provided";
                const priority = interaction.options.getString("priority") || settings.defaultPriority || "normal";
                return ticketManager.openTicket(interaction, config, {
                    reason,
                    priority,
                    typeLabel: interaction.options.getString("type") || "Support",
                });
            }

            if (subcommand === "close") {
                const reason = interaction.options.getString("reason") || "";
                return ticketManager.closeTicket(interaction, config, { reason });
            }

            if (subcommand === "note") {
                const note = interaction.options.getString("text");
                return ticketManager.addTicketNote(interaction, config, note);
            }

            if (subcommand === "adduser") {
                const user = interaction.options.getUser("user");
                return ticketManager.addTicketUser(interaction, config, user);
            }

            if (subcommand === "removeuser") {
                const user = interaction.options.getUser("user");
                return ticketManager.removeTicketUser(interaction, config, user);
            }

            if (subcommand === "claim") {
                return ticketManager.claimTicket(interaction, config);
            }

            if (subcommand === "unclaim") {
                return ticketManager.unclaimTicket(interaction, config);
            }
        }

        if (interaction.commandName === "mod") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Moderation (/mod)")); }
            const config = getGuildConfig(interaction.guildId);
            const enabled = parseBoolean(config.modules?.moderation, true);
            if (!enabled) {
                return safeReply(interaction, {
                    content: "🛡️ Moderation is disabled on this server. Enable it in the Bonk Dashboard under Modules.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const hasConfiguredAdminRole = config.adminRoleId && interaction.member.roles.cache.has(config.adminRoleId);
            const hasDiscordModPerms = interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)
                || interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages)
                || interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator);
            if (!hasConfiguredAdminRole && !hasDiscordModPerms) {
                return safeReply(interaction, {
                    content: "🛡️ You need Discord moderation permissions or the configured Dashboard Admin role.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const { getPool } = require("../utils/db");
            const createCase = async ({ userId, type, reason, durationMs = null, expiresAt = null, status = "active" }) => {
                const now = Date.now();
                const pool = getPool();
                const [result] = await pool.query(
                    `
                    INSERT INTO moderation_cases
                        (guild_id, user_id, moderator_id, type, reason, duration_ms, expires_at, status, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    `,
                    [interaction.guildId, userId, interaction.user.id, type, reason, durationMs, expiresAt, status, now, now]
                );
                return Number(result.insertId || 0);
            };

            const subcommand = interaction.options.getSubcommand();
            const targetUser = interaction.options.getUser("user");
            const targetMember = targetUser
                ? await interaction.guild.members.fetch(targetUser.id).catch(() => null)
                : null;

            if (subcommand === "history") {
                const pool = getPool();
                const [rows] = await pool.query(
                    `
                    SELECT id, type, reason, status, duration_ms, expires_at, created_at
                    FROM moderation_cases
                    WHERE guild_id = ? AND user_id = ?
                    ORDER BY created_at DESC
                    LIMIT 8
                    `,
                    [interaction.guildId, targetUser.id]
                );
                const lines = rows.map(row => {
                    const created = row.created_at ? `<t:${Math.floor(Number(row.created_at) / 1000)}:R>` : "unknown";
                    const reason = String(row.reason || "No reason").slice(0, 90);
                    return `#${row.id} **${row.type}** (${row.status}) ${created}\n${reason}`;
                });
                const embed = new EmbedBuilder()
                    .setColor(0x667eea)
                    .setTitle(`🛡️ Mod history: ${targetUser.username}`)
                    .setDescription(lines.length ? lines.join("\n\n") : "No moderation cases found.")
                    .setThumbnail(targetUser.displayAvatarURL({ size: 128 }));
                return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }

            if (subcommand === "cases") {
                const pool = getPool();
                const typeArg = interaction.options.getString("type") || null;
                const page = Math.max(1, interaction.options.getInteger("page") || 1);
                const pageSize = 8;

                const params = [interaction.guildId];
                let where = "guild_id = ?";
                if (typeArg) { where += " AND type = ?"; params.push(typeArg); }

                const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM moderation_cases WHERE ${where}`, params);
                const totalCount = Number(total) || 0;
                const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
                const safePage = Math.min(page, totalPages);
                const queryParams = [...params, pageSize, (safePage - 1) * pageSize];
                const [rows] = await pool.query(
                    `SELECT id, user_id, moderator_id, type, reason, status, created_at
                     FROM moderation_cases WHERE ${where}
                     ORDER BY created_at DESC LIMIT ? OFFSET ?`,
                    queryParams
                );

                const lines = rows.map(row => {
                    const created = row.created_at ? `<t:${Math.floor(Number(row.created_at) / 1000)}:d>` : "unknown";
                    const reason = String(row.reason || "No reason").slice(0, 70);
                    return `#${row.id} **${row.type}** <@${row.user_id}> ${created}\n└ ${reason}`;
                });

                const embed = new EmbedBuilder()
                    .setColor(0x667eea)
                    .setTitle(`🛡️ Cases – ${interaction.guild.name}${typeArg ? ` (${typeArg})` : ""}`)
                    .setDescription(lines.length ? lines.join("\n\n") : "No cases found.")
                    .setFooter({ text: `Page ${safePage}/${totalPages} · ${totalCount} total · Use /mod cases page:<number>` });
                return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }

            if (!targetMember) {
                return safeReply(interaction, {
                    content: "🛡️ I could not find that member on this server.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            if (targetMember.id === interaction.user.id || targetMember.id === interaction.client.user.id) {
                return safeReply(interaction, {
                    content: "🛡️ That target is not valid for this moderation action.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            if (subcommand === "warn") {
                const reason = interaction.options.getString("reason") || "No reason provided";
                const caseId = await createCase({
                    userId: targetMember.id,
                    type: "warn",
                    reason,
                });
                const embed = new EmbedBuilder()
                    .setColor(0xFEE75C)
                    .setTitle("🛡️ Warning recorded")
                    .addFields(
                        { name: "Member", value: `<@${targetMember.id}>`, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false }
                    )
                    .setTimestamp();
                targetMember.send(`You were warned in **${interaction.guild.name}**: ${reason}`).catch(() => {});
                sendServerLog(interaction.guild, config, "moderation", {
                    title: "Warning Recorded",
                    description: `${interaction.user} warned ${targetMember.user}.`,
                    color: 0xFEE75C,
                    fields: [
                        { name: "Member", value: `${targetMember.user.username}\n\`${targetMember.id}\``, inline: true },
                        { name: "Moderator", value: `${interaction.user.username}\n\`${interaction.user.id}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false },
                    ],
                }).catch(() => {});
                return safeReply(interaction, { embeds: [embed] });
            }

            if (subcommand === "timeout") {
                if (!hasConfiguredAdminRole && !interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ You need **Moderate Members** permission for /mod timeout.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                const minutes = interaction.options.getInteger("minutes");
                const reason = interaction.options.getString("reason") || "No reason provided";
                const durationMs = minutes * 60 * 1000;
                const expiresAt = Date.now() + durationMs;
                const me = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
                if (!me?.permissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ I need **Moderate Members** to timeout members.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                if (!targetMember.moderatable) {
                    return safeReply(interaction, {
                        content: "🛡️ I cannot timeout this member. Check role hierarchy and permissions.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }

                await targetMember.timeout(durationMs, `${reason} | by ${interaction.user.username}`);
                const caseId = await createCase({
                    userId: targetMember.id,
                    type: "timeout",
                    reason,
                    durationMs,
                    expiresAt,
                });
                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle("🛡️ Member timed out")
                    .addFields(
                        { name: "Member", value: `<@${targetMember.id}>`, inline: true },
                        { name: "Duration", value: `${minutes} minute(s)`, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false }
                    )
                    .setTimestamp();
                sendServerLog(interaction.guild, config, "moderation", {
                    title: "Member Timed Out",
                    description: `${interaction.user} timed out ${targetMember.user}.`,
                    color: 0xED4245,
                    fields: [
                        { name: "Member", value: `${targetMember.user.username}\n\`${targetMember.id}\``, inline: true },
                        { name: "Moderator", value: `${interaction.user.username}\n\`${interaction.user.id}\``, inline: true },
                        { name: "Duration", value: `${minutes} minute(s)`, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false },
                    ],
                }).catch(() => {});
                return safeReply(interaction, { embeds: [embed] });
            }

            if (subcommand === "untimeout") {
                if (!hasConfiguredAdminRole && !interaction.memberPermissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ You need **Moderate Members** permission for /mod untimeout.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                const reason = interaction.options.getString("reason") || "Timeout cleared";
                const me = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
                if (!me?.permissions?.has(PermissionsBitField.Flags.ModerateMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ I need **Moderate Members** to remove timeouts.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                if (!targetMember.moderatable) {
                    return safeReply(interaction, {
                        content: "🛡️ I cannot edit this member. Check role hierarchy and permissions.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }

                await targetMember.timeout(null, `${reason} | by ${interaction.user.username}`);
                const pool = getPool();
                const now = Date.now();
                await pool.query(
                    `
                    UPDATE moderation_cases
                    SET status = 'resolved', updated_at = ?
                    WHERE guild_id = ? AND user_id = ? AND type = 'timeout' AND status = 'active'
                    `,
                    [now, interaction.guildId, targetMember.id]
                );
                const caseId = await createCase({
                    userId: targetMember.id,
                    type: "untimeout",
                    reason,
                    status: "resolved",
                });
                const embed = new EmbedBuilder()
                    .setColor(0x51cf66)
                    .setTitle("🛡️ Timeout removed")
                    .addFields(
                        { name: "Member", value: `<@${targetMember.id}>`, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false }
                    )
                    .setTimestamp();
                sendServerLog(interaction.guild, config, "moderation", {
                    title: "Timeout Removed",
                    description: `${interaction.user} removed timeout from ${targetMember.user}.`,
                    color: 0x51cf66,
                    fields: [
                        { name: "Member", value: `${targetMember.user.username}\n\`${targetMember.id}\``, inline: true },
                        { name: "Moderator", value: `${interaction.user.username}\n\`${interaction.user.id}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false },
                    ],
                }).catch(() => {});
                return safeReply(interaction, { embeds: [embed] });
            }

            if (subcommand === "ban") {
                if (!hasConfiguredAdminRole && !interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ You need **Ban Members** permission for /mod ban.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                const reason = interaction.options.getString("reason") || "No reason provided";
                const deleteHours = interaction.options.getInteger("delete_messages") || 0;
                const me = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
                if (!me?.permissions?.has(PermissionsBitField.Flags.BanMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ I need **Ban Members** permission.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                if (!targetMember.bannable) {
                    return safeReply(interaction, {
                        content: "🛡️ I cannot ban this member. Check role hierarchy and permissions.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }

                await targetMember.send(`You were banned from **${interaction.guild.name}**: ${reason}`).catch(() => {});
                await targetMember.ban({ reason: `${reason} | by ${interaction.user.username}`, deleteMessageSeconds: deleteHours * 3600 });
                const caseId = await createCase({
                    userId: targetMember.id,
                    type: "ban",
                    reason,
                });
                const embed = new EmbedBuilder()
                    .setColor(0xED4245)
                    .setTitle("🛡️ Member banned")
                    .addFields(
                        { name: "Member", value: `${targetUser.username}\n\`${targetUser.id}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false }
                    )
                    .setTimestamp();
                sendServerLog(interaction.guild, config, "moderation", {
                    title: "Member Banned",
                    description: `${interaction.user} banned ${targetUser.username}.`,
                    color: 0xED4245,
                    fields: [
                        { name: "Member", value: `${targetUser.username}\n\`${targetUser.id}\``, inline: true },
                        { name: "Moderator", value: `${interaction.user.username}\n\`${interaction.user.id}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false },
                    ],
                }).catch(() => {});
                return safeReply(interaction, { embeds: [embed] });
            }

            if (subcommand === "kick") {
                if (!hasConfiguredAdminRole && !interaction.memberPermissions?.has(PermissionsBitField.Flags.KickMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ You need **Kick Members** permission for /mod kick.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                const reason = interaction.options.getString("reason") || "No reason provided";
                const me = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
                if (!me?.permissions?.has(PermissionsBitField.Flags.KickMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ I need **Kick Members** permission.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                if (!targetMember.kickable) {
                    return safeReply(interaction, {
                        content: "🛡️ I cannot kick this member. Check role hierarchy and permissions.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }

                await targetMember.send(`You were kicked from **${interaction.guild.name}**: ${reason}`).catch(() => {});
                await targetMember.kick(`${reason} | by ${interaction.user.username}`);
                const caseId = await createCase({
                    userId: targetMember.id,
                    type: "kick",
                    reason,
                });
                const embed = new EmbedBuilder()
                    .setColor(0xE67E22)
                    .setTitle("🛡️ Member kicked")
                    .addFields(
                        { name: "Member", value: `${targetUser.username}\n\`${targetUser.id}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false }
                    )
                    .setTimestamp();
                sendServerLog(interaction.guild, config, "moderation", {
                    title: "Member Kicked",
                    description: `${interaction.user} kicked ${targetUser.username}.`,
                    color: 0xE67E22,
                    fields: [
                        { name: "Member", value: `${targetUser.username}\n\`${targetUser.id}\``, inline: true },
                        { name: "Moderator", value: `${interaction.user.username}\n\`${interaction.user.id}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false },
                    ],
                }).catch(() => {});
                return safeReply(interaction, { embeds: [embed] });
            }

            if (subcommand === "unban") {
                if (!hasConfiguredAdminRole && !interaction.memberPermissions?.has(PermissionsBitField.Flags.BanMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ You need **Ban Members** permission for /mod unban.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                const rawId = interaction.options.getString("userid").trim();
                const reason = interaction.options.getString("reason") || "No reason provided";
                const me = interaction.guild.members.me || await interaction.guild.members.fetchMe().catch(() => null);
                if (!me?.permissions?.has(PermissionsBitField.Flags.BanMembers)) {
                    return safeReply(interaction, {
                        content: "🛡️ I need **Ban Members** permission to unban users.",
                        flags: [MessageFlags.Ephemeral]
                    });
                }
                if (!/^\d{17,20}$/.test(rawId)) {
                    return safeReply(interaction, {
                        content: "🛡️ Please provide a valid Discord user ID (17-20 digits).",
                        flags: [MessageFlags.Ephemeral]
                    });
                }

                const ban = await interaction.guild.bans.fetch(rawId).catch(() => null);
                if (!ban) {
                    return safeReply(interaction, {
                        content: `🛡️ User \`${rawId}\` is not currently banned on this server.`,
                        flags: [MessageFlags.Ephemeral]
                    });
                }

                await interaction.guild.members.unban(rawId, `${reason} | by ${interaction.user.username}`);
                const pool = getPool();
                const now = Date.now();
                await pool.query(
                    `
                    UPDATE moderation_cases
                    SET status = 'resolved', updated_at = ?
                    WHERE guild_id = ? AND user_id = ? AND type = 'ban' AND status = 'active'
                    `,
                    [now, interaction.guildId, rawId]
                );
                const caseId = await createCase({
                    userId: rawId,
                    type: "unban",
                    reason,
                    status: "resolved",
                });
                const embed = new EmbedBuilder()
                    .setColor(0x51cf66)
                    .setTitle("🛡️ User unbanned")
                    .addFields(
                        { name: "User", value: `${ban.user.username}\n\`${rawId}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false }
                    )
                    .setTimestamp();
                sendServerLog(interaction.guild, config, "moderation", {
                    title: "User Unbanned",
                    description: `${interaction.user} unbanned ${ban.user.username}.`,
                    color: 0x51cf66,
                    fields: [
                        { name: "User", value: `${ban.user.username}\n\`${rawId}\``, inline: true },
                        { name: "Moderator", value: `${interaction.user.username}\n\`${interaction.user.id}\``, inline: true },
                        { name: "Case", value: `#${caseId}`, inline: true },
                        { name: "Reason", value: reason, inline: false },
                    ],
                }).catch(() => {});
                return safeReply(interaction, { embeds: [embed] });
            }
        }

        if (interaction.commandName === "addshield") {
            if (interaction.user.id !== OWNER_ID) {
                const errorEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle("❌ Dev-Only")
                    .setDescription("Only the bot owner can give shields!");
                return safeReply(interaction, { embeds: [errorEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            const targetUser = interaction.options.getUser("user");
            const amount = interaction.options.getInteger("amount") || 1;
            const stats = getUserStats(targetUser.id);

            setUserStats(targetUser.id, { shieldsOwned: stats.shieldsOwned + amount });

            const addEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0x57F287)
                .setTitle("✅ Shields given")
                .setDescription(`**${amount}** shield(s) have been credited to **${targetUser.username}**.\nNew inventory: **${stats.shieldsOwned + amount}**`);
            return safeReply(interaction, { embeds: [addEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "removeshield") {
            if (interaction.user.id !== OWNER_ID) {
                const errorEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle("❌ Dev-Only")
                    .setDescription("Only the bot owner can remove shields!");
                return safeReply(interaction, { embeds: [errorEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            const targetUser = interaction.options.getUser("user");
            const amount = interaction.options.getInteger("amount") || 1;
            const stats = getUserStats(targetUser.id);
            const removeAmount = Math.min(amount, stats.shieldsOwned);
            const newAmount = Math.max(0, stats.shieldsOwned - amount);

            setUserStats(targetUser.id, { shieldsOwned: newAmount });

            const removeEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0xFEE75C)
                .setTitle("✅ Shields removed")
                .setDescription(`**${removeAmount}** shield(s) have been deducted from **${targetUser.username}**.\nNew inventory: **${newAmount}**`);
            return safeReply(interaction, { embeds: [removeEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "reloadcache") {
            if (interaction.user.id !== OWNER_ID) {
                const errorEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle("❌ Dev-Only")
                    .setDescription("Only the bot owner can reload the cache!");
                return safeReply(interaction, { embeds: [errorEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            await reloadCache();

            const okEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0x57F287)
                .setTitle("✅ Cache reloaded")
                .setDescription("All data has been freshly loaded from the database.");
            return safeReply(interaction, { embeds: [okEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "synccommands") {
            if (interaction.user.id !== OWNER_ID) {
                const errorEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle("Dev-Only")
                    .setDescription("Only the bot owner can sync slash commands!");
                return safeReply(interaction, { embeds: [errorEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            await interaction.deferReply({ flags: MessageFlags.Ephemeral }).catch(() => {});
            const result = syncSlashCommands
                ? await syncSlashCommands({ reason: `slash:${interaction.user.id}`, force: true })
                : { skipped: true, reason: "sync function unavailable", registered: 0, total: 0 };

            const syncEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(result.failed ? 0xFEE75C : 0x57F287)
                .setTitle("Slash Commands synced")
                .addFields(
                    { name: "Changed Guilds", value: String(result.changed ?? 0), inline: true },
                    { name: "Registered", value: String(result.registered ?? 0), inline: true },
                    { name: "Failed", value: String(result.failed ?? 0), inline: true },
                    { name: "Total Guilds", value: String(result.total ?? 0), inline: true },
                    { name: "Reason", value: result.reason || "manual", inline: true }
                );

            return safeReply(interaction, { embeds: [syncEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "dbstatus") {
            if (interaction.user.id !== OWNER_ID) {
                const errorEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle("Dev-Only")
                    .setDescription("Only the bot owner can see the DB status!");
                return safeReply(interaction, { embeds: [errorEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            const status = getCacheStatus();
            const lastReload = status.lastReloadAt
                ? `<t:${Math.floor(status.lastReloadAt / 1000)}:F> (<t:${Math.floor(status.lastReloadAt / 1000)}:R>)`
                : "Never";
            const lastFlush = status.lastGlobalFlushAt
                ? `<t:${Math.floor(status.lastGlobalFlushAt / 1000)}:F> (<t:${Math.floor(status.lastGlobalFlushAt / 1000)}:R>)`
                : "Never";
            const nextFlush = status.nextGlobalFlushAt
                ? `<t:${Math.floor(status.nextGlobalFlushAt / 1000)}:R>`
                : "No Pending";

            const globalStats = status.globalStats || {};
            let dbStatus = null;
            try {
                dbStatus = await getDbStatus();
            } catch (err) {
                dbStatus = { ok: false, error: err?.message || String(err) };
            }

            const dbPingText = dbStatus.ok
                ? `✅ ${dbStatus.pingMs}ms`
                : `❌ ${dbStatus.error || "Ping failed"}`;
            const pool = dbStatus.pool || {};
            const poolText = `total: ${pool.total ?? "-"} | free: ${pool.free ?? "-"} | queued: ${pool.queued ?? "-"}`;

            const backupStatus = getBackupStatus ? getBackupStatus() : null;
            const lastBackup = backupStatus?.lastBackupAt
                ? `<t:${Math.floor(backupStatus.lastBackupAt / 1000)}:F> (<t:${Math.floor(backupStatus.lastBackupAt / 1000)}:R>)`
                : "Never";
            const lastBackupFile = backupStatus?.lastBackupFile
                ? require("path").basename(backupStatus.lastBackupFile)
                : "-";
            const backupEnabled = backupStatus ? (backupStatus.enabled ? "Yes" : "No") : "Unknown";
            const backupError = backupStatus?.lastBackupError
                ? `\nError: ${backupStatus.lastBackupError.slice(0, 140)}`
                : "";

            const statusEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0x5865F2)
                .setTitle("DB/Cache Status")
                .addFields(
                    { name: "Last Reload", value: lastReload, inline: false },
                    { name: "Cache Flush", value: `Pending: **${status.pendingGlobalFlush ? "Yes" : "No"}**\nLast Flush: ${lastFlush}\nNext Flush: ${nextFlush}`, inline: false },
                    { name: "Caches", value: `Guilds: **${status.guildCount}**\nUsers: **${status.userCount}**`, inline: true },
                    { name: "Global Stats", value: `totalTrolls: **${globalStats.totalTrolls || 0}**\ntotalMoves: **${globalStats.totalMoves || 0}**`, inline: true },
                    { name: "DB Ping", value: dbPingText, inline: true },
                    { name: "Pool", value: poolText, inline: true },
                    { name: "WS Ping", value: `${Math.round(client.ws.ping)}ms`, inline: true },
                    { name: "Backups", value: `Active: **${backupEnabled}**\nLast: ${lastBackup}\nFile: ${lastBackupFile}${backupError}`, inline: false }
                );

            return safeReply(interaction, { embeds: [statusEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "testsetupdm") {
            if (interaction.user.id !== OWNER_ID) {
                const errorEmbed = new (require("discord.js").EmbedBuilder)()
                    .setColor(0xED4245)
                    .setTitle("Dev-Only")
                    .setDescription("Only the bot owner can send this test DM!");
                return safeReply(interaction, { embeds: [errorEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
            }

            const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require("discord.js");
            const setupUrl = dashboardPageUrl("serverconfig", { guildId: interaction.guild.id });

            const reminderEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0x5865f2)
                .setTitle("👋 You have unfinished setup")
                .setDescription(
                    `It looks like setup isn't complete yet for **${interaction.guild.name}**.\n\n` +
                    "Click below to finish setup in the dashboard (roles, modules, logging and more)."
                )
                .addFields(
                    { name: "Server", value: `${interaction.guild.name}\n\`${interaction.guild.id}\``, inline: true },
                    { name: "Status", value: "Setup not detected", inline: true }
                )
                .setFooter({ text: "Bonk Setup Reminder" })
                .setTimestamp();

            const row = new ActionRowBuilder().addComponents(
                new ButtonBuilder()
                    .setLabel("Complete Setup")
                    .setStyle(ButtonStyle.Link)
                    .setURL(setupUrl)
            );

            try {
                await interaction.user.send({ embeds: [reminderEmbed], components: [row] });
                return safeReply(interaction, {
                    content: "✅ Test-DM wurde dir geschickt.",
                    flags: [require("discord.js").MessageFlags.Ephemeral]
                });
            } catch (error) {
                return safeReply(interaction, {
                    content: "❌ Konnte keine DM senden. Prüfe ob deine DMs fuer den Server aktiviert sind.",
                    flags: [require("discord.js").MessageFlags.Ephemeral]
                });
            }
        }
        if (interaction.commandName === "trollcolor") {
            const userPrefs = require("../utils/userPrefs");
            const raw = (interaction.options.getString("hex") || "").trim();

            if (!raw) {
                userPrefs.setTrollColor(interaction.user.id, null);
                const resetEmbed = new EmbedBuilder()
                    .setColor(COLORS.INFO)
                    .setTitle(L("🎨 Farbe zurückgesetzt", "🎨 Colour reset"))
                    .setDescription(L("Deine Troll-Embeds nutzen wieder die Standardfarben.", "Your troll embeds use the default colours again."));
                return safeReply(interaction, { embeds: [resetEmbed], flags: [MessageFlags.Ephemeral] });
            }

            const match = /^#?([0-9a-fA-F]{6})$/.exec(raw);
            if (!match) {
                const badEmbed = new EmbedBuilder()
                    .setColor(COLORS.ERROR || 0xED4245)
                    .setTitle(L("❌ Ungültige Farbe", "❌ Invalid colour"))
                    .setDescription(L("Bitte einen 6-stelligen Hex-Code angeben, z.B. `#ff0055`.", "Please enter a 6-digit hex code, e.g. `#ff0055`."));
                return safeReply(interaction, { embeds: [badEmbed], flags: [MessageFlags.Ephemeral] });
            }

            const color = parseInt(match[1], 16);
            userPrefs.setTrollColor(interaction.user.id, color);

            const okEmbed = new EmbedBuilder()
                .setColor(color)
                .setTitle(L("🎨 Farbe gesetzt", "🎨 Colour set"))
                .setDescription(L(`Deine Troll-Embeds erscheinen ab jetzt in **#${match[1].toLowerCase()}**.\nSo sieht das aus.`,
                    `Your troll embeds will now use **#${match[1].toLowerCase()}**.\nThis is what it looks like.`));
            return safeReply(interaction, { embeds: [okEmbed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "notifysettings") {
            const userId = interaction.user?.id;
            
            const notificationManager = require("../utils/notificationManager");
            
            const enabledOption = interaction.options.getBoolean("enabled");
            
            let enabled;
            if (enabledOption === null) {
                // Toggle if not specified
                enabled = notificationManager.toggleNotifications(userId);
            } else {
                // Set to specific value
                enabled = enabledOption;
                notificationManager.toggleNotifications(userId, enabled);
            }

            const settingsEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(enabled ? COLORS.SUCCESS : COLORS.WARNING)
                .setTitle(L("📬 Benachrichtigungen", "📬 Notification Settings"))
                .setDescription(enabled
                    ? L("Du bekommst jetzt eine DM, wenn du getrollt wirst! 👻", "You will now receive DMs when you're being trolled! 👻")
                    : L("Du bekommst **keine** DMs mehr, wenn du getrollt wirst.", "You will NOT receive DMs when you're being trolled."))
                .addFields({
                    name: "Status",
                    value: enabled ? L(`${EMOJIS.ACTIVE} Benachrichtigungen AN`, `${EMOJIS.ACTIVE} Notifications ON`)
                        : L(`${EMOJIS.INACTIVE} Benachrichtigungen AUS`, `${EMOJIS.INACTIVE} Notifications OFF`),
                    inline: true
                })
                .setFooter({ text: L("Datenschutz zuerst: DMs gibt es nur, wenn du sie einschaltest", "Privacy-first: DM notifications are opt-in only") })
                .setTimestamp();

            return safeReply(interaction, { embeds: [settingsEmbed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "settrollmessage") {
            const userPrefs = require("../utils/userPrefs");
            const msg = interaction.options.getString("message") || null;
            userPrefs.setCustomTrollMessage(interaction.user.id, msg);

            const msgEmbed = new EmbedBuilder()
                .setColor(msg ? COLORS.SUCCESS : COLORS.WARNING)
                .setTitle(L("✍️ Eigene Troll-Nachricht", "✍️ Custom Troll Message"))
                .setDescription(msg
                    ? L(`Deine Nachricht ist gesetzt:\n> *${msg}*`, `Your custom message has been set:\n> *${msg}*`)
                    : L("Deine Troll-Nachricht wurde auf den Standard **zurückgesetzt**.", "Your custom troll message has been **reset** to the default."))
                .setFooter({ text: L("Erscheint, wenn du einen Troll startest", "Appears when you start any troll") })
                .setTimestamp();

            return safeReply(interaction, { embeds: [msgEmbed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "voice") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Temp-Voice-Kontrolle (/voice)")); }
            const sub = interaction.options.getSubcommand();
            const { tempVoiceChannels } = dependencies;
            const member = interaction.member;
            const voiceChannel = member?.voice?.channel;

            if (!voiceChannel) {
                return safeReply(interaction, { content: "❌ Du bist in keinem Voice-Channel.", flags: [MessageFlags.Ephemeral] });
            }

            const tvData = tempVoiceChannels?.get(voiceChannel.id);
            const isOwner = tvData?.ownerId === interaction.user.id;

            if (sub === "claim") {
                if (!tvData) {
                    return safeReply(interaction, { content: "❌ Das ist kein Temp Voice Channel.", flags: [MessageFlags.Ephemeral] });
                }
                const ownerInChannel = voiceChannel.members.has(tvData.ownerId);
                if (ownerInChannel) {
                    return safeReply(interaction, { content: "❌ Der Owner ist noch im Channel. Du kannst ihn nicht claimen.", flags: [MessageFlags.Ephemeral] });
                }
                tempVoiceChannels.set(voiceChannel.id, { ...tvData, ownerId: interaction.user.id });
                try {
                    const { getPool } = require("../utils/db");
                    await getPool().query(
                        "UPDATE temp_voice_channels SET owner_id = ? WHERE channel_id = ?",
                        [interaction.user.id, voiceChannel.id]
                    );
                } catch (dbErr) {
                    // In-memory ownership already updated above; DB is best-effort so a restart
                    // before the next natural update won't revert this claim silently.
                    console.warn(`⚠️ Failed to persist temp voice claim for ${voiceChannel.id}: ${dbErr.message}`);
                }
                return safeReply(interaction, { content: `✅ Du bist jetzt Owner von **${voiceChannel.name}**.`, flags: [MessageFlags.Ephemeral] });
            }

            if (!tvData) {
                return safeReply(interaction, { content: "❌ Das ist kein Temp Voice Channel.", flags: [MessageFlags.Ephemeral] });
            }
            if (!isOwner) {
                return safeReply(interaction, { content: "❌ Du bist nicht der Owner dieses Channels.", flags: [MessageFlags.Ephemeral] });
            }

            const config = getGuildConfig(interaction.guildId);
            const tvSettings = (config.tempVoice && typeof config.tempVoice === "object") ? config.tempVoice : {};

            if (sub === "rename") {
                if (!parseBoolean(tvSettings.allowRename, true)) {
                    return safeReply(interaction, { content: "❌ Rename ist auf diesem Server deaktiviert.", flags: [MessageFlags.Ephemeral] });
                }
                const newName = interaction.options.getString("name").replace(/[\\/#]/g, " ").trim().slice(0, 90);
                if (!newName) return safeReply(interaction, { content: "❌ Ungültiger Name.", flags: [MessageFlags.Ephemeral] });
                await voiceChannel.setName(newName, "Bonk temp voice rename").catch(() => null);
                return safeReply(interaction, { content: `✅ Channel umbenannt zu **${newName}**.`, flags: [MessageFlags.Ephemeral] });
            }

            if (sub === "lock") {
                if (!parseBoolean(tvSettings.allowLock, true)) {
                    return safeReply(interaction, { content: "❌ Lock ist auf diesem Server deaktiviert.", flags: [MessageFlags.Ephemeral] });
                }
                await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: false }, { reason: "Bonk temp voice lock" }).catch(() => null);
                return safeReply(interaction, { content: `🔒 **${voiceChannel.name}** ist jetzt gesperrt.`, flags: [MessageFlags.Ephemeral] });
            }

            if (sub === "unlock") {
                if (!parseBoolean(tvSettings.allowLock, true)) {
                    return safeReply(interaction, { content: "❌ Lock ist auf diesem Server deaktiviert.", flags: [MessageFlags.Ephemeral] });
                }
                await voiceChannel.permissionOverwrites.edit(interaction.guild.roles.everyone, { Connect: null }, { reason: "Bonk temp voice unlock" }).catch(() => null);
                return safeReply(interaction, { content: `🔓 **${voiceChannel.name}** ist jetzt offen.`, flags: [MessageFlags.Ephemeral] });
            }

            if (sub === "limit") {
                if (!parseBoolean(tvSettings.allowLimit, true)) {
                    return safeReply(interaction, { content: "❌ Limit ist auf diesem Server deaktiviert.", flags: [MessageFlags.Ephemeral] });
                }
                const slots = interaction.options.getInteger("slots");
                await voiceChannel.setUserLimit(slots, "Bonk temp voice limit").catch(() => null);
                return safeReply(interaction, {
                    content: slots === 0 ? `✅ User-Limit für **${voiceChannel.name}** entfernt.` : `✅ User-Limit auf **${slots}** gesetzt.`,
                    flags: [MessageFlags.Ephemeral]
                });
            }

            if (sub === "kick") {
                const target = interaction.options.getMember("user");
                if (!target) return safeReply(interaction, { content: "❌ User nicht gefunden.", flags: [MessageFlags.Ephemeral] });
                if (target.id === interaction.user.id) return safeReply(interaction, { content: "❌ Du kannst dich nicht selbst kicken.", flags: [MessageFlags.Ephemeral] });
                if (!voiceChannel.members.has(target.id)) return safeReply(interaction, { content: "❌ Der User ist nicht in deinem Channel.", flags: [MessageFlags.Ephemeral] });
                await target.voice.disconnect("Bonk temp voice kick").catch(() => null);
                return safeReply(interaction, { content: `✅ **${target.user.username}** wurde aus dem Channel geworfen.`, flags: [MessageFlags.Ephemeral] });
            }
        }

        if (interaction.commandName === "invite") {
            const { EmbedBuilder, MessageFlags } = require("discord.js");
            const inviteUrl = "https://discord.com/oauth2/authorize?client_id=1487187616674611321&permissions=1654096264208&scope=bot+applications.commands";
            const topggUrl = "https://top.gg/bot/1487187616674611321";
            const inviteEmbed = new EmbedBuilder()
                .setColor(0x667eea)
                .setTitle(L("📨 Bonk einladen", "📨 Invite Bonk"))
                .setDescription(L("Hol Bonk auf deinen Server – alle Funktionen sind kostenlos! 😈", "Add Bonk to your server – every feature is free! 😈"))
                .addFields(
                    { name: L("🚀 Einladungslink", "🚀 Invite link"), value: L(`[Hier klicken, um den Bot einzuladen](${inviteUrl})`, `[Click here to invite the bot](${inviteUrl})`), inline: false },
                    { name: L("⭐ Auf top.gg voten", "⭐ Vote on top.gg"), value: L(`[Voten & Bewertung schreiben](${topggUrl})`, `[Vote & leave a review](${topggUrl})`), inline: false },
                    { name: "🌐 Dashboard", value: L(`[Bonk-Dashboard öffnen](${dashboardBaseUrl()}/)`, `[Open the Bonk dashboard](${dashboardBaseUrl()}/)`), inline: false },
                    { name: L("💬 Support-Server", "💬 Support server"), value: L(`[Hilfe & Neuigkeiten](${PRICING.SUPPORT_INVITE})`, `[Help & updates](${PRICING.SUPPORT_INVITE})`), inline: false }
                )
                .setFooter({ text: L("Danke, dass du Bonk unterstützt! 🎉", "Thanks for supporting Bonk! 🎉") });
            return safeReply(interaction, { embeds: [inviteEmbed], flags: [MessageFlags.Ephemeral] });
        }

        if (interaction.commandName === "serverbackup") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Server-Backup (/serverbackup)")); }
            const member = interaction.member;
            const isAdmin = member?.permissions?.has(require("discord.js").PermissionsBitField.Flags.Administrator);
            if (!isAdmin && interaction.user.id !== OWNER_ID) {
                return safeReply(interaction, {
                    content: "❌ Du brauchst Administrator-Rechte für diesen Command.",
                    flags: [MessageFlags.Ephemeral]
                });
            }

            const sub = interaction.options.getSubcommand();
            const { createBackupJob, createServerBackup, listGuildBackups, getBackupById } = require('../utils/serverBackup');
            const { AttachmentBuilder: AB } = require('discord.js');
            const { getGuildConfig } = require('../utils/config');

            if (sub === "create") {
                await interaction.deferReply({ flags: [MessageFlags.Ephemeral] });

                const botConfig = getGuildConfig(interaction.guild.id);
                const jobId = await createBackupJob(interaction.guild.id);
                createServerBackup(interaction.guild, botConfig, interaction.user.id, jobId).catch(err => {
                    console.error('[serverbackup] create error:', err);
                });

                const embed = new EmbedBuilder()
                    .setColor(COLORS.INFO ?? 0x5865F2)
                    .setTitle("💾 Server Backup gestartet")
                    .setDescription("Das Backup läuft jetzt im Hintergrund.")
                    .addFields(
                        { name: "Job ID", value: `\`#${jobId}\``, inline: false },
                        { name: "Status", value: "Im Dashboard unter Server Backup live verfolgen.", inline: false },
                    )
                    .setFooter({ text: "Bonk Server Backup • Async Queue" })
                    .setTimestamp();

                return interaction.editReply({ embeds: [embed] });
            }

            if (sub === "list") {
                const backups = await listGuildBackups(interaction.guild.id);
                if (!backups.length) {
                    return safeReply(interaction, { content: "📂 Keine Backups gefunden. Nutze `/serverbackup create`.", flags: [MessageFlags.Ephemeral] });
                }
                const list = backups.slice(0, 10).map((b, i) => {
                    const when = `<t:${Math.floor(b.createdAt / 1000)}:f>`;
                    const msgs = b.stats?.messages ?? '?';
                    return `**#${b.id}** · ${when}\n   Rollen: ${b.stats?.roles ?? '?'} · Channels: ${b.stats?.channels ?? '?'} · Nachrichten: ${msgs}`;
                }).join('\n\n');
                const embed = new EmbedBuilder()
                    .setColor(COLORS.INFO ?? 0x5865F2)
                    .setTitle(`💾 Server Backups – ${interaction.guild.name}`)
                    .setDescription(list)
                    .setFooter({ text: `${backups.length} Backup(s) · /serverbackup info <id>` });
                return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }

            if (sub === "info") {
                const filename = interaction.options.getString("filename");
                const backupId = parseInt(filename, 10);
                if (!Number.isFinite(backupId) || backupId < 1) {
                    return safeReply(interaction, { content: "❌ Bitte gib eine gültige Backup-ID an (Zahl aus `/serverbackup list`).", flags: [MessageFlags.Ephemeral] });
                }
                const data = await getBackupById(backupId, interaction.guild.id);
                if (!data) {
                    return safeReply(interaction, { content: "❌ Backup nicht gefunden.", flags: [MessageFlags.Ephemeral] });
                }
                const meta = data.meta;
                const embed = new EmbedBuilder()
                    .setColor(COLORS.INFO ?? 0x5865F2)
                    .setTitle(`💾 Backup #${meta.id} Info`)
                    .addFields(
                        { name: "Server", value: `${meta.name} (\`${meta.guildId}\`)`, inline: false },
                        { name: "Erstellt", value: `<t:${Math.floor(meta.createdAt / 1000)}:F>`, inline: false },
                        { name: "Rollen", value: String(meta.stats?.roles ?? '?'), inline: true },
                        { name: "Channels", value: String(meta.stats?.channels ?? '?'), inline: true },
                        { name: "Emojis", value: String(meta.stats?.emojis ?? '?'), inline: true },
                        { name: "Sticker", value: String(meta.stats?.stickers ?? '?'), inline: true },
                        { name: "Bans", value: String(meta.stats?.bans ?? '?'), inline: true },
                        { name: "Nachrichten", value: String(meta.stats?.messages ?? '?'), inline: true },
                    )
                    .setFooter({ text: `Backup ID #${meta.id}` });
                return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }
        }

        // ===== /freegames =====
        if (interaction.commandName === "freegames") {
            if (MIGRATED_TO_ESELMODERATOR) { return safeReply(interaction, migrationRedirectMessage("Freegames (/freegames)")); }
            const sub = interaction.options.getSubcommand();
            const { normalizeFreeGamesConfig } = require("../utils/freeGamesNotifier");
            const freeGamesNotifier = require("../utils/freeGamesNotifier");

            if (sub === "setup") {
                const channel = interaction.options.getChannel("channel");
                const mentionRole = interaction.options.getRole("mention-role");

                if (!channel.isTextBased()) {
                    return safeReply(interaction, {
                        content: "❌ Bitte wähle einen Text-Channel aus.",
                        flags: [MessageFlags.Ephemeral],
                    });
                }

                const config = getGuildConfig(interaction.guildId);
                const existing = normalizeFreeGamesConfig(config);
                const filterOpt = interaction.options.getString("filter") || existing.filter || "all";
                setGuildConfig(interaction.guildId, {
                    freeGames: {
                        ...existing,
                        enabled: true,
                        channelId: channel.id,
                        mentionRoleId: mentionRole ? mentionRole.id : existing.mentionRoleId,
                        filter: filterOpt,
                        firstRunDone: false, // reset so first poll just marks existing games as seen
                    },
                });

                const filterLabel = filterOpt === "serious" ? "Nur seriöse Stores (Epic, GOG, Steam)" : "Alle Spiele";
                const embed = new EmbedBuilder()
                    .setColor(0x00d26a)
                    .setTitle("✅ Free Games Notifications aktiviert")
                    .setDescription(`Neue kostenlose Spiele werden in ${channel} angekündigt.`)
                    .addFields(
                        { name: "Channel", value: `${channel}`, inline: true },
                        { name: "Mention", value: mentionRole ? `${mentionRole}` : "Keine", inline: true },
                        { name: "Filter", value: filterLabel, inline: true },
                    )
                    .setFooter({ text: "Bonk • Free Games" });
                await safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
                // Resolve full channel object (options may return partial API channel without send())
                const resolvedChannel =
                    interaction.guild.channels.cache.get(channel.id) ||
                    await interaction.guild.channels.fetch(channel.id).catch(() => null);
                if (resolvedChannel?.isTextBased()) {
                    await freeGamesNotifier.postStatusEmbed(resolvedChannel, interaction.guildId).catch(e =>
                        console.error("[FreeGames] postStatusEmbed failed:", e.message)
                    );
                }
                return;
            }

            if (sub === "filter") {
                const mode = interaction.options.getString("mode");
                const config = getGuildConfig(interaction.guildId);
                const existing = normalizeFreeGamesConfig(config);
                setGuildConfig(interaction.guildId, {
                    freeGames: { ...existing, filter: mode },
                });
                const label = mode === "serious"
                    ? "🏪 Nur seriöse Stores (Epic, GOG, Steam)"
                    : "🌐 Alle Spiele (Epic, GOG, Steam, GamerPower, itch.io)";
                return safeReply(interaction, {
                    content: `✅ Filter aktualisiert: **${label}**`,
                    flags: [MessageFlags.Ephemeral],
                });
            }

            if (sub === "disable") {
                const config = getGuildConfig(interaction.guildId);
                const existing = normalizeFreeGamesConfig(config);
                setGuildConfig(interaction.guildId, {
                    freeGames: { ...existing, enabled: false },
                });
                return safeReply(interaction, {
                    content: "🔕 Free Game Notifications wurden deaktiviert.",
                    flags: [MessageFlags.Ephemeral],
                });
            }

            if (sub === "status") {
                const config = getGuildConfig(interaction.guildId);
                const settings = normalizeFreeGamesConfig(config);
                const embed = new EmbedBuilder()
                    .setColor(settings.enabled ? 0x00d26a : 0x747f8d)
                    .setTitle("🎮 Free Games – Status")
                    .addFields(
                        { name: "Status", value: settings.enabled ? "✅ Aktiv" : "❌ Deaktiviert", inline: true },
                        { name: "Channel", value: settings.channelId ? `<#${settings.channelId}>` : "Nicht gesetzt", inline: true },
                        { name: "Mention", value: settings.mentionRoleId ? `<@&${settings.mentionRoleId}>` : "Keine", inline: true },
                        { name: "Filter", value: settings.filter === "serious" ? "🏪 Nur seriöse Stores" : "🌐 Alle Spiele", inline: true },
                        { name: "Bekannte Spiele", value: String(settings.postedIds.length), inline: true },
                    )
                    .setFooter({ text: "Bonk • Free Games" });
                return safeReply(interaction, { embeds: [embed], flags: [MessageFlags.Ephemeral] });
            }

            if (sub === "test") {
                if (interaction.user.id !== OWNER_ID) {
                    return safeReply(interaction, {
                        content: "❌ Nur der Bot-Eigentümer kann diesen Befehl nutzen.",
                        flags: [MessageFlags.Ephemeral],
                    });
                }
                await safeReply(interaction, {
                    content: "🔄 Hole aktuelle freie Spiele von Epic...",
                    flags: [MessageFlags.Ephemeral],
                });
                try {
                    const count = await freeGamesNotifier.postToChannel(interaction.channel);
                    if (count === 0) {
                        await interaction.editReply({ content: "ℹ️ Aktuell keine kostenlosen Spiele bei Epic gefunden." });
                    } else {
                        await interaction.editReply({ content: `✅ ${count} Spiel(e) in diesem Channel gepostet.` });
                    }
                } catch (err) {
                    await interaction.editReply({ content: `❌ Fehler beim Abrufen: ${err.message}` });
                }
                return;
            }
        }

    } catch (err) {
        if (err.code === 10062 || err.code === 40060) {
            return;
        }

        // Track error stats
        try {
            const commandStatsManager = require('../utils/commandStatsManager');
            commandStatsManager.trackError(interaction.commandName);
        } catch (_) {}
        
        console.error("Interaction Error:", err);
        try {
            const optionData = interaction.options?.data || [];
            const formatOption = (opt) => {
                if (!opt) return "";
                if (opt.user) return `${opt.name}: user ${opt.user.id}`;
                if (opt.member) return `${opt.name}: member ${opt.member.id || opt.member.user?.id || "unknown"}`;
                if (opt.role) return `${opt.name}: role ${opt.role.id}`;
                if (opt.channel) return `${opt.name}: channel ${opt.channel.id}`;
                if (opt.value !== undefined) return `${opt.name}: ${opt.value}`;
                return opt.name || "option";
            };
            let optionsText = optionData.length ? optionData.map(formatOption).filter(Boolean).join(", ") : "None";
            if (optionsText.length > 1000) {
                optionsText = optionsText.slice(0, 1000) + "...";
            }
            const errorText = err?.stack || err?.message || String(err);
            const errorSnippet = errorText.length > 1500 ? `${errorText.slice(0, 1500)}...` : errorText;

            await dependencies.logToMaster({
                title: "❌ Interaction Error",
                description: `**Command:** / ${interaction.commandName}
**Error:** \`\`\`js
${errorSnippet}
\`\`\``,
                color: 0xED4245,
                fields: [
                    { name: "User", value: `${interaction.user?.username || "Unknown"} (${interaction.user?.id || "-"})`, inline: true },
                    { name: "Guild", value: `${interaction.guild?.name || "DM"} (${interaction.guildId || "-"})`, inline: true },
                    { name: "Channel", value: `${interaction.channelId || "-"}`, inline: true },
                    { name: "Options", value: optionsText, inline: false }
                ]
            }, "ERRORS").catch(() => {});

            const errorEmbed = new (require("discord.js").EmbedBuilder)()
                .setColor(0xED4245)
                .setTitle("❌ Internal Error")
                .setDescription("An unexpected error occurred while executing the command.");

            return dependencies.safeReply(interaction, { embeds: [errorEmbed], flags: [require("discord.js").MessageFlags.Ephemeral] });
        } catch (logErr) {
            console.error("Error while logging interaction error:", logErr);
        }
    }
}


const QUOTE_MENU_NAME = "Als Zitat einreichen";

/**
 * Schickt die angeklickte Nachricht ans Zitat-Board.
 * Gibt true zurueck, wenn die Interaktion hier behandelt wurde.
 */
async function handleQuoteContextMenu(interaction, safeReply) {
    if (!interaction.isMessageContextMenuCommand?.()) return false;
    if (interaction.commandName !== QUOTE_MENU_NAME) return false;

    const token = process.env.ZITAT_BOT_TOKEN;
    const base = process.env.ZITAT_API_URL || "http://zitatboard:3013";
    if (!token) {
        await safeReply(interaction, {
            content: "Das Zitat-Board ist gerade nicht angebunden.",
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    const msg = interaction.targetMessage;
    const text = String(msg?.content || "").trim();

    if (!text) {
        await safeReply(interaction, {
            content: "Diese Nachricht hat keinen Text — Bilder und Embeds kann das Board nicht aufnehmen.",
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }
    if (msg.author?.bot) {
        await safeReply(interaction, {
            content: "Bot-Nachrichten lassen sich nicht als Zitat einreichen.",
            flags: [MessageFlags.Ephemeral]
        });
        return true;
    }

    await interaction.deferReply({ flags: [MessageFlags.Ephemeral] }).catch(() => {});

    try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 8000);
        const res = await fetch(`${base}/api/quotes/bot`, {
            method: "POST",
            headers: { "Content-Type": "application/json", "X-Bot-Token": token },
            body: JSON.stringify({
                text,
                attributed_to: msg.author?.username || null,
                discord_id: interaction.user.id,
                username: interaction.user.username,
            }),
            signal: controller.signal,
        });
        clearTimeout(timer);

        const data = await res.json().catch(() => ({}));

        if (res.status === 201) {
            await interaction.editReply({
                content: process.env.ZITAT_PUBLIC_URL ? `✅ Zitat eingereicht — jetzt auf <${process.env.ZITAT_PUBLIC_URL}> zu finden.` : "✅ Zitat eingereicht."
            });
        } else if (res.ok && data.duplicate) {
            await interaction.editReply({ content: "Dieses Zitat hast du schon eingereicht." });
        } else {
            await interaction.editReply({
                content: `❌ Hat nicht geklappt: ${data.error || `Fehler ${res.status}`}`
            });
        }
    } catch (err) {
        await interaction.editReply({
            content: `❌ Das Zitat-Board war nicht erreichbar (${err.name === "AbortError" ? "Zeitüberschreitung" : err.message}).`
        }).catch(() => {});
    }
    return true;
}

// Wochenrueckblick — auf Zuruf, und optional als wiederkehrender Post.
commands.push(
    new SlashCommandBuilder()
        .setName("rueckblick")
        .setDescription("📅 Zeigt, was in den letzten Tagen los war")
        .addIntegerOption(option =>
            option.setName("tage")
                .setDescription("Zeitraum in Tagen (Standard: 7)")
                .setMinValue(1)
                .setMaxValue(90))
        .addChannelOption(option =>
            option.setName("kanal")
                .setDescription("Diesen Kanal ab jetzt jede Woche automatisch bespielen"))
        .toJSON()
);

// Nachrichten-Kontextmenue: Rechtsklick auf eine Nachricht -> ans Zitat-Board.
// Das Board lag leer, weil Einreichen bisher hiess: Website oeffnen, anmelden,
// Zitat abtippen. Zitate entstehen aber hier, im Gespraech.
// Nur registrieren, wenn ein Zitat-Board angebunden ist (seit dem Umzug zu txxle.de
// standardmaessig nicht mehr).
if (process.env.ZITAT_BOT_TOKEN && process.env.ZITAT_API_URL) {
    commands.push(
        new ContextMenuCommandBuilder()
            .setName("Als Zitat einreichen")
            .setType(ApplicationCommandType.Message)
            .toJSON()
    );
}

module.exports = {
    // Abgeschaltete Befehle raus, EN-Beschreibungen plus DE-Uebersetzung rein.
    commands: localizeCommands(commands),
    handleInteraction,
    handleQuoteContextMenu
};
