<?php
declare(strict_types=1);

namespace Pt\Tests;

use Pt\LeadNotifier;

/** Records what would have been emailed; succeeds or fails on demand. */
final class RecordingNotifier implements LeadNotifier
{
    /** @var list<array<string, scalar|null>> */
    public array $sent = [];

    public function __construct(private readonly bool $enabled = true, public bool $succeed = true)
    {
    }

    public function enabled(): bool
    {
        return $this->enabled;
    }

    public function send(array $row): bool
    {
        if (!$this->enabled) {
            return false;
        }
        $this->sent[] = $row;
        return $this->succeed;
    }
}
