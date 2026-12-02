<?php
// Every 15 min from hPanel cron (§8.6): resend owner emails that failed or never reported back.
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit;
}
require dirname(__DIR__) . '/bootstrap.php';
exit(\Pt\App::retryEmail());
