<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * Fixed-window limits per IP (§8.3): bucket = HMAC(pepper, scope|ip|window index), so a new window is a new
 * row and no raw IP is ever stored. MariaDB- and MySQL-safe upsert (no VALUES(), no "AS new").
 */
final class RateLimiter
{
    /** @param list<array{0: string, 1: int, 2: int}> $rules scope, limit, window seconds */
    public function __construct(private readonly \PDO $pdo, private readonly string $pepper, private readonly array $rules)
    {
    }

    /** IPv6 is limited per /64 (one host usually owns the whole block); IPv4 per address. */
    public static function subject(string $ip): string
    {
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV6) !== false) {
            $bin = inet_pton($ip);
            return $bin === false ? $ip : 'v6/64:' . bin2hex(substr($bin, 0, 8));
        }
        return $ip;
    }

    /** Counts this request and returns the seconds to wait (0 = allowed). */
    public function hit(string $ip, int $now): int
    {
        $ip = self::subject($ip);
        $wait = 0;
        $upsert = $this->pdo->prepare(
            'INSERT INTO rate_limits (bucket, hits, expires_at) VALUES (?, 1, ?)
             ON DUPLICATE KEY UPDATE hits = LEAST(hits + 1, 65535)',
        );
        $read = $this->pdo->prepare('SELECT hits FROM rate_limits WHERE bucket = ?');
        foreach ($this->rules as [$scope, $limit, $window]) {
            $index = intdiv($now, $window);
            $end = ($index + 1) * $window;
            $bucket = hash_hmac('sha256', "$scope|$ip|$index", $this->pepper, true);
            $upsert->execute([$bucket, gmdate('Y-m-d H:i:s', $end)]);
            $read->execute([$bucket]);
            if ((int) $read->fetchColumn() > $limit) {
                $wait = max($wait, $end - $now);
            }
        }
        return $wait;
    }
}
