<?php
// PHPUnit bootstrap: library files exit unless PT_APP is defined.
declare(strict_types=1);

define('PT_APP', true);
date_default_timezone_set('UTC');
require dirname(__DIR__, 2) . '/vendor/autoload.php';
