<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/** Server-side Turnstile check (§8.2): success, an allowed hostname and action "enquiry"; 5 s timeout. */
final class CloudflareTurnstile implements TurnstileVerifier
{
    public const URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

    /** @var \Closure(string, array<string, string>, int): ?string */
    private readonly \Closure $post;

    /**
     * @param list<string>                                              $hosts
     * @param (\Closure(string, array<string, string>, int): ?string)|null $post injectable for tests
     */
    public function __construct(private readonly string $secret, private readonly array $hosts, ?\Closure $post = null)
    {
        $this->post = $post ?? self::curlPost(...);
    }

    public function verify(string $token, string $ip, string $idempotencyKey): bool
    {
        if ($token === '' || strlen($token) > 2048) {
            return false;
        }
        $body = ($this->post)(self::URL, [
            'secret' => $this->secret,
            'response' => $token,
            'remoteip' => $ip,
            'idempotency_key' => $idempotencyKey,
        ], 5);
        if ($body === null) {
            return false;
        }
        try {
            $r = json_decode($body, true, 8, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return false;
        }
        return is_array($r)
            && ($r['success'] ?? false) === true
            && in_array($r['hostname'] ?? null, $this->hosts, true)
            && ($r['action'] ?? null) === 'enquiry';
    }

    /** @param array<string, string> $fields */
    private static function curlPost(string $url, array $fields, int $timeout): ?string
    {
        $ch = curl_init($url);
        if ($ch === false) {
            return null;
        }
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => http_build_query($fields),
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_CONNECTTIMEOUT => 3,
        ]);
        $body = curl_exec($ch);
        $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        return is_string($body) && $status === 200 ? $body : null;
    }
}
