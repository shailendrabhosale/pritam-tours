<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/** Wiring for the entry points and cron scripts. Any start-up failure is a bare 503 with nothing echoed. */
final class App
{
    /** Loads the config and applies the prod guard (§8.1): refuse to run rather than run unsafely. */
    public static function config(): ?Config
    {
        try {
            $config = Config::load(Config::path());
        } catch (\Throwable $e) {
            self::logConfigError($e);
            return null;
        }
        $problems = self::problems($config);
        if ($problems !== []) {
            (new Log($config->logPath()))->event('prod_guard', ['code' => implode(',', $problems)]);
            return null;
        }
        return $config;
    }

    /** @return list<string> the prod guard's problems plus the two that depend on where we run */
    private static function problems(Config $config): array
    {
        $problems = $config->prodProblems();
        // A test config is accepted only where a path was set on purpose (Docker, CI, php -S); hosting never
        // sets PT_CONFIG, so a test config copied to the server is refused.
        if ($config->env() === 'test' && getenv('PT_CONFIG') === false) {
            $problems[] = 'test_env';
        }
        // The secrets file must sit outside the web root (§8.1), e.g. if staging turns out nested in public_html.
        if (self::inDocRoot(Config::path())) {
            $problems[] = 'config_in_webroot';
        }
        return $problems;
    }

    /**
     * A config that can't load gives no log_path, so this writes to the default <config dir>/logs/api.log,
     * and only if that folder already exists outside the web root: a wrong path must not create folders.
     * The code is our own config_* code or the exception class, never the message (a ParseError quotes the file).
     */
    private static function logConfigError(\Throwable $e): void
    {
        $code = self::errorCode($e);
        error_log('pt: config_error ' . $code);
        $dir = dirname(Config::path()) . '/logs';
        if (is_dir($dir) && !self::inDocRoot($dir)) {
            (new Log($dir . '/api.log'))->event('config_error', ['code' => $code]);
        }
    }

    private static function errorCode(\Throwable $e): string
    {
        return $e instanceof \RuntimeException && preg_match('/^config_[a-z]+$/', $e->getMessage()) === 1
            ? $e->getMessage()
            : $e::class;
    }

    private static function inDocRoot(string $path): bool
    {
        // CLI (cron) sets DOCUMENT_ROOT to "", and realpath("") is the working directory: no web root there.
        $root = $_SERVER['DOCUMENT_ROOT'] ?? '';
        $docRoot = is_string($root) && $root !== '' ? realpath($root) : false;
        $real = realpath($path);
        return $docRoot !== false && $real !== false && str_starts_with($real, $docRoot . DIRECTORY_SEPARATOR);
    }

    public static function catalog(): Catalog
    {
        return Catalog::load(__DIR__ . '/catalog.json');
    }

    public static function notifier(Config $config, Catalog $catalog): LeadNotifier
    {
        return new SmtpNotifier($config->smtp(), $config->ownerEmail(), new EmailBody($catalog));
    }

    public static function handler(Config $config): EnquiryHandler
    {
        $catalog = self::catalog();
        $turnstile = $config->turnstileVerifier() === 'fake'
            ? new FakeTurnstile()
            : new CloudflareTurnstile($config->turnstileSecret(), $config->allowedHosts());
        return new EnquiryHandler(
            $config,
            new Validator($catalog),
            $turnstile,
            static fn (): \PDO => LeadRepository::connect($config->db()),
            self::notifier($config, $catalog),
            new Log($config->logPath()),
            new Clock(),
        );
    }

    public static function enquiry(): void
    {
        $config = self::config();
        if ($config === null) {
            Response::json(503, ['ok' => false])->emit();
            return;
        }
        try {
            $response = self::handler($config)->handle(Request::fromGlobals(EnquiryHandler::BODY_LIMIT));
        } catch (\Throwable $e) {
            (new Log($config->logPath()))->event('error', ['code' => $e::class]);
            $response = Response::json(503, ['ok' => false]);
        }
        $response->emit();
    }

    /** 200 {"ok":true} when the config loads and the DB answers; 503 otherwise. No details either way. */
    public static function health(): void
    {
        $config = self::config();
        try {
            if ($config === null) {
                throw new \RuntimeException('config');
            }
            (new LeadRepository(LeadRepository::connect($config->db())))->ping();
            Response::json(200, ['ok' => true])->emit();
        } catch (\Throwable) {
            Response::json(503, ['ok' => false])->emit();
        }
    }

    /** cron/retry-email.php (§8.6). Prints one summary line: hPanel keeps only the last line of output. */
    public static function retryEmail(): int
    {
        $config = self::config();
        if ($config === null) {
            echo "retry-email: config refused\n";
            return 1;
        }
        $log = new Log($config->logPath());
        try {
            $repo = new LeadRepository(LeadRepository::connect($config->db()));
        } catch (\PDOException) {
            $log->event('db_fail', ['scope' => 'retry-email']);
            echo "retry-email: db unavailable\n";
            return 1;
        }
        $notifier = self::notifier($config, self::catalog());
        $sent = $failed = 0;
        foreach ($repo->forEmailRetry() as $row) {
            $ok = $notifier->send($row);
            $repo->setEmailStatus((string) $row['client_uuid'], $ok ? 'sent' : 'failed', true);
            $ok ? $sent++ : $failed++;
            $log->event($ok ? 'email_sent' : 'email_failed', ['ref' => $row['ref'], 'attempts' => (int) $row['email_attempts'] + 1]);
        }
        echo "retry-email: sent $sent, failed $failed\n";
        return 0;
    }

    /**
     * cron/config-check.php, run on demand from a temporary cron job: one line of codes about the config,
     * Cloudflare's verdict on its secret (sent with a junk token), the lead count and the last log event,
     * so a config fault can be read through the hosting API. It never prints a value.
     *
     * @param (\Closure(string, array<string, string>, int): ?string)|null $post injectable for tests
     */
    public static function configCheck(?\Closure $post = null): int
    {
        $path = Config::path();
        try {
            $config = Config::load($path);
        } catch (\Throwable $e) {
            echo 'config-check: config=' . self::errorCode($e) . "\n";
            return 1;
        }
        $secret = $config->turnstileSecret();
        $class = match (true) {
            $secret === '' => 'empty',
            preg_match(Config::TEST_SECRET, $secret) === 1 => 'test',
            $secret === Config::PLACEHOLDER_SECRET => 'placeholder',
            str_starts_with($secret, '0x') => 'real',
            default => 'other',
        };
        $keys = preg_match_all('/[\'"]secret[\'"]\s*=>/', (string) file_get_contents($path));
        $cf = 'skipped';
        if ($secret !== '') {
            $t = new CloudflareTurnstile($secret, [], $post);
            $t->verify('config-check', '', EnquiryHandler::uuid4());
            // A valid secret makes Cloudflare reject only the junk token. The always-fail test secret may answer
            // the same, so only a real-looking secret counts as ok.
            $cf = $class === 'real' && $t->lastReason === 'cf:invalid-input-response' ? 'secret_ok' : $t->lastReason;
        }
        try {
            $leads = (string) (new LeadRepository(LeadRepository::connect($config->db())))->count();
        } catch (\PDOException $e) {
            // The MySQL error number only (1045 user/password, 1044/1049 database name, 2002/2005 host,
            // 1146 no table): the message names the user and host, so it is never printed.
            $no = $e->errorInfo[1] ?? $e->getCode();
            $leads = 'db_fail:' . preg_replace('/[^0-9A-Za-z]/', '', (string) $no);
        }
        // The log holds whitelisted keys only (Log::KEYS), so its last event is safe to print.
        $last = 'none';
        $lines = is_file($config->logPath()) ? file($config->logPath(), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : false;
        $ev = $lines !== false && $lines !== [] ? json_decode((string) end($lines), true) : null;
        if (is_array($ev)) {
            $parts = array_map(
                static fn (mixed $v): string => is_scalar($v) ? (string) $v : '',
                [$ev['ts'] ?? '', $ev['event'] ?? '', $ev['code'] ?? $ev['status'] ?? ''],
            );
            $last = (string) preg_replace('/[^A-Za-z0-9.,:_-]/', '', implode(',', $parts));
        }
        $guard = self::problems($config);
        // stray=1: a byte outside printable ASCII (space, newline, NBSP, zero-width, smart quote), typical of a paste.
        $stray = preg_match('/[^\x21-\x7E]/', $secret);
        echo 'config-check: env=' . preg_replace('/[^a-z]/', '', $config->env()) . ' guard=' . ($guard === [] ? 'ok' : implode(',', $guard))
            . " secret=$class len=" . strlen($secret) . " stray=$stray keys=$keys cf=$cf leads=$leads last=$last\n";
        return 0;
    }

    /** cron/purge.php (§8.6): expired rate limits, enquiries past retention, log rotation over 5 MB. */
    public static function purge(): int
    {
        $config = self::config();
        if ($config === null) {
            echo "purge: config refused\n";
            return 1;
        }
        $log = new Log($config->logPath());
        try {
            $n = (new LeadRepository(LeadRepository::connect($config->db())))->purge($config->retentionDays());
        } catch (\PDOException) {
            $log->event('db_fail', ['scope' => 'purge']);
            echo "purge: db unavailable\n";
            return 1;
        }
        $rotated = $log->rotate();
        $log->event('purge', ['count' => $n['enquiries']]);
        echo "purge: rate_limits {$n['rate_limits']}, enquiries {$n['enquiries']}, log " . ($rotated ? 'rotated' : 'kept') . "\n";
        return 0;
    }
}
