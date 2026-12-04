<?php
// On demand from a temporary cron job (RUNBOOK §3): one line of codes about the config, Cloudflare's
// verdict on its secret, the lead count and the last log event. Never prints a value. Delete the job after use.
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit;
}
require dirname(__DIR__) . '/bootstrap.php';
exit(\Pt\App::configCheck());
