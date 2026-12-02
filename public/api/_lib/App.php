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
            error_log('pt: ' . $e->getMessage());
            return null;
        }
        $problems = $config->prodProblems();
        // A test config is accepted only where a path was set on purpose (Docker, CI, php -S); hosting never
        // sets PT_CONFIG, so a test config copied to the server is refused.
        if ($config->env() === 'test' && getenv('PT_CONFIG') === false) {
            $problems[] = 'test_env';
        }
        // The secrets file must sit outside the web root (§8.1), e.g. if staging turns out nested in public_html.
        $docRoot = is_string($_SERVER['DOCUMENT_ROOT'] ?? null) ? realpath($_SERVER['DOCUMENT_ROOT']) : false;
        $file = realpath(Config::path());
        if ($docRoot !== false && $file !== false && str_starts_with($file, $docRoot . DIRECTORY_SEPARATOR)) {
            $problems[] = 'config_in_webroot';
        }
        if ($problems !== []) {
            (new Log($config->logPath()))->event('prod_guard', ['code' => implode(',', $problems)]);
            return null;
        }
        return $config;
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
