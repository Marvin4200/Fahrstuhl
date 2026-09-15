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
<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Fahrstuhl Bot - Der Fun-Bot der Eselbande</title>
    <style>
        :root {
            --bg: #0b0f16;
            --panel: #151b26;
            --panel-2: #1f2837;
            --line: rgba(226, 232, 240, .12);
            --text: #f8fafc;
            --muted: #a7b0bf;
            --brand: #5865f2;
            --green: #57f287;
            --amber: #f0b232;
            --coral: #ff6b6b;
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        html { scroll-behavior: smooth; }
        body {
            min-height: 100vh;
            font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            background: var(--bg);
            color: var(--text);
            line-height: 1.5;
        }
        a { color: inherit; text-decoration: none; }
        .topbar {
            position: sticky;
            top: 0;
            z-index: 10;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            min-height: 72px;
            padding: 0 5vw;
            background: rgba(11, 15, 22, .82);
            backdrop-filter: blur(18px);
            border-bottom: 1px solid var(--line);
        }
        .brand {
            display: flex;
            align-items: center;
            gap: .7rem;
            font-weight: 900;
            letter-spacing: 0;
        }
        .brand-mark {
            width: 38px;
            height: 38px;
            display: grid;
            place-items: center;
            border-radius: 8px;
            background: #5865f2;
            color: #fff;
            font-weight: 950;
            box-shadow: 0 12px 28px rgba(88, 101, 242, .35);
        }
        .nav {
            display: flex;
            align-items: center;
            gap: 1.2rem;
            color: var(--muted);
            font-weight: 700;
            font-size: .92rem;
        }
        .nav a:hover { color: var(--text); }
        .nav-invite {
            padding: .62rem .9rem;
            border: 1px solid var(--line);
            border-radius: 8px;
            color: #fff;
            background: rgba(255,255,255,.04);
        }
        .nav-cta {
            padding: .62rem .9rem;
            border: 1px solid rgba(88, 101, 242, .48);
            border-radius: 8px;
            color: #fff;
            background: rgba(88, 101, 242, .2);
        }
        .hero {
            min-height: calc(88svh - 72px);
            display: grid;
            grid-template-columns: minmax(0, .92fr) minmax(420px, 1.08fr);
            align-items: center;
            gap: 4vw;
            padding: 58px 5vw 62px;
            position: relative;
            overflow: hidden;
            background-image:
                linear-gradient(90deg, rgba(11,15,22,.96) 0%, rgba(11,15,22,.82) 38%, rgba(11,15,22,.44) 100%),
                url("<?= BASE_URL ?>/assets/img/fahrstuhl-hero.png");
            background-size: cover;
            background-position: center right;
        }
        .hero-copy { max-width: 690px; position: relative; z-index: 1; }
        .eyebrow {
            display: inline-flex;
            align-items: center;
            gap: .55rem;
            color: #dbeafe;
            font-size: .82rem;
            font-weight: 900;
            text-transform: uppercase;
            letter-spacing: .08em;
            margin-bottom: 1.1rem;
        }
        .pulse {
            width: .62rem;
            height: .62rem;
            border-radius: 99px;
            background: var(--green);
            box-shadow: 0 0 0 6px rgba(87, 242, 135, .14);
        }
        h1 {
            font-size: clamp(3.4rem, 8vw, 7.8rem);
            line-height: .88;
            letter-spacing: 0;
            margin-bottom: 1.1rem;
        }
        .hero-sub {
            max-width: 660px;
            color: #d4dae5;
            font-size: clamp(1.04rem, 1.6vw, 1.38rem);
            margin-bottom: 2rem;
        }
        .hero-proof {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: .55rem;
            margin-bottom: 1.15rem;
        }
        .proof-pill {
            display: inline-flex;
            align-items: center;
            min-height: 30px;
            padding: .28rem .62rem;
            border-radius: 999px;
            border: 1px solid var(--line);
            background: rgba(21, 27, 38, .72);
            color: #dce7f7;
            font-size: .78rem;
            font-weight: 850;
        }
        .hero-actions {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: .8rem;
            margin-bottom: 2rem;
        }
        .btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-height: 46px;
            padding: .76rem 1.05rem;
            border-radius: 8px;
            font-weight: 900;
            border: 1px solid transparent;
            transition: transform .16s ease, border-color .16s ease, background .16s ease;
        }
        .btn:hover { transform: translateY(-2px); }
        .btn-primary { background: var(--brand); color: #fff; box-shadow: 0 18px 42px rgba(88, 101, 242, .32); }
        .btn-secondary { border-color: var(--line); background: rgba(21, 27, 38, .72); color: #fff; }
        .hero-stats {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 150px));
            gap: .75rem;
        }
        .stat {
            border: 1px solid var(--line);
            background: rgba(21, 27, 38, .74);
            border-radius: 8px;
            padding: .82rem .9rem;
        }
        .stat strong { display: block; font-size: 1.45rem; line-height: 1; }
        .stat span { display: block; color: var(--muted); font-size: .76rem; font-weight: 800; text-transform: uppercase; margin-top: .36rem; }
        .hero-console {
            align-self: end;
            justify-self: end;
            width: min(100%, 520px);
            border: 1px solid var(--line);
            border-radius: 8px;
            background: rgba(15, 20, 30, .82);
            box-shadow: 0 28px 90px rgba(0,0,0,.45);
            backdrop-filter: blur(10px);
            overflow: hidden;
        }
        .console-head { display: flex; gap: .44rem; padding: .75rem; border-bottom: 1px solid var(--line); }
        .dot { width: .65rem; height: .65rem; border-radius: 99px; background: var(--coral); }
        .dot:nth-child(2) { background: var(--amber); }
        .dot:nth-child(3) { background: var(--green); }
        .console-body { padding: 1rem; display: grid; gap: .7rem; }
        .console-line {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            color: #dbeafe;
            font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            font-size: .86rem;
        }
        .console-line span { color: var(--green); }
        .trust-strip {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 1px;
            background: var(--line);
            border-top: 1px solid var(--line);
            border-bottom: 1px solid var(--line);
        }
        .trust-item {
            min-height: 112px;
            padding: 1.25rem 5vw;
            background: #0f141d;
        }
        .trust-item b { display: block; font-size: 1.02rem; margin-bottom: .35rem; }
        .trust-item span { color: var(--muted); font-size: .88rem; font-weight: 650; }
        .band {
            padding: 64px 5vw;
            border-top: 1px solid var(--line);
            background: #10151f;
        }
        .band.alt { background: #0d1119; }
        .section-head {
            display: flex;
            align-items: end;
            justify-content: space-between;
            gap: 2rem;
            margin-bottom: 1.4rem;
        }
        .section-head h2 { font-size: clamp(2rem, 4vw, 3.4rem); line-height: 1; letter-spacing: 0; }
        .section-head p { color: var(--muted); max-width: 520px; font-weight: 650; }
        .feature-grid {
            display: grid;
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: .9rem;
        }
        .feature {
            min-height: 210px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            border: 1px solid var(--line);
            border-radius: 8px;
            background: var(--panel);
            padding: 1.05rem;
        }
        .feature b {
            font-size: 1.08rem;
            display: block;
            margin-bottom: .5rem;
        }
        .feature p { color: var(--muted); font-size: .93rem; }
        .feature-tag {
            width: fit-content;
            color: #0b0f16;
            background: var(--green);
            border-radius: 999px;
            padding: .22rem .55rem;
            font-size: .68rem;
            font-weight: 950;
            text-transform: uppercase;
        }
        .feature:nth-child(2) .feature-tag { background: var(--amber); }
        .feature:nth-child(3) .feature-tag { background: #93c5fd; }
        .feature:nth-child(4) .feature-tag { background: #fda4af; }
        .plugin-grid {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: .9rem;
            margin-top: .95rem;
        }
        .plugin-card {
            position: relative;
            min-height: 178px;
            border: 1px solid var(--line);
            border-radius: 8px;
            background: linear-gradient(180deg, rgba(31,40,55,.94), rgba(17,24,39,.96));
            padding: 1rem;
            overflow: hidden;
        }
        .plugin-card::after {
            content: "";
            position: absolute;
            right: -26px;
            top: -26px;
            width: 120px;
            height: 120px;
            border-radius: 999px;
            background: rgba(88, 101, 242, .18);
        }
        .plugin-card:nth-child(2)::after { background: rgba(87, 242, 135, .14); }
        .plugin-card:nth-child(3)::after { background: rgba(240, 178, 50, .16); }
        .plugin-card:nth-child(4)::after { background: rgba(255, 107, 107, .14); }
        .plugin-card:nth-child(5)::after { background: rgba(147, 197, 253, .15); }
        .plugin-card:nth-child(6)::after { background: rgba(253, 164, 175, .14); }
        .plugin-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 1rem;
            margin-bottom: .8rem;
            position: relative;
            z-index: 1;
        }
        .plugin-icon {
            width: 42px;
            height: 42px;
            display: grid;
            place-items: center;
            border-radius: 8px;
            background: rgba(255,255,255,.08);
            color: #fff;
            font-weight: 950;
        }
        .plugin-state {
            color: var(--green);
            border: 1px solid rgba(87, 242, 135, .35);
            border-radius: 999px;
            padding: .16rem .46rem;
            font-size: .68rem;
            font-weight: 950;
            text-transform: uppercase;
        }
        .plugin-card h3 { font-size: 1.12rem; margin-bottom: .44rem; position: relative; z-index: 1; }
        .plugin-card p { color: var(--muted); font-size: .92rem; position: relative; z-index: 1; }
        .workflow {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 1rem;
        }
        .workflow-panel {
            border: 1px solid var(--line);
            border-radius: 8px;
            background: var(--panel);
            padding: 1.2rem;
        }
        .workflow-panel h3 { font-size: 1.22rem; margin-bottom: .8rem; }
        .rows { display: grid; gap: .58rem; }
        .row {
            display: grid;
            grid-template-columns: 104px 1fr auto;
            align-items: center;
            gap: .8rem;
            padding: .72rem;
            border-radius: 8px;
            background: rgba(255,255,255,.035);
            color: #dfe5ef;
        }
        .badge {
            width: fit-content;
            border: 1px solid rgba(240, 178, 50, .45);
            color: var(--amber);
            border-radius: 999px;
            padding: .18rem .5rem;
            font-size: .72rem;
            font-weight: 900;
            text-transform: uppercase;
        }
        .steps {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            gap: .9rem;
            margin-top: .95rem;
        }
        .step {
            border: 1px solid var(--line);
            border-radius: 8px;
            background: var(--panel);
            padding: 1rem;
            min-height: 170px;
        }
        .step-number {
            display: grid;
            place-items: center;
            width: 38px;
            height: 38px;
            border-radius: 8px;
            background: var(--brand);
            font-weight: 950;
            margin-bottom: .8rem;
        }
        .step h3 { font-size: 1.12rem; margin-bottom: .42rem; }
        .step p { color: var(--muted); font-size: .93rem; }
        .compare {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 1rem;
        }
        .compare-card {
            border: 1px solid var(--line);
            border-radius: 8px;
            background: var(--panel);
            padding: 1.2rem;
        }
        .compare-card h3 { margin-bottom: .75rem; }
        .check-list { display: grid; gap: .55rem; color: #dfe5ef; }
        .check-list div {
            display: flex;
            align-items: center;
            gap: .65rem;
            padding: .55rem .65rem;
            border-radius: 8px;
            background: rgba(255,255,255,.035);
        }
        .check {
            width: 22px;
            height: 22px;
            display: grid;
            place-items: center;
            border-radius: 999px;
            background: rgba(87,242,135,.16);
            color: var(--green);
            font-weight: 950;
            flex: 0 0 auto;
        }
        .final-cta {
            min-height: 360px;
            display: grid;
            place-items: center;
            text-align: center;
            background: #111827;
            border-top: 1px solid var(--line);
            padding: 64px 5vw;
        }
        .final-cta h2 { font-size: clamp(2.3rem, 5vw, 4.8rem); line-height: .96; margin-bottom: 1rem; }
        .final-cta p { color: var(--muted); max-width: 680px; margin: 0 auto 1.5rem; font-size: 1.08rem; }
        footer {
            display: flex;
            justify-content: space-between;
            gap: 1rem;
            flex-wrap: wrap;
            padding: 1.2rem 5vw;
            color: var(--muted);
            background: #0b0f16;
            border-top: 1px solid var(--line);
            font-size: .88rem;
        }
        footer a { color: #dbeafe; margin-left: 1rem; }
        @media (max-width: 980px) {
            .nav a:not(.nav-cta) { display: none; }
            .hero {
                grid-template-columns: 1fr;
                background-position: 62% center;
                padding-top: 44px;
            }
            .hero-console { justify-self: start; }
            .feature-grid, .plugin-grid, .workflow, .compare, .trust-strip, .steps { grid-template-columns: 1fr 1fr; }
        }
        @media (max-width: 640px) {
            .topbar { padding: 0 1rem; }
            .hero, .band, .final-cta { padding-left: 1rem; padding-right: 1rem; }
            .hero-stats { grid-template-columns: 1fr; }
            .feature-grid, .plugin-grid, .workflow, .compare, .trust-strip, .steps { grid-template-columns: 1fr; }
            .section-head { display: block; }
            .section-head p { margin-top: .8rem; }
            .row { grid-template-columns: 1fr; }
            footer a { margin-left: 0; margin-right: 1rem; }
        }
    </style>
</head>
<body>
    <header class="topbar">
        <a class="brand" href="<?= BASE_URL ?>/index.php" aria-label="Fahrstuhl Bot Startseite">
            <span class="brand-mark">F</span>
            <span>Fahrstuhl Bot</span>
        </a>
        <nav class="nav" aria-label="Hauptnavigation">
            <a href="#features">Features</a>
            <a href="#plugins">Highlights</a>
            <a href="#dashboard">Dashboard</a>
            <a href="<?= BASE_URL ?>/pages/stats.php">Statistiken</a>
            <a href="<?= esc($inviteUrl) ?>" class="nav-invite">Bot hinzufügen</a>
            <a href="<?= esc($authUrl) ?>" class="nav-cta">Login</a>
        </nav>
    </header>

    <main>
        <section class="hero">
            <div class="hero-copy">
                <div class="eyebrow"><span class="pulse"></span> Der Fun-Bot der Eselbande</div>
                <h1>Fahrstuhl Bot</h1>
                <p class="hero-sub">Troll-Effekte wie Elevator und Ghost, eine eigene Shield-Wirtschaft und tägliche Rewards — alles bequem im Web-Dashboard einstellbar, ganz ohne Befehle auswendig zu lernen.</p>
                <div class="hero-proof">
                    <span class="proof-pill">Elevator & Ghost</span>
                    <span class="proof-pill">Shields</span>
                    <span class="proof-pill">Tägliche Rewards</span>
                    <span class="proof-pill">Premium-Trolling</span>
                </div>
                <div class="hero-actions">
                    <a class="btn btn-primary" href="<?= esc($authUrl) ?>">Mit Discord einloggen</a>
                    <a class="btn btn-secondary" href="<?= esc($inviteUrl) ?>">Zum Server hinzufügen</a>
                    <a class="btn btn-secondary" href="<?= esc($supportUrl) ?>">Support-Server</a>
                </div>
                <div class="hero-stats" aria-label="Live-Bot-Statistiken">
                    <div class="stat"><strong><?= formatNum($servers) ?></strong><span>Server</span></div>
                    <div class="stat"><strong><?= formatNum($users) ?></strong><span>Nutzer</span></div>
                    <div class="stat"><strong>/<?= esc($topCommand) ?></strong><span>Top-Befehl</span></div>
                </div>
            </div>
            <aside class="hero-console" aria-label="Live-Vorschau">
                <div class="console-head"><span class="dot"></span><span class="dot"></span><span class="dot"></span></div>
                <div class="console-body">
                    <div class="console-line">elevator.trigger <span>ready</span></div>
                    <div class="console-line">shield.economy <span>active</span></div>
                    <div class="console-line">reward.claim <span>synced</span></div>
                    <div class="console-line">commands.used <span><?= formatNum($commandsUsed) ?></span></div>
                </div>
            </aside>
        </section>

        <section class="trust-strip" aria-label="Fahrstuhl Staerken">
            <div class="trust-item"><b>Sofort startklar</b><span>Kein kompliziertes Setup — einfach einladen und loslegen.</span></div>
            <div class="trust-item"><b>Für Trolle gemacht</b><span>Elevator, Ghost, Mirror & Co. sorgen für Chaos mit Stil.</span></div>
            <div class="trust-item"><b>Eigene Wirtschaft</b><span>Shields verdienen, ausgeben und die Rangliste erklimmen.</span></div>
            <div class="trust-item"><b>Alles live steuerbar</b><span>Cooldowns, Farben und Ziele direkt im Dashboard einstellen.</span></div>
        </section>

        <section class="band" id="features">
            <div class="section-head">
                <h2>Alles für ordentliches Chaos.</h2>
                <p>Fahrstuhl dreht sich um eine Sache: deinen Server nie langweilig werden lassen — mit Troll-Effekten, einer eigenen Wirtschaft und Belohnungen fürs Dabeisein.</p>
            </div>
            <div class="feature-grid">
                <article class="feature">
                    <div><b>Troll-Effekte</b><p>Elevator, Ghost, Mirror, Mute und Deafen — einzeln oder als Preset kombiniert, direkt gegen ein Mitglied deiner Wahl.</p></div>
                    <span class="feature-tag">Fun</span>
                </article>
                <article class="feature">
                    <div><b>Shield-Wirtschaft</b><p>Shields verdienen, gegen andere einsetzen und in der Server-Rangliste aufsteigen.</p></div>
                    <span class="feature-tag">Wirtschaft</span>
                </article>
                <article class="feature">
                    <div><b>Rewards</b><p>Tägliche, Voice- und Promo-Claims bringen kontinuierlich neue Shields — einfach per Befehl abholen.</p></div>
                    <span class="feature-tag">Belohnung</span>
                </article>
                <article class="feature">
                    <div><b>Live-Dashboard</b><p>Server auswählen, Cooldowns und Ziele einstellen, Bot-Status im Blick — ganz ohne Befehls-Spam im Chat.</p></div>
                    <span class="feature-tag">Kontrolle</span>
                </article>
            </div>
        </section>

        <section class="band alt" id="plugins">
            <div class="section-head">
                <h2>Fahrstuhls Kern-Features.</h2>
                <p>Wenige Systeme, dafür richtig ausgearbeitet — Fahrstuhl bleibt bewusst der Bot fürs Troll-Erlebnis, nicht der zehnte Allround-Bot.</p>
            </div>
            <div class="plugin-grid">
                <article class="plugin-card">
                    <div class="plugin-top"><span class="plugin-icon">E</span><span class="plugin-state">Klassiker</span></div>
                    <h3>Elevator & Ghost</h3>
                    <p>Die bekanntesten Troll-Effekte — ein Mitglied scheinbar in einen Fahrstuhl schicken oder unsichtbar mithören lassen.</p>
                </article>
                <article class="plugin-card">
                    <div class="plugin-top"><span class="plugin-icon">M</span><span class="plugin-state">Vielseitig</span></div>
                    <h3>Mirror, Mute & Deafen</h3>
                    <p>Weitere Voice-Effekte für noch mehr Verwirrung im Sprachkanal.</p>
                </article>
                <article class="plugin-card">
                    <div class="plugin-top"><span class="plugin-icon">P</span><span class="plugin-state">Schnell</span></div>
                    <h3>Presets</h3>
                    <p>Mehrere Effekte als eine gespeicherte Kombination auf Knopfdruck auslösen.</p>
                </article>
                <article class="plugin-card">
                    <div class="plugin-top"><span class="plugin-icon">S</span><span class="plugin-state">Aktiv</span></div>
                    <h3>Shields</h3>
                    <p>Die Währung der Eselbande — verdienen, einsetzen, in der Rangliste aufsteigen.</p>
                </article>
                <article class="plugin-card">
                    <div class="plugin-top"><span class="plugin-icon">R</span><span class="plugin-state">Täglich</span></div>
                    <h3>Rewards</h3>
                    <p>Daily-, Voice- und Promo-Claims sorgen für stetigen Nachschub an Shields.</p>
                </article>
                <article class="plugin-card">
                    <div class="plugin-top"><span class="plugin-icon">F</span><span class="plugin-state">Premium</span></div>
                    <h3>Fahrstuhl Premium</h3>
                    <p>Schnellere Cooldowns, eigene Trollnachricht und -farbe sowie mehr mögliche Ziele.</p>
                </article>
            </div>
        </section>

        <section class="band" id="dashboard">
            <div class="section-head">
                <h2>Alles auf einen Blick steuern.</h2>
                <p>Einloggen, deinen Server auswählen, Cooldowns und Ziele einstellen — den Rest übernimmt der Bot.</p>
            </div>
            <div class="workflow">
                <div class="workflow-panel">
                    <h3>Fun-Module</h3>
                    <div class="rows">
                        <div class="row"><span class="badge">Aktiv</span><strong>Troll-Effekte</strong><span>Elevator, Ghost & Co.</span></div>
                        <div class="row"><span class="badge">Aktiv</span><strong>Shields</strong><span>Wirtschaft läuft</span></div>
                        <div class="row"><span class="badge">Bereit</span><strong>Rewards</strong><span>Daily, Voice, Promo</span></div>
                        <div class="row"><span class="badge">Premium</span><strong>Trollnachricht & -farbe</strong><span>Individualisierbar</span></div>
                    </div>
                </div>
                <div class="workflow-panel">
                    <h3>Betrieb</h3>
                    <div class="rows">
                        <div class="row"><span class="badge">Presets</span><strong>Effekt-Kombos</strong><span>Auf Knopfdruck</span></div>
                        <div class="row"><span class="badge">Ziele</span><strong>Wer trollbar ist</strong><span>Frei einstellbar</span></div>
                        <div class="row"><span class="badge">Cooldowns</span><strong>Premium schneller</strong><span>Konfigurierbar</span></div>
                        <div class="row"><span class="badge">Health</span><strong>Bot-Status</strong><span>Live</span></div>
                    </div>
                </div>
            </div>
        </section>

        <section class="band alt">
            <div class="section-head">
                <h2>In wenigen Minuten startklar.</h2>
                <p>Einladen, einloggen, loslegen — Fahrstuhl übernimmt den Rest.</p>
            </div>
            <div class="steps">
                <article class="step"><span class="step-number">1</span><h3>Fahrstuhl hinzufügen</h3><p>Den Bot mit den nötigen Berechtigungen und Slash-Commands einladen.</p></article>
                <article class="step"><span class="step-number">2</span><h3>Server auswählen</h3><p>Mit Discord einloggen und den Server einmal im Dashboard-Portal auswählen.</p></article>
                <article class="step"><span class="step-number">3</span><h3>Loslegen</h3><p>Troll-Ziele festlegen, Cooldowns einstellen und die ersten Shields verdienen.</p></article>
            </div>
        </section>

        <section class="band">
            <div class="section-head">
                <h2>Warum Server-Owner Fahrstuhl lieben.</h2>
                <p>Kein Allround-Bot, der alles ein bisschen macht — sondern einer, der Troll-Erlebnis und Community-Wirtschaft richtig gut macht.</p>
            </div>
            <div class="compare">
                <div class="compare-card">
                    <h3>Für Admins</h3>
                    <div class="check-list">
                        <div><span class="check">✓</span><span>Ein Dashboard für alle Einstellungen und den Bot-Status.</span></div>
                        <div><span class="check">✓</span><span>Serverauswahl bleibt über alle Seiten hinweg erhalten.</span></div>
                        <div><span class="check">✓</span><span>Troll-Ziele und Cooldowns sofort einsehbar und anpassbar.</span></div>
                    </div>
                </div>
                <div class="compare-card">
                    <h3>Für die Community</h3>
                    <div class="check-list">
                        <div><span class="check">✓</span><span>Elevator, Ghost & Co. sorgen für Gesprächsstoff im Server.</span></div>
                        <div><span class="check">✓</span><span>Shields und Rewards machen Aktivität spürbar wertvoll.</span></div>
                        <div><span class="check">✓</span><span>Premium schaltet schnellere Cooldowns und mehr Individualisierung frei.</span></div>
                    </div>
                </div>
            </div>
        </section>

        <section class="final-cta">
            <div>
                <h2>Bring Chaos in deinen Server.</h2>
                <p>Mit Discord verbinden, deinen Server auswählen und Fahrstuhl zur Kommandozentrale für euren Trollspaß machen.</p>
                <div class="hero-actions" style="justify-content:center;margin-bottom:0;">
                    <a class="btn btn-primary" href="<?= esc($authUrl) ?>">Dashboard öffnen</a>
                    <a class="btn btn-secondary" href="<?= BASE_URL ?>/pages/botinfo.php">Bot-Infos</a>
                </div>
            </div>
        </section>
    </main>

    <footer>
        <span>Fahrstuhl Bot © 2026</span>
        <span>
            <a href="https://eselbande.com/privacy/">Datenschutz</a>
            <a href="https://eselbande.com/terms/">Nutzungsbedingungen</a>
            <a href="<?= BASE_URL ?>/pages/stats.php">Öffentliche Statistiken</a>
        </span>
    </footer>
</body>
</html>
