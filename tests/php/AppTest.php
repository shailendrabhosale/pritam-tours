<?php
declare(strict_types=1);

namespace Pt\Tests;

use PHPUnit\Framework\TestCase;
use Pt\App;

/** The wiring itself (§8.1): the prod guard refuses to serve, and cron scripts fail with one line. */
final class AppTest extends TestCase
{
    private string $dir;
    private string|false $saved;

    protected function setUp(): void
    {
        $this->saved = getenv('PT_CONFIG');
        $this->dir = sys_get_temp_dir() . '/pt-app-' . bin2hex(random_bytes(4));
        mkdir($this->dir);
    }

    protected function tearDown(): void
    {
        putenv($this->saved === false ? 'PT_CONFIG' : 'PT_CONFIG=' . $this->saved);
        foreach (glob($this->dir . '/*') ?: [] as $f) {
            unlink($f);
        }
        rmdir($this->dir);
    }

    /** @param array<string, mixed> $config */
    private function useConfig(array $config): string
    {
        $config += ['log_path' => $this->dir . '/api.log'];
        file_put_contents($this->dir . '/config.php', '<?php return ' . var_export($config, true) . ';');
        putenv('PT_CONFIG=' . $this->dir . '/config.php');
        return $this->dir . '/api.log';
    }

    private static function capture(callable $fn): string
    {
        ob_start();
        try {
            $fn();
        } finally {
            $out = (string) ob_get_clean();
        }
        return $out;
    }

    public function testProdGuardRefusesAFakeTurnstileConfigWithABare503(): void
    {
        $log = $this->useConfig([
            'env' => 'prod',
            'turnstile' => ['verifier' => 'fake', 'secret' => ''],
            'allowed_origins' => ['http://pritamtours.in'],
            'ip_pepper' => '',
        ]);
        self::assertNull(App::config());
        self::assertSame('{"ok":false}', self::capture(App::enquiry(...)));
        self::assertSame('{"ok":false}', self::capture(App::health(...)));
        self::assertStringContainsString('"event":"prod_guard","code":"turnstile,origins,pepper"', (string) file_get_contents($log));
    }

    public function testConfigInsideTheWebRootIsRefused(): void
    {
        $log = $this->useConfig(['env' => 'test']);
        $saved = $_SERVER['DOCUMENT_ROOT'] ?? null;
        $_SERVER['DOCUMENT_ROOT'] = $this->dir;
        try {
            self::assertNull(App::config());
        } finally {
            $_SERVER['DOCUMENT_ROOT'] = $saved;
        }
        self::assertStringContainsString('"code":"config_in_webroot"', (string) file_get_contents($log));
        self::assertNotNull(App::config(), 'the same file is fine outside the web root');
    }

    public function testMissingConfigIs503WithoutDetails(): void
    {
        putenv('PT_CONFIG=' . $this->dir . '/nope.php');
        self::assertSame('{"ok":false}', self::capture(App::health(...)));
    }

    public function testCronScriptsPrintOneLineWhenTheDbIsDown(): void
    {
        $this->useConfig(['env' => 'test', 'db' => ['dsn' => 'mysql:host=127.0.0.1;port=1;dbname=x', 'user' => 'u', 'pass' => 'p']]);
        $codes = [];
        self::assertSame("retry-email: db unavailable\n", self::capture(static function () use (&$codes): void {
            $codes[] = App::retryEmail();
        }));
        self::assertSame("purge: db unavailable\n", self::capture(static function () use (&$codes): void {
            $codes[] = App::purge();
        }));
        self::assertSame([1, 1], $codes);
    }
}
