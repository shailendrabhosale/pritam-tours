<?php
// Shared start-up for the public entry points and cron scripts (§8.1). Library files exit unless PT_APP is
// defined, so none of them does anything when requested directly (with the deny-all .htaccess on top).
declare(strict_types=1);

define('PT_APP', true);

ini_set('display_errors', '0');
ini_set('log_errors', '1');
date_default_timezone_set('UTC');

// Vendor (PHPMailer). Production: CI installs --no-dev into _lib/vendor. Local Docker and CI tests point
// PT_AUTOLOAD at the repo-root dev install (DECISIONS P19).
$autoload = getenv('PT_AUTOLOAD') ?: __DIR__ . '/vendor/autoload.php';
if (!is_file($autoload)) {
    error_log('pt: autoload missing');
    http_response_code(503);
    exit;
}
require $autoload;

// Our own classes always load from this directory, ahead of Composer: a classmap generated in CI holds
// paths relative to the repo layout (public/api/_lib), which don't exist under public_html (P19).
spl_autoload_register(static function (string $class): void {
    if (str_starts_with($class, 'Pt\\') && preg_match('/^Pt\\\\[A-Za-z]+$/D', $class) === 1) {
        $file = __DIR__ . '/' . substr($class, 3) . '.php';
        if (is_file($file)) {
            require $file;
        }
    }
}, true, true);
