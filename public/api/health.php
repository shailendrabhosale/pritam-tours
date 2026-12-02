<?php
// GET /api/health.php: 200 {"ok":true} when the config loads and the DB answers, else 503 (§8.1).
declare(strict_types=1);

require __DIR__ . '/_lib/bootstrap.php';
\Pt\App::health();
