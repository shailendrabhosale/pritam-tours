<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/** Test double: any non-empty token passes (or none, with $pass = false). The prod guard refuses it. */
final class FakeTurnstile implements TurnstileVerifier
{
    public function __construct(private readonly bool $pass = true)
    {
    }

    public function verify(string $token, string $ip, string $idempotencyKey): bool
    {
        return $this->pass && $token !== '';
    }
}
