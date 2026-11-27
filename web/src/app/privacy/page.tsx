import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage.tsx';
import { env } from '@/lib/env.ts';
import { getDict } from '@/lib/i18n.ts';

export const metadata: Metadata = { title: 'Privacy' };

export default async function Privacy() {
  const { d, lang } = await getDict();
  const support = <a href={env.supportUrl} target="_blank" rel="noopener">{env.supportUrl.replace(/^https?:\/\//, '')}</a>;
  if (lang === 'en') {
    return (
      <LegalPage title="Privacy policy" updated={`${d.legal.updated}: 28 November 2026`} note={d.legal.authoritative}>
        <p>This page describes which data the Bonk bot and its dashboard at txxle.de/bonk process.</p>
        <h2>1. What data is processed</h2>
        <h3>Identifiers</h3>
        <ul>
          <li><strong>Discord user ID and username</strong> – for settings, statistics and shields</li>
          <li><strong>Discord server and channel IDs</strong> – for per-server configuration</li>
        </ul>
        <h3>Activity data</h3>
        <ul>
          <li><strong>Voice channel usage</strong> – join, leave and switch times plus duration. <strong>No audio</strong> is recorded or stored.</li>
          <li><strong>Command usage</strong> – which command was used when and whether it worked</li>
          <li><strong>Shields and troll statistics</strong> – inventory, expiry times and counters</li>
        </ul>
        <h3>Settings you choose</h3>
        <ul>
          <li>Custom troll message and embed colour</li>
          <li>Notification settings – only if enabled with <code>/notifysettings</code></li>
        </ul>
        <p>Bonk does not store message contents.</p>
        <h3>Dashboard login</h3>
        <p>When you log in with Discord, the dashboard receives your user ID, name, avatar and the list of your servers (scopes <code>identify</code> and <code>guilds</code>). The login is kept in an encrypted cookie in your browser and used to show the servers you can manage. Your language choice is also stored in a cookie.</p>
        <h2>2. What the data is used for</h2>
        <ul>
          <li>So the features work – trolls, shields, cooldowns, notifications</li>
          <li>So rules can be enforced – cooldowns and blocklists</li>
          <li>For statistics in the dashboard</li>
        </ul>
        <p>The data is <strong>not sold, not shared and not used for advertising</strong>. There are no third-party analytics or tracking services.</p>
        <h2>3. Where the data is stored</h2>
        <p>On a privately run server in Germany, in a MySQL database and local files. Only the operator has access.</p>
        <h2>4. How long data is kept</h2>
        <ul>
          <li><strong>Server configuration</strong> stays as long as the bot is on the server</li>
          <li><strong>Statistics and shields</strong> stay until they are deleted</li>
          <li><strong>Dashboard logins</strong> expire after seven days at the latest</li>
        </ul>
        <h2>5. Your rights</h2>
        <ul>
          <li><strong>Access</strong> – what is stored about you</li>
          <li><strong>Deletion</strong> – have your data removed</li>
          <li><strong>Objection</strong> – e.g. turn off notifications</li>
        </ul>
        <h2>6. Contact</h2>
        <p>Support Discord: {support}</p>
      </LegalPage>
    );
  }
  return (
    <LegalPage title="Datenschutz" updated={`${d.legal.updated}: 28. November 2026`}>
      <p>Diese Seite beschreibt, welche Daten der Bot Bonk und das dazugehörige Dashboard unter txxle.de/bonk verarbeiten.</p>
      <h2>1. Welche Daten verarbeitet werden</h2>
      <h3>Kennungen</h3>
      <ul>
        <li><strong>Discord-Nutzer-ID und Nutzername</strong> – für Einstellungen, Statistiken und Shields</li>
        <li><strong>Discord-Server- und Kanal-IDs</strong> – für die Konfiguration pro Server</li>
      </ul>
      <h3>Aktivitätsdaten</h3>
      <ul>
        <li><strong>Sprachkanal-Nutzung</strong> – Beitritts-, Verlassens- und Wechselzeitpunkte sowie die Dauer. Es wird <strong>kein Audio</strong> mitgeschnitten oder gespeichert.</li>
        <li><strong>Befehlsnutzung</strong> – welcher Befehl wann verwendet wurde und ob er funktioniert hat</li>
        <li><strong>Shields und Troll-Statistiken</strong> – Bestand, Ablaufzeitpunkte und Zähler</li>
      </ul>
      <h3>Selbst gesetzte Einstellungen</h3>
      <ul>
        <li>Eigene Troll-Nachricht und Embed-Farbe</li>
        <li>Benachrichtigungs-Einstellungen – nur wenn per <code>/notifysettings</code> aktiviert</li>
      </ul>
      <p>Nachrichteninhalte werden von Bonk nicht gespeichert.</p>
      <h3>Login im Dashboard</h3>
      <p>Beim Login über Discord erhält das Dashboard deine Nutzer-ID, deinen Namen, dein Profilbild und die Liste deiner Server (Berechtigungen <code>identify</code> und <code>guilds</code>). Der Login liegt verschlüsselt in einem Cookie in deinem Browser und dient dazu, dir die Server zu zeigen, die du verwalten darfst. Auch deine Sprachwahl wird in einem Cookie gespeichert.</p>
      <h2>2. Wozu die Daten verwendet werden</h2>
      <ul>
        <li>Damit die Funktionen arbeiten können – Trolls, Shields, Cooldowns, Benachrichtigungen</li>
        <li>Damit Regeln durchsetzbar sind – Abklingzeiten und Sperrlisten</li>
        <li>Für Statistiken im Dashboard</li>
      </ul>
      <p>Die Daten werden <strong>nicht verkauft, nicht weitergegeben und nicht für Werbung genutzt</strong>. Es gibt keine Analyse- oder Tracking-Dienste von Dritten.</p>
      <h2>3. Wo die Daten liegen</h2>
      <p>Auf einem privat betriebenen Server in Deutschland, in einer MySQL-Datenbank und in lokalen Dateien. Zugriff hat nur der Betreiber.</p>
      <h2>4. Wie lange die Daten bleiben</h2>
      <ul>
        <li><strong>Server-Konfiguration</strong> bleibt, solange der Bot auf dem Server ist</li>
        <li><strong>Statistiken und Shields</strong> bleiben, bis sie gelöscht werden</li>
        <li><strong>Dashboard-Logins</strong> laufen spätestens nach sieben Tagen ab</li>
      </ul>
      <h2>5. Deine Rechte</h2>
      <ul>
        <li><strong>Auskunft</strong> – was über dich gespeichert ist</li>
        <li><strong>Löschung</strong> – deine Daten entfernen lassen</li>
        <li><strong>Widerspruch</strong> – z.B. Benachrichtigungen abschalten</li>
      </ul>
      <h2>6. Kontakt</h2>
      <p>Support-Discord: {support}</p>
    </LegalPage>
  );
}
