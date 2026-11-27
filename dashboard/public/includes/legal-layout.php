<?php
// Gemeinsames Layout fuer die oeffentlichen Rechtstexte (Datenschutz, Nutzungsbedingungen)
// im Stil von txxle.de. Erwartet $legalTitle und $legalUpdated vor dem Einbinden.
require_once __DIR__ . '/config.php';
?>
<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= esc($legalTitle) ?> – Fahrstuhl · txxle.de</title>
<link rel="icon" type="image/svg+xml" href="<?= BASE_URL ?>/assets/img/favicon.svg">
<script>try{document.documentElement.dataset.theme=localStorage.getItem('txxle-theme')||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}catch(e){document.documentElement.dataset.theme='dark'}</script>
<style>
:root{--bg:#070a12;--card:#0f1524;--line:#1e2a45;--text:#eaf0fb;--muted:#8d9ab5;--blue:#4a7df2;color-scheme:dark}
:root[data-theme=light]{--bg:#f3f6fc;--card:#ffffff;--line:#d5dded;--text:#0f172a;--muted:#55627c;color-scheme:light}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.65 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.wrap{max-width:760px;margin:0 auto;padding:40px 20px 80px}
.crumb{display:flex;gap:8px;font-weight:600;margin-bottom:28px}
.crumb a{color:var(--muted);text-decoration:none}.crumb a:hover{color:var(--text)}
h1{font-size:2.2rem;letter-spacing:-.03em;margin:0}
.meta{color:var(--muted);font-size:.9rem;margin:6px 0 28px}
h2{font-size:1.2rem;margin:34px 0 8px}
h3{font-size:1rem;margin:20px 0 6px}
p,li{color:var(--muted)}
strong{color:var(--text)}
a{color:var(--blue)}
ul{padding-left:20px}
.note{background:var(--card);border:1px solid var(--line);border-left:3px solid var(--blue);border-radius:10px;padding:14px 16px;margin:18px 0}
table{width:100%;border-collapse:collapse;margin:12px 0;font-size:.93rem}
th,td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--text)}td{color:var(--muted)}
code{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:1px 6px;font-size:.88em}
</style>
</head>
<body>
<div class="wrap">
<div class="crumb"><a href="/">txxle.de</a><span>/</span><a href="<?= BASE_URL ?>/">Fahrstuhl</a><span>/</span><span><?= esc($legalTitle) ?></span></div>
<h1><?= esc($legalTitle) ?></h1>
<p class="meta">Stand: <?= esc($legalUpdated) ?></p>
