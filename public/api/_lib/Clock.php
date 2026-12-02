<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/** The current time in UTC; tests pass a fixed instant. */
final class Clock
{
    public function __construct(private readonly ?\DateTimeImmutable $fixed = null)
    {
    }

    public function now(): \DateTimeImmutable
    {
        return $this->fixed ?? new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }
}
