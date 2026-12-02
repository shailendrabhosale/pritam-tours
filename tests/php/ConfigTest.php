<?php
declare(strict_types=1);

namespace Pt\Tests;

use PHPUnit\Framework\TestCase;
use Pt\Config;

/** §8.1 prod guard: production refuses to run with test or unsafe settings. */
final class ConfigTest extends TestCase
{
    /**
     * @param array<string, mixed> $patch
     * @return array<string, mixed>
     */
    private static function prod(array $patch = []): array
    {
        return $patch + [
            'env' => 'prod',
            'turnstile' => ['verifier' => 'cloudflare', 'secret' => 'placeholder-secret'],
            'allowed_origins' => ['https://pritamtours.in'],
            'ip_pepper' => base64_encode(str_repeat('k', 32)),
        ];
    }

    public function testAGoodProdConfigPasses(): void
    {
        self::assertSame([], Config::fromArray(self::prod())->prodProblems());
    }

    public function testEnvDefaultsToProdSoAMissingKeyIsGuarded(): void
    {
        $c = Config::fromArray([]);
        self::assertSame('prod', $c->env());
        self::assertSame(['turnstile', 'origins', 'pepper'], $c->prodProblems());
    }

    public function testFakeTurnstileOrEmptySecretIsRefused(): void
    {
        self::assertSame(['turnstile'], Config::fromArray(self::prod(['turnstile' => ['verifier' => 'fake', 'secret' => 'x']]))->prodProblems());
        self::assertSame(['turnstile'], Config::fromArray(self::prod(['turnstile' => ['verifier' => 'cloudflare', 'secret' => '']]))->prodProblems());
    }

    public function testHttpOriginIsRefused(): void
    {
        $c = Config::fromArray(self::prod(['allowed_origins' => ['https://pritamtours.in', 'http://pritamtours.in']]));
        self::assertSame(['origins'], $c->prodProblems());
    }

    public function testShortOrMalformedPepperIsRefused(): void
    {
        self::assertSame(['pepper'], Config::fromArray(self::prod(['ip_pepper' => base64_encode(str_repeat('k', 31))]))->prodProblems());
        self::assertSame(['pepper'], Config::fromArray(self::prod(['ip_pepper' => 'not base64!']))->prodProblems());
    }

    public function testUnknownEnvIsRefusedAndStagingIsGuarded(): void
    {
        self::assertSame(['env'], Config::fromArray(self::prod(['env' => 'production']))->prodProblems());
        self::assertSame([], Config::fromArray(self::prod(['env' => 'staging']))->prodProblems());
        self::assertSame(['turnstile'], Config::fromArray(self::prod(['env' => 'staging', 'turnstile' => ['verifier' => 'fake']]))->prodProblems());
    }

    public function testTestEnvIsNotGuarded(): void
    {
        self::assertSame([], Config::fromArray(['env' => 'test'])->prodProblems());
    }

    public function testDefaultsAndHosts(): void
    {
        $c = Config::fromArray(self::prod(['allowed_origins' => ['https://pritamtours.in', 'https://staging.pritamtours.in']]), '/x');
        self::assertSame(['pritamtours.in', 'staging.pritamtours.in'], $c->allowedHosts());
        self::assertSame([['short', 5, 600], ['day', 20, 86400]], $c->rateLimits());
        self::assertSame(365, $c->retentionDays());
        self::assertSame('/x/logs/api.log', $c->logPath());
        self::assertSame('', $c->ownerEmail());
    }
}
