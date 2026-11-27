import type { Metadata } from 'next';
import { LegalPage } from '@/components/LegalPage.tsx';
import { env } from '@/lib/env.ts';
import { getDict } from '@/lib/i18n.ts';

export const metadata: Metadata = { title: 'Terms' };

export default async function Terms() {
  const { d, lang } = await getDict();
  if (lang === 'en') {
    return (
      <LegalPage title="Terms of use" updated={`${d.legal.updated}: 28 November 2026`} note={d.legal.authoritative}>
        <p>By using the Bonk bot or its dashboard you agree to these terms.</p>
        <h2>1. What the bot is for</h2>
        <p>Bonk is a fun bot for Discord voice channels: Elevator, Ghost, Mirror, Mute, Deafen, presets and a shield system to protect against them. The fun features are meant for groups where everyone involved is on board.</p>
        <p className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3">⚠️ The bot must <strong>not</strong> be used to harass, humiliate or bully anyone. Abuse can lead to a permanent ban.</p>
        <h2>2. What is expected of you</h2>
        <ul>
          <li>Follow the <a href="https://discord.com/terms">Discord Terms of Service</a> and <a href="https://discord.com/guidelines">Community Guidelines</a></li>
          <li>As a server admin, make sure the bot is used appropriately on your server</li>
          <li>Only use fun commands where everyone involved agrees</li>
          <li>Don’t abuse, exploit or spam commands, and don’t bypass blocklists</li>
        </ul>
        <h2>3. Features and availability</h2>
        <ul>
          <li>The bot is free and provided <strong>as is</strong> – there is no guarantee of availability or features</li>
          <li>Features may be added, changed or removed at any time</li>
          <li>The dashboard shows server admins statistics, including voice channel usage and command history</li>
        </ul>
        <h2>4. Shields</h2>
        <p>Shields are purely a game mechanic with no monetary value. They cannot be transferred, sold or traded.</p>
        <h2>5. Liability</h2>
        <p>To the extent permitted by law, no liability is accepted for damage, loss or disputes arising from use. You use the bot at your own risk.</p>
        <h2>6. Contact and appeals</h2>
        <p>Questions, or think a ban was unfair? <a href={env.supportUrl}>Support Discord</a>.</p>
      </LegalPage>
    );
  }
  return (
    <LegalPage title="Nutzungsbedingungen" updated={`${d.legal.updated}: 28. November 2026`}>
      <p>Wer Bonk oder sein Dashboard nutzt, stimmt diesen Bedingungen zu.</p>
      <h2>1. Wofür der Bot gedacht ist</h2>
      <p>Bonk ist ein Fun-Bot für Discord-Sprachkanäle: Elevator, Ghost, Mirror, Mute, Deafen, Presets und ein Shield-System zum Schutz davor. Die Spaß-Funktionen sind für Runden gedacht, in denen alle Beteiligten damit einverstanden sind.</p>
      <p className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3">⚠️ Der Bot darf <strong>nicht</strong> zum Belästigen, Bloßstellen oder Schikanieren eingesetzt werden. Missbrauch kann zu einer dauerhaften Sperre führen.</p>
      <h2>2. Was von dir erwartet wird</h2>
      <ul>
        <li>Die <a href="https://discord.com/terms">Discord-Nutzungsbedingungen</a> und <a href="https://discord.com/guidelines">Community-Richtlinien</a> einhalten</li>
        <li>Als Server-Admin dafür sorgen, dass der Bot auf dem eigenen Server angemessen genutzt wird</li>
        <li>Spaß-Befehle nur dort einsetzen, wo alle Beteiligten einverstanden sind</li>
        <li>Befehle nicht missbrauchen, ausnutzen oder zuspammen und Sperrlisten nicht umgehen</li>
      </ul>
      <h2>3. Funktionen und Verfügbarkeit</h2>
      <ul>
        <li>Der Bot ist kostenlos und wird <strong>ohne Gewähr</strong> bereitgestellt – es gibt keine Zusage zu Verfügbarkeit oder Funktionsumfang</li>
        <li>Funktionen können jederzeit hinzukommen, sich ändern oder wegfallen</li>
        <li>Das Dashboard zeigt Server-Admins Statistiken, darunter Sprachkanal-Nutzung und Befehlsverläufe</li>
      </ul>
      <h2>4. Shields</h2>
      <p>Shields sind eine reine Spielmechanik ohne Geldwert. Sie sind nicht übertragbar und können weder verkauft noch getauscht werden.</p>
      <h2>5. Haftung</h2>
      <p>Für Schäden, Verluste oder Streitigkeiten, die aus der Nutzung entstehen, wird nicht gehaftet, soweit das gesetzlich zulässig ist. Die Nutzung erfolgt auf eigene Verantwortung.</p>
      <h2>6. Kontakt und Einsprüche</h2>
      <p>Bei Fragen oder wenn du eine Sperre für ungerechtfertigt hältst: <a href={env.supportUrl}>Support-Discord</a>.</p>
    </LegalPage>
  );
}
