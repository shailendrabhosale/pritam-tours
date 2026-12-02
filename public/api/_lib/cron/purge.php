<?php
// Daily at 03:30 IST from hPanel cron (§8.6): expired rate limits, old enquiries, log rotation.
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit;
}
require dirname(__DIR__) . '/bootstrap.php';
exit(\Pt\App::purge());
