<?php
declare(strict_types=1);

namespace Pt\Tests;

use PHPUnit\Framework\TestCase;
use Pt\CloudflareTurnstile;

/** No network: the HTTP post is a stub closure that records what would be sent. */
final class CloudflareTurnstileTest extends TestCase
{
    /** @var list<array<string, string>> */
    private array $posted = [];

    private function verifier(?string $reply): CloudflareTurnstile
    {
        return new CloudflareTurnstile(
            'placeholder-secret',
            ['pritamtours.in'],
            function (string $url, array $fields, int $timeout) use ($reply): ?string {
                self::assertSame(CloudflareTurnstile::URL, $url);
                self::assertSame(5, $timeout);
                /** @var array<string, string> $fields */
                $this->posted[] = $fields;
                return $reply;
            },
        );
    }

    /** @param array<string, mixed> $patch */
    private static function reply(array $patch = []): string
    {
        return (string) json_encode($patch + ['success' => true, 'hostname' => 'pritamtours.in', 'action' => 'enquiry']);
    }

    public function testSuccessSendsSecretIpAndIdempotencyKey(): void
    {
        self::assertTrue($this->verifier(self::reply())->verify('tok', '203.0.113.7', 'uuid-1'));
        self::assertSame(
            ['secret' => 'placeholder-secret', 'response' => 'tok', 'remoteip' => '203.0.113.7', 'idempotency_key' => 'uuid-1'],
            $this->posted[0],
        );
    }

    public function testRejections(): void
    {
        self::assertFalse($this->verifier(self::reply(['success' => false]))->verify('tok', 'ip', 'k'));
        self::assertFalse($this->verifier(self::reply(['hostname' => 'evil.example']))->verify('tok', 'ip', 'k'));
        self::assertFalse($this->verifier(self::reply(['action' => 'login']))->verify('tok', 'ip', 'k'));
        self::assertFalse($this->verifier(self::reply(['success' => 'true']))->verify('tok', 'ip', 'k'));
        self::assertFalse($this->verifier(null)->verify('tok', 'ip', 'k'), 'timeout or non-200');
        self::assertFalse($this->verifier('<html>')->verify('tok', 'ip', 'k'));
    }

    public function testTheRejectionReasonIsLogSafe(): void
    {
        $v = $this->verifier(self::reply(['success' => false, 'error-codes' => ['invalid-input-secret']]));
        self::assertFalse($v->verify('tok', 'ip', 'k'));
        self::assertSame('cf:invalid-input-secret', $v->lastReason);

        $v = $this->verifier(self::reply(['hostname' => "evil.example\n<x>"]));
        self::assertFalse($v->verify('tok', 'ip', 'k'));
        self::assertSame('host:evil.examplex', $v->lastReason);

        $v = $this->verifier(self::reply(['action' => 'login']));
        self::assertFalse($v->verify('tok', 'ip', 'k'));
        self::assertSame('action:login', $v->lastReason);

        $v = $this->verifier(null);
        self::assertFalse($v->verify('tok', 'ip', 'k'));
        self::assertSame('no_reply', $v->lastReason);

        $v = $this->verifier(self::reply());
        self::assertTrue($v->verify('tok', 'ip', 'k'));
        self::assertSame('', $v->lastReason);
    }

    public function testEmptyOrHugeTokenNeverCallsCloudflare(): void
    {
        self::assertFalse($this->verifier(self::reply())->verify('', 'ip', 'k'));
        self::assertFalse($this->verifier(self::reply())->verify(str_repeat('a', 2049), 'ip', 'k'));
        self::assertSame([], $this->posted);
    }
}
