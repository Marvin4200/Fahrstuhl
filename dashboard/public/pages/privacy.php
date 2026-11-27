<?php
$legalTitle = 'Datenschutz';
$legalUpdated = '27. November 2026';
require __DIR__ . '/../includes/legal-layout.php';
?>
<p>Diese Seite beschreibt, welche Daten der Fahrstuhl-Bot und das dazugehörige Dashboard unter
<a href="<?= BASE_URL ?>/">txxle.de/fahrstuhl</a> verarbeiten.</p>

<h2>1. Welche Daten verarbeitet werden</h2>
<h3>Kennungen</h3>
<ul>
  <li><strong>Discord-Nutzer-ID und Nutzername</strong> – für Einstellungen, Statistiken und Shields</li>
  <li><strong>Discord-Server- und Kanal-IDs</strong> – für die Konfiguration pro Server</li>
</ul>
<h3>Aktivitätsdaten</h3>
<ul>
  <li><strong>Sprachkanal-Nutzung</strong> – Beitritts-, Verlassens- und Wechselzeitpunkte sowie die Dauer.
      Es wird <strong>kein Audio</strong> mitgeschnitten oder gespeichert.</li>
  <li><strong>Befehlsnutzung</strong> – welcher Befehl wann verwendet wurde und ob er funktioniert hat</li>
  <li><strong>Shields und Troll-Statistiken</strong> – Bestand, Ablaufzeitpunkte und Zähler</li>
</ul>
<h3>Selbst gesetzte Einstellungen</h3>
<ul>
  <li>Eigene Troll-Nachricht und Embed-Farbe</li>
  <li>Benachrichtigungs-Einstellungen – nur wenn per <code>/notifysettings</code> aktiviert</li>
</ul>
<p>Nachrichteninhalte werden vom Fahrstuhl-Bot nicht gespeichert.</p>

<h3>Login im Dashboard</h3>
<p>Beim Login über Discord erhält das Dashboard deine Nutzer-ID, deinen Namen, dein Profilbild und die
Liste deiner Server (Discord-Berechtigungen <code>identify</code> und <code>guilds</code>). Diese Daten liegen
nur in deiner Sitzung und dienen dazu, dir die Server zu zeigen, die du verwalten darfst.</p>

<h2>2. Wozu die Daten verwendet werden</h2>
<ul>
  <li>Damit die Funktionen arbeiten können – Trolls, Shields, Cooldowns, Benachrichtigungen</li>
  <li>Damit Regeln durchsetzbar sind – Abklingzeiten und Sperrlisten</li>
  <li>Für Statistiken im Dashboard</li>
</ul>
<p>Die Daten werden <strong>nicht verkauft, nicht weitergegeben und nicht für Werbung genutzt</strong>.
Es gibt keine Analyse- oder Tracking-Dienste von Dritten.</p>

<h2>3. Wo die Daten liegen</h2>
<p>Auf einem privat betriebenen Server in Deutschland, in einer MySQL-Datenbank und in lokalen Dateien.
Zugriff hat nur der Betreiber.</p>

<h2>4. Wie lange die Daten bleiben</h2>
<ul>
  <li><strong>Server-Konfiguration</strong> bleibt, solange der Bot auf dem Server ist</li>
  <li><strong>Statistiken und Shields</strong> bleiben, bis sie gelöscht werden</li>
  <li><strong>Dashboard-Sitzungen</strong> laufen nach Inaktivität automatisch ab</li>
</ul>

<h2>5. Deine Rechte</h2>
<ul>
  <li><strong>Auskunft</strong> – was über dich gespeichert ist</li>
  <li><strong>Löschung</strong> – deine Daten entfernen lassen</li>
  <li><strong>Widerspruch</strong> – z.B. Benachrichtigungen abschalten</li>
</ul>

<h2>6. Kontakt</h2>
<p>Support-Discord: <a href="https://discord.gg/zfzDHKcWDx" target="_blank" rel="noopener">discord.gg/zfzDHKcWDx</a></p>

<p style="margin-top:40px">Siehe auch: <a href="<?= BASE_URL ?>/pages/terms.php">Nutzungsbedingungen</a></p>
</div>
</body>
</html>
