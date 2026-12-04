<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * Settings from config.php, which lives outside the web root (§8.1). Keys: see config.example.php.
 */
final class Config
{
    /** Cloudflare's published test secrets (always pass, always fail, already spent): never right on a host. */
    public const TEST_SECRET = '/^[123]x0{28,}[A-Za-z]{2}$/';
    /** config.example.php's placeholder: non-empty, so only an exact match catches it; Cloudflare rejects it. */
    public const PLACEHOLDER_SECRET = 'TURNSTILE_SECRET';

    /** @param array<string, mixed> $c */
    private function __construct(private readonly array $c, public readonly string $dir)
    {
    }

    /**
     * PT_CONFIG overrides the path for dev and CI; production reads <domain>/pt-private/config.php.
     * Staging sits in public_html/staging (E36), so deploy.yml writes _lib/config-path.txt holding a
     * path relative to _lib that leads out of the web root (P22).
     */
    public static function path(string $lib = __DIR__): string
    {
        $env = getenv('PT_CONFIG');
        if ($env !== false && $env !== '') {
            return $env;
        }
        $pointer = $lib . '/config-path.txt';
        if (is_file($pointer)) {
            return $lib . '/' . trim((string) file_get_contents($pointer));
        }
        return dirname($lib, 3) . '/pt-private/config.php';
    }

    public static function load(string $path): self
    {
        if (!is_file($path)) {
            throw new \RuntimeException('config_missing');
        }
        $c = require $path;
        if (!is_array($c)) {
            throw new \RuntimeException('config_invalid');
        }
        /** @var array<string, mixed> $c */
        return new self($c, dirname($path));
    }

    /** @param array<string, mixed> $c */
    public static function fromArray(array $c, string $dir = '.'): self
    {
        return new self($c, $dir);
    }

    private function str(string $key, string $default = ''): string
    {
        $v = $this->c[$key] ?? $default;
        return is_string($v) ? $v : $default;
    }

    /** @return array<string, mixed> */
    private function group(string $key): array
    {
        $v = $this->c[$key] ?? [];
        if (!is_array($v)) {
            return [];
        }
        /** @var array<string, mixed> $v */
        return $v;
    }

    public function env(): string
    {
        return $this->str('env', 'prod');
    }

    /** @return array{dsn: string, user: string, pass: string} */
    public function db(): array
    {
        $g = $this->group('db');
        return [
            'dsn' => is_string($g['dsn'] ?? null) ? $g['dsn'] : '',
            'user' => is_string($g['user'] ?? null) ? $g['user'] : '',
            'pass' => is_string($g['pass'] ?? null) ? $g['pass'] : '',
        ];
    }

    /** "cloudflare" or "fake" (tests only; refused in prod). */
    public function turnstileVerifier(): string
    {
        $v = $this->group('turnstile')['verifier'] ?? 'cloudflare';
        return is_string($v) ? $v : 'cloudflare';
    }

    public function turnstileSecret(): string
    {
        $v = $this->group('turnstile')['secret'] ?? '';
        return is_string($v) ? $v : '';
    }

    /** @return list<string> */
    public function allowedOrigins(): array
    {
        $v = $this->c['allowed_origins'] ?? [];
        return is_array($v) ? array_values(array_filter($v, 'is_string')) : [];
    }

    /** @return list<string> hostnames Turnstile may report */
    public function allowedHosts(): array
    {
        return array_values(array_filter(array_map(
            static fn (string $o): string => (string) parse_url($o, PHP_URL_HOST),
            $this->allowedOrigins(),
        )));
    }

    /** @return array{host: string, port: int, user: string, pass: string, from: string, from_name: string} */
    public function smtp(): array
    {
        $g = $this->group('smtp');
        $s = static fn (string $k): string => is_string($g[$k] ?? null) ? $g[$k] : '';
        return [
            'host' => $s('host'),
            'port' => is_int($g['port'] ?? null) ? $g['port'] : 465,
            'user' => $s('user'),
            'pass' => $s('pass'),
            'from' => $s('from'),
            'from_name' => $s('from_name') ?: 'Pritam Tours website',
        ];
    }

    /** Empty until the owner gives one (OPEN_QUESTIONS Q1): email is then disabled. */
    public function ownerEmail(): string
    {
        return $this->str('owner_email');
    }

    /** The 32-byte HMAC key for IP hashes and rate-limit buckets; '' when missing or malformed. */
    public function pepper(): string
    {
        $raw = base64_decode($this->str('ip_pepper'), true);
        return is_string($raw) && strlen($raw) >= 32 ? $raw : '';
    }

    public function retentionDays(): int
    {
        $v = $this->c['retention_days'] ?? 365;
        return is_int($v) && $v > 0 ? $v : 365;
    }

    /** @return list<array{0: string, 1: int, 2: int}> scope, limit, window seconds */
    public function rateLimits(): array
    {
        $v = $this->c['rate_limits'] ?? null;
        if (!is_array($v)) {
            return [['short', 5, 600], ['day', 20, 86400]];
        }
        $out = [];
        foreach ($v as $scope => $rule) {
            if (is_string($scope) && is_array($rule) && is_int($rule[0] ?? null) && is_int($rule[1] ?? null)) {
                $out[] = [$scope, $rule[0], $rule[1]];
            }
        }
        return $out;
    }

    public function logPath(): string
    {
        return $this->str('log_path') ?: $this->dir . '/logs/api.log';
    }

    /**
     * Why this config must not serve production traffic (§8.1 prod guard). Empty means fine.
     *
     * @return list<string>
     */
    public function prodProblems(): array
    {
        $env = $this->env();
        if ($env === 'test') {
            return [];
        }
        // Any other value (a typo such as "production") is refused, and staging is guarded like prod.
        $p = in_array($env, ['prod', 'staging'], true) ? [] : ['env'];
        $secret = $this->turnstileSecret();
        if ($this->turnstileVerifier() !== 'cloudflare' || $secret === '') {
            $p[] = 'turnstile';
        } elseif (preg_match(self::TEST_SECRET, $secret) === 1) {
            $p[] = 'turnstile_test_secret';
        } elseif ($secret === self::PLACEHOLDER_SECRET) {
            $p[] = 'turnstile_placeholder';
        }
        $origins = $this->allowedOrigins();
        if ($origins === [] || array_filter($origins, static fn (string $o): bool => !str_starts_with($o, 'https://')) !== []) {
            $p[] = 'origins';
        }
        if ($this->pepper() === '') {
            $p[] = 'pepper';
        }
        return $p;
    }
}
