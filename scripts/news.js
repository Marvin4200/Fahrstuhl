// Postet nach dem Deploy die Commits mit "News:" im Betreff in den News-Kanal auf dem Support-Server (Txxle Lab).
// Webhook-URL: Datei .news-webhook (nicht im Repo) oder Umgebungsvariable NEWS_WEBHOOK.
// Merkt sich den letzten geposteten Commit in .news-last; beim ersten Lauf wird nur der Stand gemerkt.
// Beispiel-Commit: "News: Neuer Befehl /mirror" -> erscheint als Punkt in der Nachricht.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const NAME = process.env.NEWS_NAME || 'Bonk';
const root = path.join(__dirname, '..');
const read = (f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8').trim() : '');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();

(async () => {
  const hook = process.env.NEWS_WEBHOOK || read('.news-webhook');
  if (!hook) return console.log('News: kein Webhook (.news-webhook), uebersprungen');
  const head = git('rev-parse', 'HEAD');
  const last = read('.news-last');
  if (!last) {
    fs.writeFileSync(path.join(root, '.news-last'), head);
    return console.log('News: Stand gemerkt, nichts gepostet');
  }
  const subjects = git('log', '--format=%s', `${last}..${head}`).split('\n').filter((s) => /^news:/i.test(s));
  if (subjects.length) {
    const lines = subjects.reverse().map((s) => `• ${s.replace(/^news:\s*/i, '')}`);
    const res = await fetch(hook, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{ title: `${NAME} Update`, description: lines.join('\n').slice(0, 4000), color: 0xff6b4a, timestamp: new Date().toISOString() }] }),
    });
    if (!res.ok) return console.log(`News: Webhook antwortete ${res.status}, nichts gemerkt`);
    console.log(`News: ${subjects.length} Punkt(e) gepostet`);
  } else console.log('News: keine Commits mit "News:", nichts zu posten');
  fs.writeFileSync(path.join(root, '.news-last'), head);
})().catch((e) => console.log('News: Fehler', e.message));
