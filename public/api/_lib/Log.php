<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * JSON-lines event log. It never holds personal data: only an event name and whitelisted context keys
 * (refs, status codes, counts), so a leaked log can't expose a name, mobile or IP (§13).
 */
final class Log
{
    private const KEYS = ['ref', 'status', 'code', 'count', 'attempts', 'scope'];

    public function __construct(private readonly string $path)
    {
    }

    /** @param array<string, scalar|null> $ctx */
    public function event(string $event, array $ctx = []): void
    {
        $line = json_encode(
            ['ts' => gmdate('Y-m-d\TH:i:s\Z'), 'event' => $event] + array_intersect_key($ctx, array_flip(self::KEYS)),
            JSON_UNESCAPED_SLASHES,
        );
        $dir = dirname($this->path);
        if (!is_dir($dir)) {
            @mkdir($dir, 0700, true);
        }
        if (@file_put_contents($this->path, $line . "\n", FILE_APPEND | LOCK_EX) === false) {
            error_log('pt: ' . $line);
        }
    }

    /** Rotation for purge.php (§8.6): past $maxBytes the log becomes api.log.1, replacing the old one. */
    public function rotate(int $maxBytes = 5 * 1024 * 1024): bool
    {
        clearstatcache(true, $this->path);
        if (!is_file($this->path) || filesize($this->path) <= $maxBytes) {
            return false;
        }
        return rename($this->path, $this->path . '.1');
    }
}
