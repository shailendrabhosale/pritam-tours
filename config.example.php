<?php
// Template for pt-private/config.php (§8.1). The real file lives OUTSIDE the web root
// (/home/<user>/domains/pritamtours.in/pt-private/config.php), is created once in hPanel File Manager,
// and is never committed or deployed. Locally: .local/config.php via PT_CONFIG. No real values here.
return [
    'env' => 'prod', // prod | staging | test
    'db' => [
        'dsn' => 'mysql:host=DB_HOST;port=3306;dbname=DB_NAME;charset=utf8mb4',
        'user' => 'DB_USER',
        'pass' => 'DB_PASSWORD',
    ],
    'turnstile' => [
        'verifier' => 'cloudflare', // 'fake' only in tests; the prod guard refuses it
        'secret' => 'TURNSTILE_SECRET',
    ],
    'allowed_origins' => ['https://pritamtours.in'], // staging adds https://staging.pritamtours.in
    'smtp' => [
        'host' => 'smtp.gmail.com', // DECISIONS P10: Gmail SMTP with an app password
        'port' => 465,
        'user' => 'SENDER_GMAIL_ADDRESS',
        'pass' => 'GMAIL_APP_PASSWORD',
        'from' => 'SENDER_GMAIL_ADDRESS',
        'from_name' => 'Pritam Tours website',
    ],
    'owner_email' => '', // OPEN_QUESTIONS Q1; empty disables the email (DB + WhatsApp only)
    'ip_pepper' => '', // base64 of 32 random bytes: php -r 'echo base64_encode(random_bytes(32)), PHP_EOL;'
    'retention_days' => 365, // OPEN_QUESTIONS Q7
    'rate_limits' => ['short' => [5, 600], 'day' => [20, 86400]],
    'log_path' => '', // default: <config dir>/logs/api.log
];
