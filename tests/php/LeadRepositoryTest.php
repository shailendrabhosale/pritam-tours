<?php
declare(strict_types=1);

namespace Pt\Tests;

use Pt\LeadRepository;

final class LeadRepositoryTest extends DbTestCase
{
    /** @return array<string, scalar|null> */
    private static function row(string $uuid, string $status = 'pending'): array
    {
        return [
            'client_uuid' => $uuid, 'ref' => 'PT-' . strtoupper(substr($uuid, 0, 8)), 'trip_type' => 'one_way',
            'customer_name' => 'Test Customer', 'mobile' => '9876543210', 'pickup_location' => 'Pune',
            'destination_id' => 'alibaug', 'pickup_date' => '2026-12-05', 'pickup_time' => '09:00', 'passengers' => 2,
            'vehicle_pref' => 'suggest', 'ip_hash' => str_repeat("\0", 32), 'email_status' => $status,
        ];
    }

    private function age(string $uuid, string $interval): void
    {
        $this->db()->prepare("UPDATE enquiries SET created_at = UTC_TIMESTAMP() - INTERVAL $interval WHERE client_uuid = ?")
            ->execute([$uuid]);
    }

    public function testInsertIsIdempotentOnClientUuid(): void
    {
        $repo = new LeadRepository($this->db());
        self::assertTrue($repo->insert(self::row('aaaaaaaa-0000-4000-8000-000000000001')));
        self::assertFalse($repo->insert(self::row('aaaaaaaa-0000-4000-8000-000000000001')));
        self::assertSame(1, $repo->countRecentByMobile('9876543210'));
        self::assertSame(1, $repo->count());
    }

    public function testCountRecentByMobileIgnoresOldRows(): void
    {
        $repo = new LeadRepository($this->db());
        $repo->insert(self::row('aaaaaaaa-0000-4000-8000-000000000001'));
        $this->age('aaaaaaaa-0000-4000-8000-000000000001', '25 HOUR');
        self::assertSame(0, $repo->countRecentByMobile('9876543210'));
    }

    public function testForEmailRetryPicksFailedAndStalePendingWithin48Hours(): void
    {
        $repo = new LeadRepository($this->db());
        $ids = [
            'failed' => ['aaaaaaaa-0000-4000-8000-000000000001', 'failed', '2 HOUR'],
            'pending_fresh' => ['aaaaaaaa-0000-4000-8000-000000000002', 'pending', '1 MINUTE'],
            'pending_stale' => ['aaaaaaaa-0000-4000-8000-000000000003', 'pending', '20 MINUTE'],
            'failed_old' => ['aaaaaaaa-0000-4000-8000-000000000004', 'failed', '49 HOUR'],
            'sent' => ['aaaaaaaa-0000-4000-8000-000000000005', 'sent', '1 HOUR'],
            'failed_3x' => ['aaaaaaaa-0000-4000-8000-000000000006', 'failed', '1 HOUR'],
        ];
        foreach ($ids as [$uuid, $status, $age]) {
            $repo->insert(self::row($uuid, $status));
            $this->age($uuid, $age);
        }
        $this->db()->prepare('UPDATE enquiries SET email_attempts = 3 WHERE client_uuid = ?')->execute([$ids['failed_3x'][0]]);
        $picked = array_column($repo->forEmailRetry(), 'client_uuid');
        self::assertSame([$ids['failed'][0], $ids['pending_stale'][0]], $picked);
    }

    public function testSetEmailStatusCountsAttempts(): void
    {
        $repo = new LeadRepository($this->db());
        $uuid = 'aaaaaaaa-0000-4000-8000-000000000001';
        $repo->insert(self::row($uuid, 'failed'));
        $repo->setEmailStatus($uuid, 'failed', true);
        $repo->setEmailStatus($uuid, 'sent', true);
        $r = $this->q('SELECT email_status, email_attempts FROM enquiries')->fetch();
        self::assertIsArray($r);
        self::assertSame('sent', $r['email_status']);
        self::assertSame(2, (int) $r['email_attempts']);
    }

    public function testPurgeDropsExpiredRowsOnly(): void
    {
        $repo = new LeadRepository($this->db());
        $repo->insert(self::row('aaaaaaaa-0000-4000-8000-000000000001'));
        $repo->insert(self::row('aaaaaaaa-0000-4000-8000-000000000002'));
        $this->age('aaaaaaaa-0000-4000-8000-000000000001', '366 DAY');
        $this->db()->exec(
            "INSERT INTO rate_limits (bucket, hits, expires_at) VALUES
             (REPEAT('a', 32), 1, UTC_TIMESTAMP() - INTERVAL 1 MINUTE), (REPEAT('b', 32), 1, UTC_TIMESTAMP() + INTERVAL 1 MINUTE)",
        );
        self::assertSame(['rate_limits' => 1, 'enquiries' => 1], $repo->purge(365));
        self::assertSame(1, (int) $this->q('SELECT COUNT(*) FROM enquiries')->fetchColumn());
    }
}
