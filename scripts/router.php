<?php
// Local full-fidelity preview of the built site + PHP (§12), never deployed:
//   php -S 127.0.0.1:8080 -t dist scripts/router.php
// php -S ignores .htaccess, so this mimics the parts that matter locally: directory index pages, the 404
// page, and api/ serving only its two entry points. Headers and deny rules are checked on staging (§14).
declare(strict_types=1);

$root = (string) $_SERVER['DOCUMENT_ROOT'];
$path = rawurldecode((string) parse_url((string) $_SERVER['REQUEST_URI'], PHP_URL_PATH));
if (str_contains($path, "\0") || str_contains($path, '..')) {
    http_response_code(400);
    return true;
}

// Dotfiles and dot-directories are hidden, as public/.htaccess does on the host.
if (preg_match('#/\.(?!well-known/)#', $path) === 1) {
    http_response_code(404);
    return true;
}

// Windows file lookups ignore case, so the api rules do too (staging's deny rules cover every spelling).
$lower = strtolower($path);
if (str_starts_with($lower, '/api/')) {
    if ($lower === '/api/enquiry.php' || $lower === '/api/health.php') {
        require $root . $lower;
        return true;
    }
    http_response_code(404);
    return true;
}
$file = $root . $path;
if (is_dir($file)) {
    if (!str_ends_with($path, '/')) {
        header('Location: ' . $path . '/', true, 301);
        return true;
    }
    $file .= 'index.html';
}
if (is_file($file)) {
    return false; // php -S serves the static file with its MIME type
}
http_response_code(404);
header('Content-Type: text/html; charset=utf-8');
readfile($root . '/404.html');
return true;
