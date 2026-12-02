<?php
// Test-only config for the Docker DB (docker-compose.yml). Dev credentials, no real secrets.
return [
    'env' => 'test',
    'db' => [
        'dsn' => 'mysql:host=' . (getenv('PT_DB_HOST') ?: 'db') . ';port=3306;dbname=pritam_test;charset=utf8mb4',
        'user' => 'root',
        'pass' => 'devroot',
    ],
    'turnstile' => ['verifier' => 'fake', 'secret' => ''],
    'allowed_origins' => ['https://pritamtours.in', 'https://staging.pritamtours.in'],
    'smtp' => ['host' => '', 'port' => 465, 'user' => '', 'pass' => '', 'from' => '', 'from_name' => ''],
    'owner_email' => '',
    'ip_pepper' => base64_encode(str_repeat('p', 32)),
    'retention_days' => 365,
    'log_path' => sys_get_temp_dir() . '/pt-test-api.log',
];
