<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

interface TurnstileVerifier
{
    public function verify(string $token, string $ip, string $idempotencyKey): bool;
}
