<?php
// POST /api/enquiry.php: the enquiry pipeline (master prompt §8.2). All logic lives in _lib/.
declare(strict_types=1);

require __DIR__ . '/_lib/bootstrap.php';
\Pt\App::enquiry();
