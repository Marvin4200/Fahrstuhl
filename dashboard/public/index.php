<?php
// No session_start() here: config.php starts the session centrally and sets
// session.save_path first. Starting it beforehand pinned the login page to
// PHP's default save path while every other page used the configured one —
// two separate session stores, so a successful login was invisible
// everywhere else and bounced between index.php and /ui/ forever.
require_once __DIR__ . '/includes/config.php';

$discord_client_id = getenv('DISCORD_CLIENT_ID') ?: '1487187616674611321';
$discord_client_secret = getenv('DISCORD_CLIENT_SECRET') ?: '';
$discord_redirect_uri = getenv('DISCORD_REDIRECT_URI') ?: 'http://62.157.1.28';
// Only fall back to auto-detecting host for local development (LAN IPs).
// In production, DISCORD_REDIRECT_URI from .env must always be used.
if (!getenv('DISCORD_REDIRECT_URI') && isset($_SERVER['HTTP_HOST']) && !str_contains($_SERVER['HTTP_HOST'], '192.168')) {
    $discord_redirect_uri = 'http://' . $_SERVER['HTTP_HOST'];
}

if (isset($_SESSION['user']) && isset($_GET['refresh_guilds'])) {
    unset($_SESSION['user'], $_SESSION['user_guilds']);
    $_SESSION['oauth_state'] = bin2hex(random_bytes(32));
    $authUrl = 'https://discord.com/api/oauth2/authorize?' . http_build_query([
        'client_id' => $discord_client_id,
        'redirect_uri' => $discord_redirect_uri,
        'response_type' => 'code',
        'scope' => 'identify guilds',
        'state' => $_SESSION['oauth_state'],
    ]);
    header('Location: ' . $authUrl);
    exit();
}

if (isset($_SESSION['user'])) {
    header('Location: ' . BASE_URL . (isAdmin() ? '/ui/' : '/pages/portal.php'));
    exit();
}

if (empty($_SESSION['oauth_state'])) {
    $_SESSION['oauth_state'] = bin2hex(random_bytes(32));
}

if (isset($_GET['logout'])) {
    session_destroy();
    header('Location: ' . BASE_URL . '/index.php');
    exit();
}

// Handle OAuth Callback
if (isset($_GET['code'])) {
    if (empty($_GET['state']) || !hash_equals($_SESSION['oauth_state'] ?? '', $_GET['state'])) {
        http_response_code(400);
        die('Invalid OAuth state');
    }

    $code = $_GET['code'];
    
    $ch = curl_init('https://discord.com/api/oauth2/token');
    curl_setopt($ch, CURLOPT_POST, true);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query([
        'client_id' => $discord_client_id,
        'client_secret' => $discord_client_secret,
        'grant_type' => 'authorization_code',
        'code' => $code,
        'redirect_uri' => $discord_redirect_uri
    ]));
    curl_setopt($ch, CURLOPT_HTTPHEADER, ['Content-Type: application/x-www-form-urlencoded']);
    
    $response = curl_exec($ch);
    curl_close($ch);
    
    $token_data = json_decode($response, true);
    
    if (isset($token_data['access_token'])) {
        $ch = curl_init('https://discord.com/api/users/@me');
        curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
        curl_setopt($ch, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $token_data['access_token']]);
        
        $user_response = curl_exec($ch);
        curl_close($ch);
        
        $user_data = json_decode($user_response, true);
        
        if (isset($user_data['id'])) {
            session_regenerate_id(true);
            $_SESSION['oauth_state'] = bin2hex(random_bytes(32));
            $_SESSION['user'] = [
                'id' => $user_data['id'],
                'username' => $user_data['username'],
                'avatar' => $user_data['avatar'],
                'discriminator' => $user_data['discriminator'] ?? '0'
            ];
            $_SESSION['discord_access_token'] = $token_data['access_token'];
            $_SESSION['discord_access_token_expires_at'] = time() + (int)($token_data['expires_in'] ?? 604800);
            $_SESSION['last_activity'] = time();

            // Fetch user's guilds for server admin checks
            $ch2 = curl_init('https://discord.com/api/users/@me/guilds');
            curl_setopt($ch2, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($ch2, CURLOPT_HTTPHEADER, ['Authorization: Bearer ' . $token_data['access_token']]);
            $guilds_response = curl_exec($ch2);
            curl_close($ch2);
            $guilds_data = json_decode($guilds_response, true);
            $_SESSION['user_guilds'] = is_array($guilds_data) ? $guilds_data : [];
            $_SESSION['user_guilds_fetched_at'] = time();

            header('Location: ' . BASE_URL . (isAdmin() ? '/ui/' : '/pages/portal.php'));
            exit();
        } else {
            http_response_code(502);
            die('Discord user lookup failed');
        }
    } else {
        http_response_code(502);
        die('Discord token exchange failed');
    }
}

function firstPositiveNumber(...$values) {
    foreach ($values as $value) {
        $number = (int)($value ?? 0);
        if ($number > 0) return $number;
    }
    return 0;
}

$statsRaw = getAPI('/stats', 4);
$stats = $statsRaw['data'] ?? $statsRaw['stats'] ?? [];
$systemRaw = getAPI('/system/status', 4);
$system = $systemRaw['data'] ?? [];
$healthRaw = getAPI('/health', 4);
$health = $healthRaw['data'] ?? [];
$servers = firstPositiveNumber(
    $stats['guilds'] ?? null,
    $system['bot']['guilds'] ?? null,
    $health['guilds'] ?? null
);
$users = firstPositiveNumber(
    $stats['totalUsers'] ?? null,
    $stats['users'] ?? null,
    $stats['totalMembers'] ?? null,
    $system['bot']['totalMembers'] ?? null,
    $system['bot']['cachedUsers'] ?? null
);
$commandsUsed = firstPositiveNumber(
    $stats['commands'] ?? null,
    $stats['totalCommands'] ?? null,
    $stats['totalExecutions'] ?? null,
    $system['analytics']['totalExecutions'] ?? null,
    $stats['totalTrolls'] ?? null
);
$topCommand = $stats['topCommand'] ?? $stats['top_command'] ?? $system['analytics']['topCommand'] ?? 'elevator';
$authUrl = 'https://discord.com/api/oauth2/authorize?' . http_build_query([
    'client_id' => $discord_client_id,
    'redirect_uri' => $discord_redirect_uri,
    'response_type' => 'code',
    'scope' => 'identify guilds',
    'state' => $_SESSION['oauth_state'],
]);
$inviteUrl = 'https://discord.com/oauth2/authorize?' . http_build_query([
    'client_id' => $discord_client_id,
    'permissions' => '1654096264208',
    'scope' => 'bot applications.commands',
]);
$supportUrl = 'https://discord.gg/zfzDHKcWDx';
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fahrstuhl – Discord-Fun-Bot · txxle.de</title>
<meta name="description" content="Fahrstuhl ist ein Discord-Bot für Voice-Trolls wie Elevator und Ghost, mit Shields, Rewards und Web-Dashboard. Ein Projekt von txxle.de.">
<meta name="theme-color" content="#070a12">
<link rel="icon" type="image/svg+xml" href="<?= BASE_URL ?>/assets/img/favicon.svg">
<script>
try{var th=localStorage.getItem('txxle-theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark');document.documentElement.dataset.theme=th}catch(e){document.documentElement.dataset.theme='dark'}
</script>
<style>
:root{--bg:#070a12;--card:#0f1524;--card2:#142048;--line:#1e2a45;--text:#eaf0fb;--muted:#8d9ab5;--blue:#4a7df2;--blue2:#2f5fd6;--green:#34d399;--star:#cfe0ff;--glow:#4a7df224;--orb:.55;color-scheme:dark}
:root[data-theme=light]{--bg:#f3f6fc;--card:#ffffff;--card2:#e8efff;--line:#d5dded;--text:#0f172a;--muted:#55627c;--star:#3d63d1;--glow:#4a7df21c;--orb:.22;color-scheme:light}
*{box-sizing:border-box;margin:0}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--text);font:16px/1.55 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;min-height:100vh;overflow-x:hidden;position:relative;transition:background .3s,color .3s}
#stars{position:fixed;inset:0;width:100%;height:100%;pointer-events:none}
.orb{position:fixed;border-radius:50%;filter:blur(90px);opacity:var(--orb);pointer-events:none;animation:float 16s ease-in-out infinite}
.orb.a{width:520px;height:520px;background:#2f5fd6;top:-180px;left:-120px}
.orb.b{width:440px;height:440px;background:#7c3aed;top:120px;right:-140px;animation-delay:-6s}
.orb.c{width:360px;height:360px;background:#0ea5e9;bottom:-160px;left:35%;animation-delay:-11s}
@keyframes float{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(40px,30px) scale(1.12)}}
.top{position:fixed;top:0;left:0;right:0;z-index:5;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 18px;background:color-mix(in srgb,var(--bg) 70%,transparent);backdrop-filter:blur(10px);border-bottom:1px solid color-mix(in srgb,var(--line) 60%,transparent)}
.crumb{display:flex;align-items:center;gap:8px;font-weight:700;text-decoration:none;color:var(--text)}
.crumb a{color:var(--muted);text-decoration:none;font-weight:600}
.crumb a:hover{color:var(--text)}
.crumb .sep{color:var(--muted);opacity:.6}
.top nav{display:flex;align-items:center;gap:8px}
.tool{width:40px;height:40px;border-radius:12px;border:1px solid var(--line);background:color-mix(in srgb,var(--card) 80%,transparent);color:var(--text);cursor:pointer;font-size:1.05rem;display:grid;place-items:center;transition:transform .15s,border-color .15s}
.tool:hover{transform:translateY(-2px);border-color:var(--blue)}
main{position:relative;max-width:1040px;margin:0 auto;padding:120px 20px 40px}
header.hero{text-align:center;margin-bottom:56px}
.logo{width:84px;height:84px;border-radius:22px;display:inline-grid;place-items:center;font-size:2.6rem;background:linear-gradient(135deg,var(--card2),var(--card));box-shadow:0 10px 60px #4a7df270,0 0 0 1px #ffffff18;animation:pop .8s cubic-bezier(.2,.9,.3,1.2) both}
.chips{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:26px;animation:rise .7s .1s both}
.chip{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border:1px solid var(--line);border-radius:999px;background:color-mix(in srgb,var(--card) 70%,transparent);backdrop-filter:blur(8px);color:var(--muted);font-size:.85rem}
.chip b{color:var(--text)}
.dot{width:8px;height:8px;border-radius:50%;background:var(--green);flex:none;animation:pulse 2s infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 #34d39980}70%{box-shadow:0 0 0 9px #34d39900}100%{box-shadow:0 0 0 0 #34d39900}}
h1{font-size:clamp(2.6rem,8vw,4.6rem);line-height:1.05;margin-top:22px;letter-spacing:-.035em;font-weight:800;animation:rise .7s .15s both}
h1 span{background:linear-gradient(120deg,#7aa2ff 0%,#a78bfa 50%,#38bdf8 100%);background-size:200% auto;-webkit-background-clip:text;background-clip:text;color:transparent;animation:shine 6s linear infinite}
@keyframes shine{to{background-position:200% center}}
.sub{color:var(--muted);margin:16px auto 0;font-size:1.15rem;max-width:58ch;animation:rise .7s .25s both}
.cta{display:flex;flex-wrap:wrap;gap:12px;justify-content:center;margin-top:28px;animation:rise .7s .3s both}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:11px 18px;border-radius:12px;background:linear-gradient(135deg,var(--blue),var(--blue2));color:#fff;text-decoration:none;font-weight:600;box-shadow:0 6px 20px -6px #4a7df2aa;transition:filter .15s}
.btn::after{content:"→";transition:transform .15s}
.btn:hover{filter:brightness(1.12)}.btn:hover::after{transform:translateX(4px)}
.btn.alt{background:transparent;border:1px solid var(--line);color:var(--text);box-shadow:none}
.btn.alt::after{content:none}
.btn.sm{padding:8px 14px;font-size:.9rem}
.grid{display:grid;gap:18px;grid-template-columns:repeat(auto-fit,minmax(240px,1fr))}
.card{--mx:50%;--my:0%;position:relative;overflow:hidden;background:var(--card);border:1px solid var(--line);border-radius:20px;padding:24px;display:flex;flex-direction:column;gap:10px;transition:transform .15s ease-out,border-color .2s,box-shadow .2s,background .3s}
.card::before{content:"";position:absolute;inset:0;background:radial-gradient(360px circle at var(--mx) var(--my),var(--glow),transparent 70%);opacity:0;transition:opacity .25s;pointer-events:none}
.card:hover{border-color:#4a7df2aa;box-shadow:0 18px 50px -18px #4a7df266;transform:translateY(-3px)}
.card:hover::before{opacity:1}
.card i{font-style:normal;font-size:1.6rem}
.tag{font-size:.72rem;color:var(--blue);text-transform:uppercase;letter-spacing:.1em;font-weight:700}
.card h3{font-size:1.2rem;letter-spacing:-.01em}
.card p{color:var(--muted);font-size:.95rem}
section.block{margin-top:84px}
section.block h2{font-size:1.7rem;letter-spacing:-.02em;margin-bottom:8px}
section.block>p.lead{color:var(--muted);max-width:60ch;margin-bottom:26px}
.rv{opacity:0;transform:translateY(26px);transition:opacity .7s,transform .7s}
.rv.in{opacity:1;transform:none}
.nums{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(170px,1fr))}
.num{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px;text-align:center}
.num b{display:block;font-size:2.2rem;letter-spacing:-.03em;background:linear-gradient(120deg,#7aa2ff,#a78bfa);-webkit-background-clip:text;background-clip:text;color:transparent;word-break:break-word}
.num span{color:var(--muted);font-size:.85rem}
.steps{display:grid;gap:14px;grid-template-columns:repeat(auto-fit,minmax(230px,1fr))}
.step{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:20px}
.step b{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,var(--blue),var(--blue2));color:#fff;font-size:.9rem}
.step h3{margin:10px 0 4px;font-size:1.05rem}
.step p{color:var(--muted);font-size:.92rem}
.note{margin-top:18px;color:var(--muted);font-size:.92rem;border:1px dashed var(--line);border-radius:12px;padding:12px 14px}
footer{text-align:center;color:var(--muted);font-size:.85rem;margin-top:84px;padding-bottom:24px;display:flex;flex-wrap:wrap;gap:8px 18px;justify-content:center}
footer a{color:var(--muted)}
footer a:hover{color:var(--text)}
@keyframes rise{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes pop{from{opacity:0;transform:scale(.7) rotate(-8deg)}to{opacity:1;transform:none}}
@media (max-width:640px){.top .hide-sm{display:none}main{padding-top:100px}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.rv{opacity:1;transform:none}}
</style>
</head>
<body>
<canvas id="stars"></canvas>
<div class="orb a"></div><div class="orb b"></div><div class="orb c"></div>

<div class="top">
  <div class="crumb"><a href="/">txxle.de</a><span class="sep">/</span><span>Fahrstuhl</span></div>
  <nav>
    <a class="btn alt sm hide-sm" href="<?= BASE_URL ?>/pages/stats.php">Statistiken</a>
    <a class="btn sm" href="<?= esc($authUrl) ?>">Login</a>
    <button class="tool" id="thm" aria-label="Hell oder dunkel" title="Hell / Dunkel">🌙</button>
  </nav>
</div>

<main>
<header class="hero">
  <div class="logo" aria-hidden="true">🛗</div>
  <div class="chips">
    <span class="chip"><span class="dot"></span><span>Online auf <b><?= formatNum($servers) ?></b> Servern</span></span>
    <span class="chip">Top-Befehl: <b>/<?= esc($topCommand) ?></b></span>
  </div>
  <h1><span>Fahrstuhl</span></h1>
  <p class="sub">Der Discord-Bot für Chaos im Sprachkanal: Elevator, Ghost, Mirror und mehr, dazu Shields zum Schutz und ein Dashboard im Browser. Komplett kostenlos.</p>
  <div class="cta">
    <a class="btn" href="<?= esc($inviteUrl) ?>">Zum Server hinzufügen</a>
    <a class="btn alt" href="<?= esc($authUrl) ?>">Mit Discord einloggen</a>
  </div>
</header>

<section class="grid">
  <article class="card"><i>🚀</i><span class="tag">Klassiker</span><h3>Elevator</h3><p>Schickt jemanden zufällig durch die Sprachkanäle, gegen bis zu drei Leute gleichzeitig.</p></article>
  <article class="card"><i>👻</i><span class="tag">Voice-Troll</span><h3>Ghost, Mute & Deafen</h3><p>Zeitgesteuerte Effekte, die bis zu zehn Minuten für Verwirrung sorgen.</p></article>
  <article class="card"><i>🪞</i><span class="tag">Kombos</span><h3>Mirror & Presets</h3><p>Namen spiegeln oder mehrere Effekte als Preset auf einmal auslösen.</p></article>
  <article class="card"><i>🛡️</i><span class="tag">Schutz</span><h3>Shields</h3><p>Mit <code>/claim</code> regelmäßig Shields holen und sich mit <code>/shield</code> vor Trolls schützen.</p></article>
  <article class="card"><i>🎨</i><span class="tag">Anpassen</span><h3>Eigene Nachricht & Farbe</h3><p>Troll-Nachricht und Embed-Farbe selbst festlegen. Früher Premium, jetzt für alle.</p></article>
  <article class="card"><i>🌐</i><span class="tag">Dashboard</span><h3>Alles im Browser</h3><p>Server auswählen, Module schalten und Statistiken ansehen, ohne Befehle im Chat.</p></article>
</section>

<section class="block rv">
  <h2>In Zahlen</h2>
  <p class="lead">Live aus dem Bot, nichts davon ist geschätzt.</p>
  <div class="nums">
    <div class="num"><b><?= formatNum($servers) ?></b><span>Server</span></div>
    <div class="num"><b><?= formatNum($users) ?></b><span>Nutzer erreicht</span></div>
    <div class="num"><b><?= formatNum($commandsUsed) ?></b><span>Befehle ausgeführt</span></div>
  </div>
</section>

<section class="block rv">
  <h2>In drei Schritten startklar</h2>
  <p class="lead">Einladen, einloggen, loslegen.</p>
  <div class="steps">
    <div class="step"><b>1</b><h3>Bot hinzufügen</h3><p>Fahrstuhl mit den nötigen Rechten auf deinen Server einladen.</p></div>
    <div class="step"><b>2</b><h3>Server wählen</h3><p>Mit Discord einloggen und den Server im Dashboard auswählen.</p></div>
    <div class="step"><b>3</b><h3>Chaos starten</h3><p>Im Sprachkanal <code>/elevator @user</code> ausprobieren.</p></div>
  </div>
  <p class="note">Die Spaß-Befehle sind für Runden gedacht, in denen alle einverstanden sind. Wer nicht getrollt werden will, schützt sich mit einem Shield.</p>
</section>

<footer>
  <span>Fahrstuhl · ein Projekt von <a href="/">txxle.de</a></span>
  <a href="<?= BASE_URL ?>/pages/privacy.php">Datenschutz</a>
  <a href="<?= BASE_URL ?>/pages/terms.php">Nutzungsbedingungen</a>
  <a href="<?= esc($supportUrl) ?>">Support-Server</a>
</footer>
</main>

<script>
(function(){
var reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
var root=document.documentElement,thm=document.getElementById('thm');
function paint(){thm.textContent=root.dataset.theme==='light'?'☀️':'🌙';document.querySelector('meta[name=theme-color]').content=root.dataset.theme==='light'?'#f3f6fc':'#070a12';starColor=getComputedStyle(root).getPropertyValue('--star').trim()||starColor}
var starColor='#cfe0ff';
paint();
thm.addEventListener('click',function(){root.dataset.theme=root.dataset.theme==='light'?'dark':'light';try{localStorage.setItem('txxle-theme',root.dataset.theme)}catch(e){}paint()});

document.querySelectorAll('.card').forEach(function(c){
  c.addEventListener('pointermove',function(e){var r=c.getBoundingClientRect();c.style.setProperty('--mx',(e.clientX-r.left)+'px');c.style.setProperty('--my',(e.clientY-r.top)+'px')});
});

if('IntersectionObserver' in window&&!reduce){
  var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{threshold:.15});
  document.querySelectorAll('.rv').forEach(function(el){io.observe(el)});
}else{document.querySelectorAll('.rv').forEach(function(el){el.classList.add('in')})}

var cv=document.getElementById('stars'),ctx=cv.getContext('2d'),W,H,stars=[];
function size(){var d=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*d;cv.height=H*d;ctx.setTransform(d,0,0,d,0,0);var n=Math.round(Math.min(220,W*H/7000));while(stars.length<n)stars.push({x:Math.random()*W,y:Math.random()*H,vx:(Math.random()-.5)*.2,vy:(Math.random()-.5)*.2,r:Math.random()*1.3+.4,t:Math.random()*6.28});stars.length=n}
addEventListener('resize',size);size();
function frame(){
  ctx.clearRect(0,0,W,H);
  for(var i=0;i<stars.length;i++){var p=stars[i];p.x=(p.x+p.vx+W)%W;p.y=(p.y+p.vy+H)%H;p.t+=.02;ctx.globalAlpha=.55+Math.sin(p.t)*.35;ctx.fillStyle=starColor;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,6.283);ctx.fill()}
  ctx.globalAlpha=1;
  if(!reduce&&!document.hidden)requestAnimationFrame(frame);
}
frame();
document.addEventListener('visibilitychange',function(){if(!document.hidden&&!reduce)requestAnimationFrame(frame)});
})();
</script>
</body>
</html>
