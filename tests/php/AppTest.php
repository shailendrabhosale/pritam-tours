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
        foreach (glob($this->dir . '/logs/*') ?: [] as $f) {
            unlink($f);
        }
        if (is_dir($this->dir . '/logs')) {
            rmdir($this->dir . '/logs');
        }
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

    public function testCliWorkingDirectoryIsNotMistakenForTheWebRoot(): void
    {
        // CLI sets DOCUMENT_ROOT to "" and realpath("") is the working directory; cron may start above the config.
        $this->useConfig(['env' => 'test']);
        $saved = [$_SERVER['DOCUMENT_ROOT'] ?? null, getcwd()];
        $_SERVER['DOCUMENT_ROOT'] = '';
        chdir($this->dir);
        try {
            self::assertNotNull(App::config());
        } finally {
            $_SERVER['DOCUMENT_ROOT'] = $saved[0];
            chdir((string) $saved[1]);
        }
    }

    public function testMissingConfigIs503WithoutDetails(): void
    {
        putenv('PT_CONFIG=' . $this->dir . '/nope.php');
        self::assertSame('{"ok":false}', self::capture(App::health(...)));
        self::assertDirectoryDoesNotExist($this->dir . '/logs', 'no logs folder is created next to a wrong path');
    }

    public function testAConfigThatCannotLoadIsLoggedWithACodeOnly(): void
    {
        mkdir($this->dir . '/logs');
        $log = $this->dir . '/logs/api.log';
        $phpLog = $this->dir . '/php-error.log';
        $savedErrorLog = (string) ini_get('error_log');
        ini_set('error_log', $phpLog);

        putenv('PT_CONFIG=' . $this->dir . '/nope.php');
        // A logs folder inside the web root is never written to.
        $savedRoot = $_SERVER['DOCUMENT_ROOT'] ?? null;
        $_SERVER['DOCUMENT_ROOT'] = $this->dir;
        try {
            self::assertNull(App::config());
        } finally {
            $_SERVER['DOCUMENT_ROOT'] = $savedRoot;
        }
        self::assertFileDoesNotExist($log);

        self::assertNull(App::config());
        self::assertStringContainsString('"event":"config_error","code":"config_missing"', (string) file_get_contents($log));

        file_put_contents($this->dir . '/config.php', '<?php return "not an array";');
        putenv('PT_CONFIG=' . $this->dir . '/config.php');
        self::assertNull(App::config());
        self::assertStringContainsString('"code":"config_invalid"', (string) file_get_contents($log));

        // A syntax error is logged by class; its message, which quotes the file, stays out of the log.
        file_put_contents($this->dir . '/config.php', "<?php return ['turnstile' => ['secret' => 'sekrit-value' 'x']];");
        self::assertNull(App::config());
        $text = (string) file_get_contents($log);
        self::assertStringContainsString('"code":"ParseError"', $text);
        self::assertStringNotContainsString('sekrit', $text);
        self::assertSame('{"ok":false}', self::capture(App::health(...)));

        // The PHP error log gets the same code, not the message (which quotes the file).
        ini_set('error_log', $savedErrorLog);
        $php = (string) file_get_contents($phpLog);
        self::assertStringContainsString('pt: config_error config_missing', $php);
        self::assertStringContainsString('pt: config_error ParseError', $php);
        self::assertStringNotContainsString('sekrit', $php);
    }

    public function testConfigCheckPrintsCodesAndNeverTheSecret(): void
    {
        $log = $this->useConfig([
            'env' => 'staging',
            'turnstile' => ['verifier' => 'cloudflare', 'secret' => 'TURNSTILE_SECRET'],
            'allowed_origins' => ['https://staging.pritamtours.in'],
            'ip_pepper' => base64_encode(str_repeat('k', 32)),
            'db' => ['dsn' => 'mysql:host=127.0.0.1;port=1;dbname=x', 'user' => 'u', 'pass' => 'p'],
        ]);
        (new \Pt\Log($log))->event('turnstile_failed', ['status' => 403, 'code' => 'rejected:cf:invalid-input-secret']);
        $sent = [];
        $cf = static function (string $url, array $fields) use (&$sent): string {
            $sent = $fields;
            return '{"success":false,"error-codes":["invalid-input-secret"]}';
        };
        $code = null;
        $out = self::capture(static function () use (&$code, $cf): void {
            $code = App::configCheck($cf);
        });
        self::assertSame(0, $code);
        self::assertMatchesRegularExpression(
            '/^config-check: env=staging guard=turnstile_placeholder secret=placeholder len=16 stray=0 keys=1 cf=cf:invalid-input-secret leads=db_fail:2002 '
            . 'last=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ,turnstile_failed,rejected:cf:invalid-input-secret\n$/',
            $out,
        );
        self::assertSame('config-check', $sent['response'] ?? null, 'only a junk token goes to Cloudflare');

        // A duplicate key, a real-looking secret with a pasted non-breaking space, a valid verdict, an empty log.
        $secret = '0x4' . str_repeat('A', 32);
        $valid = static fn (): string => '{"success":false,"error-codes":["invalid-input-response"]}';
        unlink($log);
        file_put_contents($this->dir . '/config.php', "<?php return ['env' => 'staging', 'log_path' => " . var_export($log, true)
            . ", 'turnstile' => ['verifier' => 'cloudflare', 'secret' => 'old', 'secret' => " . var_export($secret . "\u{00A0}", true) . ']];');
        $out = self::capture(static fn () => App::configCheck($valid));
        self::assertStringContainsString('secret=real len=37 stray=1 keys=2 cf=secret_ok', $out);
        self::assertStringEndsWith("last=none\n", $out);
        self::assertStringNotContainsString($secret, $out);

        // The always-fail test secret may also answer invalid-input-response: never reported as ok.
        $this->useConfig(['env' => 'staging', 'turnstile' => ['verifier' => 'cloudflare', 'secret' => '2x' . str_repeat('0', 31) . 'AA']]);
        $out = self::capture(static fn () => App::configCheck($valid));
        self::assertStringContainsString('turnstile_test_secret', $out);
        self::assertStringContainsString('secret=test len=35 stray=0 keys=1 cf=cf:invalid-input-response', $out);

        putenv('PT_CONFIG=' . $this->dir . '/nope.php');
        self::assertSame("config-check: config=config_missing\n", self::capture(static fn () => App::configCheck()));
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
