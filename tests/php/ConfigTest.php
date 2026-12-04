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

    public function testPathFollowsTheStagingPointerAndOtherwiseTheDomainFolder(): void
    {
        $saved = getenv('PT_CONFIG');
        putenv('PT_CONFIG');
        $lib = sys_get_temp_dir() . '/pt-path-' . bin2hex(random_bytes(4)) . '/public_html/api/_lib';
        mkdir($lib, 0777, true);
        try {
            self::assertSame(dirname($lib, 3) . '/pt-private/config.php', Config::path($lib));
            file_put_contents($lib . '/config-path.txt', "../../../../pt-private-staging/config.php\n");
            self::assertSame($lib . '/../../../../pt-private-staging/config.php', Config::path($lib));
        } finally {
            @unlink($lib . '/config-path.txt');
            putenv($saved === false ? 'PT_CONFIG' : 'PT_CONFIG=' . $saved);
        }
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

    public function testCloudflareTestSecretsAndTheTemplatePlaceholderAreRefused(): void
    {
        $with = static fn (string $secret, string $env = 'prod'): array => Config::fromArray(self::prod([
            'env' => $env,
            'turnstile' => ['verifier' => 'cloudflare', 'secret' => $secret],
        ]))->prodProblems();
        foreach (['1x', '2x', '3x'] as $prefix) {
            self::assertSame(['turnstile_test_secret'], $with($prefix . str_repeat('0', 31) . 'AA'));
        }
        self::assertSame(['turnstile_test_secret'], $with('1x' . str_repeat('0', 31) . 'AA', 'staging'));
        self::assertSame(['turnstile_placeholder'], $with('TURNSTILE_SECRET', 'staging'));
        // A real-looking secret passes (shape only; Cloudflare decides if it's valid).
        self::assertSame([], $with('0x4' . str_repeat('A', 32)));
        // The template itself is refused, so a copy that keeps the placeholder can't go live.
        self::assertContains('turnstile_placeholder', Config::load(dirname(__DIR__, 2) . '/config.example.php')->prodProblems());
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
