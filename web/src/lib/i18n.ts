import { cookies, headers } from 'next/headers';

/**
 * Deutsch und Englisch. Ausdrueckliche Wahl (Cookie) gewinnt, sonst die Browser-Sprache.
 * Alles, was nicht Deutsch ist, bekommt Englisch.
 */
export const LANGS = ['de', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const LANG_COOKIE = 'bonk_lang';

const de = {
  nav: {
    features: 'Funktionen', commands: 'Befehle', dashboard: 'Dashboard', login: 'Einloggen', logout: 'Abmelden',
    invite: 'Bonk einladen', language: 'Sprache', menu: 'Menü', skip: 'Zum Inhalt springen',
    privacy: 'Datenschutz', terms: 'Nutzungsbedingungen', support: 'Support-Server', product: 'Bonk', legal: 'Rechtliches',
    tagline: 'Der Discord-Bot für Chaos im Sprachkanal.', by: 'Ein Projekt von', servers: 'Meine Server',
  },
  landing: {
    eyebrow: 'Kostenloser Discord-Fun-Bot',
    title: 'Chaos für deinen Sprachkanal.',
    sub: 'Bonk schickt deine Freunde per Fahrstuhl durch die Voice-Channels, lässt es spuken, schaltet zufällig stumm und spiegelt Namen. Mit Shields zum Schutz und einem Dashboard im Browser.',
    primary: 'Zu Discord hinzufügen', secondary: 'Dashboard öffnen',
    stats: { servers: 'Server', users: 'Nutzer erreicht', trolls: 'Trolls gestartet' },
    featuresTitle: 'Was Bonk kann', featuresSub: 'Wenige Befehle, dafür richtig gut. Alles kostenlos, ohne Premium.',
    features: [
      ['🚀', 'Elevator', 'Schickt bis zu drei Leute gleichzeitig zufällig durch die Sprachkanäle.'],
      ['👻', 'Ghost', 'Der Bot spukt zehn Minuten lang um jemanden herum.'],
      ['🔇', 'Stille Post', 'Zufällige, kurze Mute-Schübe. Niemand weiß, warum.'],
      ['📞', 'Tote Leitung', 'Wie Stille Post, nur dass man plötzlich nichts mehr hört.'],
      ['🪞', 'Mirror', 'Der Bot übernimmt den Namen seines Opfers.'],
      ['💥', 'Presets', 'Alle Effekte auf einmal oder ein zufälliger Mix.'],
      ['🛡️', 'Shields', 'Mit /claim regelmäßig Shields holen und sich mit /shield schützen.'],
      ['🎨', 'Dein Stil', 'Eigene Troll-Nachricht und Embed-Farbe für alle.'],
    ],
    stepsTitle: 'In drei Schritten startklar',
    steps: [
      ['Einladen', 'Bonk mit einem Klick auf deinen Server holen.'],
      ['Troll-Rolle festlegen', 'Mit /settrollrole oder im Dashboard bestimmen, wer trollen darf.'],
      ['Loslegen', 'Im Sprachkanal /elevator @freund ausprobieren.'],
    ],
    fairTitle: 'Fair bleibt es trotzdem',
    fair: 'Die Spaß-Befehle sind für Runden gedacht, in denen alle einverstanden sind. Wer nicht getrollt werden will, aktiviert ein Shield, und Admins legen fest, wer überhaupt trollen darf.',
    ctaTitle: 'Bereit für etwas Chaos?', ctaSub: 'Kostenlos, ohne Abo, in einer Minute eingerichtet.',
  },
  commands: {
    title: 'Befehle', sub: 'Alle Befehle von Bonk auf einen Blick.',
    groups: { trolls: 'Trolls', shields: 'Shields', setup: 'Einrichtung', info: 'Info' },
    list: {
      elevator: 'Schickt bis zu 3 Leute zufällig durch die Voice-Channels.',
      ghost: 'Lässt es eine Weile um jemanden spuken.',
      mute: 'Schaltet jemanden eine Weile zufällig stumm.',
      deafen: 'Macht jemanden eine Weile zufällig taub.',
      mirror: 'Der Bot spiegelt jemanden eine Weile.',
      preset: 'Volle Attacke oder zufälliger Mix aus mehreren Trolls.',
      presetstop: 'Stoppt sofort alle Trolls bei einer Person.',
      settrollmessage: 'Eigene Nachricht, wenn du einen Troll startest.',
      trollcolor: 'Eigene Farbe für deine Troll-Embeds.',
      claim: 'Holt dir regelmäßig ein kostenloses Shield.',
      shield: 'Aktiviert ein Shield, du bist eine Weile immun.',
      checkshield: 'Zeigt deinen Shield-Status und Vorrat.',
      settrollrole: 'Legt fest, wer Troll-Befehle nutzen darf (Admins).',
      setrole: 'Mitglieder mit dieser Rolle werden automatisch verschoben.',
      setup: 'Prüft Einrichtung und fehlende Rechte.',
      help: 'Zeigt alle Befehle.',
      status: 'Aktive Trolls auf dem Server oder bei einer Person.',
      notifysettings: 'DM, wenn du getrollt wirst (an/aus).',
      dashboard: 'Links zum Dashboard.',
      invite: 'Einladungslink für Bonk.',
      serverinfo: 'Server-Statistiken und Bot-Rechte.',
    },
  },
  dash: {
    servers: 'Deine Server', serversSub: 'Server, die du verwalten darfst. Wähle einen aus oder lade Bonk ein.',
    manage: 'Verwalten', addBot: 'Einladen', noServers: 'Du verwaltest noch keinen Server. Du brauchst dort Admin-Rechte oder „Server verwalten“.',
    members: 'Mitglieder', back: 'Alle Server', shields: 'Deine Shields', shieldActive: 'Shield aktiv bis {time}', shieldInactive: 'Kein Shield aktiv',
    nav: { overview: 'Übersicht', settings: 'Einstellungen', stats: 'Statistiken' },
    overviewTitle: 'Übersicht',
    setup: 'Einrichtung', setupDone: '{done} von {total} erledigt',
    checks: {
      trollRole: ['Troll-Rolle', 'Gesetzt: {name}', 'Fehlt. Ohne sie funktionieren die Troll-Befehle nicht.'],
      moveMembers: ['Mitglieder verschieben', 'Für /elevator'],
      muteMembers: ['Mitglieder stummschalten', 'Für /mute'],
      deafenMembers: ['Mitglieder taub schalten', 'Für /deafen'],
      manageNicknames: ['Spitznamen verwalten', 'Für /mirror'],
    },
    fix: 'Beheben',
    activeTrolls: 'Aktive Trolls', activeNone: 'Gerade läuft nichts.', activeSome: '{n} Trolls laufen gerade.',
    voiceChannels: 'Voice-Kanäle', commandsUsed: 'Befehle (gesamt)',
    settingsTitle: 'Einstellungen', save: 'Speichern', saved: 'Gespeichert.', saveFailed: 'Speichern hat nicht geklappt.', none: '– keine –',
    roles: {
      trollRoleId: ['Troll-Rolle', 'Nur Mitglieder mit dieser Rolle dürfen Troll-Befehle nutzen.'],
      roleId: ['Auto-Move-Rolle', 'Optional: Mitglieder mit dieser Rolle werden im Voice automatisch herumgeschoben.'],
      adminRoleId: ['Dashboard-Admin-Rolle', 'Mitglieder mit dieser Rolle dürfen dieses Dashboard für den Server öffnen. Owner und Admins dürfen immer.'],
    },
    statsTitle: 'Statistiken', topCommands: 'Meistgenutzte Befehle', noData: 'Noch keine Daten.',
    voiceTitle: 'Voice-Zeit (30 Tage)', hours: '{h} Std. {m} Min.', sessions: '{n} Sitzungen', uses: '{n}×',
    noAccess: 'Kein Zugriff auf diesen Server.', notFound: 'Bonk ist nicht auf diesem Server.',
  },
  legal: { updated: 'Stand', authoritative: '' },
  errors: { login: 'Login hat nicht geklappt. Bitte versuch es noch einmal.', setup: 'Login ist gerade nicht eingerichtet.' },
};

type Dict = typeof de;

const en: Dict = {
  nav: {
    features: 'Features', commands: 'Commands', dashboard: 'Dashboard', login: 'Log in', logout: 'Log out',
    invite: 'Invite Bonk', language: 'Language', menu: 'Menu', skip: 'Skip to content',
    privacy: 'Privacy', terms: 'Terms', support: 'Support server', product: 'Bonk', legal: 'Legal',
    tagline: 'The Discord bot for chaos in voice chat.', by: 'A project by', servers: 'My servers',
  },
  landing: {
    eyebrow: 'Free Discord fun bot',
    title: 'Chaos for your voice chat.',
    sub: 'Bonk sends your friends up and down the voice channels, haunts them, mutes them at random and steals their names. With shields for protection and a dashboard in your browser.',
    primary: 'Add to Discord', secondary: 'Open dashboard',
    stats: { servers: 'servers', users: 'users reached', trolls: 'trolls started' },
    featuresTitle: 'What Bonk does', featuresSub: 'A few commands, done properly. All free, no premium.',
    features: [
      ['🚀', 'Elevator', 'Sends up to three people randomly through the voice channels at once.'],
      ['👻', 'Ghost', 'The bot haunts someone for ten minutes.'],
      ['🔇', 'Silent Post', 'Short random mute bursts. Nobody knows why.'],
      ['📞', 'Deafen', 'Like Silent Post, except suddenly you hear nothing.'],
      ['🪞', 'Mirror', 'The bot takes over its victim’s name.'],
      ['💥', 'Presets', 'Every effect at once or a random mix.'],
      ['🛡️', 'Shields', 'Grab shields regularly with /claim and protect yourself with /shield.'],
      ['🎨', 'Your style', 'Custom troll message and embed colour for everyone.'],
    ],
    stepsTitle: 'Ready in three steps',
    steps: [
      ['Invite', 'Add Bonk to your server in one click.'],
      ['Set the troll role', 'Use /settrollrole or the dashboard to choose who can troll.'],
      ['Go', 'Try /elevator @friend in a voice channel.'],
    ],
    fairTitle: 'Still fair',
    fair: 'The fun commands are meant for groups where everyone is on board. Anyone who doesn’t want to be trolled turns on a shield, and admins decide who can troll at all.',
    ctaTitle: 'Ready for some chaos?', ctaSub: 'Free, no subscription, set up in a minute.',
  },
  commands: {
    title: 'Commands', sub: 'All of Bonk’s commands at a glance.',
    groups: { trolls: 'Trolls', shields: 'Shields', setup: 'Setup', info: 'Info' },
    list: {
      elevator: 'Sends up to 3 people randomly through the voice channels.',
      ghost: 'Haunts someone for a while.',
      mute: 'Randomly mutes someone for a while.',
      deafen: 'Randomly deafens someone for a while.',
      mirror: 'The bot mirrors someone for a while.',
      preset: 'Full attack or a random mix of several trolls.',
      presetstop: 'Stops all trolls on someone immediately.',
      settrollmessage: 'Custom message when you start a troll.',
      trollcolor: 'Custom colour for your troll embeds.',
      claim: 'Get a free shield regularly.',
      shield: 'Activates a shield, you’re immune for a while.',
      checkshield: 'Shows your shield status and inventory.',
      settrollrole: 'Sets who can use troll commands (admins).',
      setrole: 'Members with this role get moved around automatically.',
      setup: 'Checks the setup and missing permissions.',
      help: 'Shows all commands.',
      status: 'Active trolls on the server or for one person.',
      notifysettings: 'DM when you’re being trolled (on/off).',
      dashboard: 'Dashboard links.',
      invite: 'Invite link for Bonk.',
      serverinfo: 'Server stats and bot permissions.',
    },
  },
  dash: {
    servers: 'Your servers', serversSub: 'Servers you can manage. Pick one or invite Bonk.',
    manage: 'Manage', addBot: 'Invite', noServers: 'You don’t manage any server yet. You need admin or “Manage Server” there.',
    members: 'members', back: 'All servers', shields: 'Your shields', shieldActive: 'Shield active until {time}', shieldInactive: 'No active shield',
    nav: { overview: 'Overview', settings: 'Settings', stats: 'Statistics' },
    overviewTitle: 'Overview',
    setup: 'Setup', setupDone: '{done} of {total} done',
    checks: {
      trollRole: ['Troll role', 'Set: {name}', 'Missing. Troll commands won’t work without it.'],
      moveMembers: ['Move Members', 'Needed for /elevator'],
      muteMembers: ['Mute Members', 'Needed for /mute'],
      deafenMembers: ['Deafen Members', 'Needed for /deafen'],
      manageNicknames: ['Manage Nicknames', 'Needed for /mirror'],
    },
    fix: 'Fix',
    activeTrolls: 'Active trolls', activeNone: 'Nothing running right now.', activeSome: '{n} trolls are running.',
    voiceChannels: 'Voice channels', commandsUsed: 'Commands (total)',
    settingsTitle: 'Settings', save: 'Save', saved: 'Saved.', saveFailed: 'Could not save.', none: '– none –',
    roles: {
      trollRoleId: ['Troll role', 'Only members with this role can use troll commands.'],
      roleId: ['Auto-move role', 'Optional: members with this role get moved around in voice automatically.'],
      adminRoleId: ['Dashboard admin role', 'Members with this role can open this dashboard for the server. Owners and admins always can.'],
    },
    statsTitle: 'Statistics', topCommands: 'Most used commands', noData: 'No data yet.',
    voiceTitle: 'Voice time (30 days)', hours: '{h}h {m}m', sessions: '{n} sessions', uses: '{n}×',
    noAccess: 'You don’t have access to this server.', notFound: 'Bonk isn’t on this server.',
  },
  legal: { updated: 'Last updated', authoritative: 'The German version of this page is authoritative.' },
  errors: { login: 'Login didn’t work. Please try again.', setup: 'Login isn’t configured right now.' },
};

const DICTS: Record<Lang, Dict> = { de, en };

export async function getLang(): Promise<Lang> {
  const chosen = (await cookies()).get(LANG_COOKIE)?.value;
  if (chosen === 'de' || chosen === 'en') return chosen;
  const accept = ((await headers()).get('accept-language') ?? '').toLowerCase();
  return accept.split(',')[0]?.trim().startsWith('de') ? 'de' : 'en';
}

export async function getDict(): Promise<{ d: Dict; lang: Lang }> {
  const lang = await getLang();
  return { d: DICTS[lang], lang };
}

/** "{n} Trolls" + { n: 3 } → "3 Trolls" */
export const fill = (text: string, vars: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? ''));
