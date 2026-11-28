/**
 * Slash-Command-Beschreibungen auf Englisch (Discord-Standard) und Deutsch.
 *
 * Wird beim Export auf die fertigen Command-JSONs angewendet, damit die langen
 * Builder-Definitionen in commands/index.js unveraendert bleiben koennen.
 * Discord zeigt dann automatisch die Sprache des Clients an.
 *
 * Ausserdem fliegen hier Befehle raus, deren Funktion im Bot abgeschaltet ist
 * (siehe MIGRATED_TO_ESELMODERATOR) – die sollen gar nicht erst im Menue stehen.
 */

const { MIGRATED_TO_ESELMODERATOR } = require("./eselModeratorMigration");

const DISABLED_COMMANDS = new Set([
    "rank", "leaderboard", "leveling", "ticket", "mod", "voice", "serverbackup", "freegames", "rueckblick",
]);

// name: { d: [en, de], o: { option: [en, de] }, c: { option: { value: [en, de] } } }
const L10N = {
    elevator: {
        d: ["🚀 Send users randomly through the voice channels", "🚀 Schick Leute zufällig durch die Voice-Channels"],
        o: { user: ["The user to troll", "Wen du trollen willst"], user2: ["Second user (optional)", "Zweite Person (optional)"], user3: ["Third user (optional)", "Dritte Person (optional)"] },
    },
    ghost: { d: ["👻 Haunt a user for a while", "👻 Lass es eine Weile um jemanden spuken"], o: { user: ["The user to haunt", "Bei wem es spuken soll"] } },
    mute: { d: ["🔇 Randomly mute a user for a while", "🔇 Schalte jemanden eine Weile zufällig stumm"], o: { user: ["The user to mute", "Wen du stummschalten willst"] } },
    mirror: { d: ["🪞 Mirror a user for a while", "🪞 Spiegle jemanden eine Weile"], o: { user: ["The user to mirror", "Wen du spiegeln willst"] } },
    deafen: { d: ["📞 Randomly deafen a user for a while", "📞 Mach jemanden eine Weile zufällig taub"], o: { user: ["The user to deafen", "Wen du taub machen willst"] } },
    setrole: {
        d: ["⚙️ Set the auto-move role – members with it get moved around in voice", "⚙️ Auto-Move-Rolle setzen – Mitglieder damit werden im Voice verschoben"],
        o: { role: ["The role", "Die Rolle"] },
    },
    settrollrole: {
        d: ["🔐 Set the troll role – only members with it can use troll commands", "🔐 Troll-Rolle setzen – nur Mitglieder damit dürfen trollen"],
        o: { role: ["The role", "Die Rolle"] },
    },
    news: {
        d: ["📰 Get Bonk news in a channel of your server", "📰 Bonk-Neuigkeiten in einem Kanal deines Servers"],
        o: { channel: ["Channel for the news (default: a new #bonk-news)", "Kanal für die News (Standard: neuer #bonk-news)"] },
    },
    help: { d: ["📖 All commands, features and how to set up the bot", "📖 Alle Befehle, Funktionen und wie du den Bot einrichtest"] },
    preset: {
        d: ["💥 Activate several trolls at once – full attack or random", "💥 Mehrere Trolls auf einmal – volle Attacke oder zufällig"],
        o: { type: ["Preset type", "Art des Presets"], user: ["The user", "Die Person"] },
        c: { type: { full: ["Full Attack", "Volle Attacke"], random: ["Random", "Zufällig"] } },
    },
    presetstop: { d: ["🛑 Stop all active trolls for a user immediately", "🛑 Stoppt sofort alle aktiven Trolls bei jemandem"], o: { user: ["The user", "Die Person"] } },
    globalstop: { d: ["🛑 Emergency stop for all troll functions on all servers (dev-only)", "🛑 Notstopp für alle Trolls auf allen Servern (nur Entwickler)"] },
    claim: { d: ["🛡️ Get a free shield regularly", "🛡️ Hol dir regelmäßig ein kostenloses Shield"] },
    shield: {
        d: ["🛡️ Activate a shield and become immune to trolls for a while", "🛡️ Aktiviere ein Shield und sei eine Weile immun gegen Trolls"],
        o: { user: ["Unused (optional)", "Ohne Funktion (optional)"] },
    },
    checkshield: { d: ["🛡️ Check your shield status and inventory", "🛡️ Zeigt deinen Shield-Status und Vorrat"] },
    status: {
        d: ["📊 Active trolls on this server or for a specific user", "📊 Aktive Trolls auf dem Server oder bei einer Person"],
        o: { user: ["The user (optional)", "Die Person (optional)"] },
    },
    trollcolor: {
        d: ["🎨 Set a custom colour for your troll embeds", "🎨 Eigene Farbe für deine Troll-Embeds"],
        o: { hex: ["Hex colour, e.g. #ff0055 – leave empty to reset", "Hex-Farbe, z.B. #ff0055 – leer lassen zum Zurücksetzen"] },
    },
    notifysettings: {
        d: ["📬 Get a DM when you're being trolled (on/off)", "📬 DM, wenn du getrollt wirst (an/aus)"],
        o: { enabled: ["Enable or disable DM notifications", "DM-Benachrichtigungen an oder aus"] },
    },
    invite: { d: ["📨 Get the invite link for Bonk", "📨 Einladungslink für Bonk"] },
    dashboard: { d: ["🌐 Links to the Bonk dashboard", "🌐 Links zum Bonk-Dashboard"] },
    setup: { d: ["✅ Check the setup and missing permissions", "✅ Prüft die Einrichtung und fehlende Rechte"] },
    serverinfo: { d: ["🏰 Server stats and bot permissions", "🏰 Server-Statistiken und Bot-Rechte"] },
    settrollmessage: {
        d: ["✍️ Set a custom message shown when you start a troll", "✍️ Eigene Nachricht, wenn du einen Troll startest"],
        o: { message: ["Your message (max 100 chars). Leave empty to reset.", "Deine Nachricht (max. 100 Zeichen). Leer lassen zum Zurücksetzen."] },
    },
};

function applyOptions(options, spec) {
    if (!Array.isArray(options)) return;
    for (const opt of options) {
        const o = spec.o && spec.o[opt.name];
        if (o) {
            opt.description = o[0];
            opt.description_localizations = { ...(opt.description_localizations || {}), de: o[1] };
        }
        const choices = spec.c && spec.c[opt.name];
        if (choices && Array.isArray(opt.choices)) {
            for (const choice of opt.choices) {
                const ch = choices[choice.value];
                if (ch) {
                    choice.name = ch[0];
                    choice.name_localizations = { ...(choice.name_localizations || {}), de: ch[1] };
                }
            }
        }
    }
}

/** Filtert abgeschaltete Befehle und setzt EN-Beschreibungen plus DE-Uebersetzungen. */
function localizeCommands(commands) {
    return commands
        .filter((cmd) => !(MIGRATED_TO_ESELMODERATOR && DISABLED_COMMANDS.has(cmd.name)))
        .map((cmd) => {
            const spec = L10N[cmd.name];
            if (!spec || cmd.type === 3 /* Message-Kontextmenue */) return cmd;
            cmd.description = spec.d[0];
            cmd.description_localizations = { ...(cmd.description_localizations || {}), de: spec.d[1] };
            applyOptions(cmd.options, spec);
            return cmd;
        });
}

module.exports = { localizeCommands, DISABLED_COMMANDS };
