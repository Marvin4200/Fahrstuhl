<?php
// Premium gibt es seit dem Umzug zu txxle.de nicht mehr -- alle Funktionen sind frei.
// Alte Links landen auf dem Portal statt auf einer toten Kaufseite.
require_once __DIR__ . '/../includes/config.php';
header('Location: ' . BASE_URL . '/pages/portal.php', true, 302);
exit;
