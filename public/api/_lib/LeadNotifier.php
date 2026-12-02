<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/** The owner's backup channel (§8.5). */
interface LeadNotifier
{
    /** False until the owner gives a notification address (OPEN_QUESTIONS Q1). */
    public function enabled(): bool;

    /** @param array<string, scalar|null> $row an enquiries row */
    public function send(array $row): bool;
}
