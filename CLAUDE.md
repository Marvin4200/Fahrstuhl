# CLAUDE.md – Bonk

**Bonk** (früher „Fahrstuhl“) ist ein kostenloser Discord-Fun-Bot für Sprachkanäle: Elevator, Ghost, Stille Post (`/mute`), Tote Leitung (`/deafen`), Mirror, Presets und Shields. Website und Dashboard: `https://txxle.de/bonk`.

Der alte Name bleibt absichtlich intern: Repo `Marvin4200/bonk` (früher `Fahrstuhl`), Ordner `/opt/fahrstuhl`, Datenbank `fahrstuhl`, Container `fahrstuhl-*`, Service-IDs. Nur sichtbare Texte heißen „Bonk“.

## Aufbau

| Pfad | Was |
| --- | --- |
| `index.js`, `commands/index.js`, `services/`, `utils/` | Bot (discord.js v14, CommonJS) mit interner API (`services/botAPI.js`, Port 3002) |
| `web/` | Dashboard: Next.js 16, Tailwind 4, gleicher Aufbau wie Plexa, `basePath` `/bonk` |
| `branding/` | Avatar (PNG, SVG) |
| `docker-compose.yml` | eigener Stack: `fahrstuhl-docker` (Bot) und `dashboard` |

## Konventionen

- **Zweisprachig (DE/EN)**, beides immer pflegen:
  - Bot: Antworten nach der Discord-Sprache dessen, der den Befehl ausführt: `const L = makeL(langOf(interaction)); L("Deutsch", "English")` (`utils/i18n.js`). Dauer mit `PRICING.formatDuration(ms, lang)`.
  - Befehlsbeschreibungen: Englisch plus deutsche Lokalisierung in `utils/commandLocalizations.js`, nicht in den Buildern.
  - Help-Seiten nur in `utils/helpPages.js` (Befehl und Buttons nutzen dieselben).
  - Dashboard: Texte in `web/src/lib/i18n.ts` (`de` und `en` mit gleichen Schlüsseln).
- **Kein Premium**: `utils/premiumManager.js` gibt allen die frühere Pro-Stufe. Keine Kaufhinweise, keine EselTokens.
- **Abgeschaltete Module** (Moderation, Tickets, Leveling, Welcome, AutoMod, Logging, Social, Freegames, Temp-Voice, Backup): Schalter `MIGRATED_TO_ESELMODERATOR` in `utils/eselModeratorMigration.js`. Ihre Befehle werden nicht registriert (`DISABLED_COMMANDS`). Der Code ist noch da und kann entfernt werden.
- Laufzeitdaten liegen in `data/` (gemountet): Sperrliste, Flags, Webhooks, Bot-Einstellungen, SQLite-Analytics. Nicht ins Image schreiben.

## Deploy

```
npm run ship
```

Pusht `main`, auf dem Server `git pull` in `/opt/fahrstuhl` und `docker compose up -d --build`. Geheimnisse nur in `/opt/fahrstuhl/.env` (Token, MySQL, `BOT_API_TOKEN`, Discord-Secret, `SESSION_SECRET`).

Prüfen vor dem Push: `node --check` auf geänderte Bot-Dateien; Dashboard `cd web && npx next build`.

## News im Support-Server

`npm run ship` ruft am Ende `scripts/news.js` auf: Commits mit `News:` im Betreff (z. B. `News: Neuer Befehl /mirror`) landen als Punkte in `#bonk-news` auf dem Support-Server **Txxle Lab**. Die Webhook-URL steht in `.news-webhook` (nicht im Repo), der letzte gepostete Stand in `.news-last`. Ohne `News:`-Commit passiert nichts. Spieler sollen nur lesen, was sie merken: kurz, ohne Technik.

## Server

- nginx-Snippet `/etc/nginx/snippets/fahrstuhl.conf` im txxle.de-vHost: `/bonk/` → Dashboard (127.0.0.1:3181, Pfad unverändert), `/bonk/api/health` → Bot. Die übrige Bot-API ist nicht öffentlich. `/fahrstuhl/*` leitet auf `/bonk/*` um.
- Discord-Login: Redirect-URI `https://txxle.de/bonk/callback.php` (Route `web/src/app/callback.php`).
- MySQL ist die MariaDB des Hosts; die Firewall lässt 3306 nur aus 172.16.0.0/12 zu, deshalb hat das Docker-Netz `fahrstuhl` das feste Subnetz 172.30.80.0/24.
