<?php
declare(strict_types=1);

namespace Pt\Tests;

use Pt\RateLimiter;

/** §8.3 fixed windows: 5 per 10 min and 20 per day per IP, keyed by HMAC so no raw IP is stored. */
final class RateLimiterTest extends DbTestCase
{
    private const T = 1796193000; // 2026-12-02 06:30:00Z, a 10-minute boundary

    private function limiter(): RateLimiter
    {
        return new RateLimiter($this->db(), $this->config->pepper(), $this->config->rateLimits());
    }

    public function testSixthHitInTheWindowWaitsUntilItEnds(): void
    {
        $l = $this->limiter();
        for ($i = 0; $i < 5; $i++) {
            self::assertSame(0, $l->hit('203.0.113.7', self::T + $i));
        }
        self::assertSame(600 - 10, $l->hit('203.0.113.7', self::T + 10));
        self::assertSame(0, $l->hit('198.51.100.1', self::T + 10), 'other IPs have their own buckets');
    }

    public function testANewWindowStartsFresh(): void
    {
        $l = $this->limiter();
        for ($i = 0; $i < 6; $i++) {
            $l->hit('203.0.113.7', self::T + 599);
        }
        self::assertSame(0, $l->hit('203.0.113.7', self::T + 600));
    }

    public function testDailyLimitOutlastsTheShortWindow(): void
    {
        $l = $this->limiter();
        for ($w = 0; $w < 4; $w++) {
            for ($i = 0; $i < 5; $i++) {
                self::assertSame(0, $l->hit('203.0.113.7', self::T + $w * 600 + $i));
            }
        }
        $at = self::T + 4 * 600;
        $dayEnd = (intdiv($at, 86400) + 1) * 86400;
        self::assertSame($dayEnd - $at, $l->hit('203.0.113.7', $at));
    }

    public function testIpv6IsLimitedPerSlash64(): void
    {
        $l = $this->limiter();
        for ($i = 1; $i <= 5; $i++) {
            self::assertSame(0, $l->hit("2001:db8:1:2::$i", self::T));
        }
        self::assertGreaterThan(0, $l->hit('2001:db8:1:2:ffff::1', self::T), 'same /64, new host part');
        self::assertSame(0, $l->hit('2001:db8:1:3::1', self::T), 'next /64 is separate');
        self::assertSame('203.0.113.7', RateLimiter::subject('203.0.113.7'));
    }

    public function testBucketsHoldNoRawIp(): void
    {
        $this->limiter()->hit('203.0.113.7', self::T);
        $buckets = $this->q('SELECT bucket FROM rate_limits')->fetchAll(\PDO::FETCH_COLUMN);
        self::assertCount(2, $buckets);
        foreach ($buckets as $b) {
            self::assertSame(32, strlen((string) $b));
            self::assertStringNotContainsString('203.0.113.7', (string) $b);
        }
    }
}
