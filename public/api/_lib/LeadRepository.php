<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * The enquiries table (§8.3, §8.7). Prepared statements only; created_at in UTC. A row is an array keyed by
 * column name, the same shape the mailer reads, so the cron retry can email straight from the table.
 * Not final: tests replace it to simulate a database outage.
 */
class LeadRepository
{
    private const COLUMNS = [
        'client_uuid', 'ref', 'trip_type', 'customer_name', 'mobile', 'pickup_location', 'destination_id',
        'destination_text', 'places_to_visit', 'pickup_date', 'pickup_time', 'return_date', 'passengers',
        'vehicle_pref', 'package_ids', 'notes', 'utm_source', 'utm_medium', 'utm_campaign', 'page_path', 'cta',
        'ip_hash', 'user_agent', 'email_status',
    ];

    public function __construct(protected readonly \PDO $pdo)
    {
    }

    /** @param array{dsn: string, user: string, pass: string} $db */
    public static function connect(array $db): \PDO
    {
        return new \PDO($db['dsn'], $db['user'], $db['pass'], [
            \PDO::ATTR_ERRMODE => \PDO::ERRMODE_EXCEPTION,
            \PDO::ATTR_EMULATE_PREPARES => false,
            \PDO::ATTR_PERSISTENT => false,
            \PDO::ATTR_DEFAULT_FETCH_MODE => \PDO::FETCH_ASSOC,
            \PDO::ATTR_TIMEOUT => 5,
        ]);
    }

    /**
     * @param array<string, scalar|null> $row
     * @return bool true when inserted, false when the client_uuid was already stored (idempotent resend)
     */
    public function insert(array $row): bool
    {
        $values = array_map(static fn (string $c) => $row[$c] ?? null, self::COLUMNS);
        $sql = sprintf(
            'INSERT INTO enquiries (%s, created_at) VALUES (%s, UTC_TIMESTAMP())',
            implode(', ', self::COLUMNS),
            implode(', ', array_fill(0, count(self::COLUMNS), '?')),
        );
        try {
            $this->pdo->prepare($sql)->execute($values);
            return true;
        } catch (\PDOException $e) {
            if (($e->errorInfo[1] ?? null) === 1062) {
                return false;
            }
            throw $e;
        }
    }

    /** Enquiries from this mobile in the last $hours hours (the email throttle, §8.4). */
    public function countRecentByMobile(string $mobile, int $hours = 24): int
    {
        $st = $this->pdo->prepare(
            'SELECT COUNT(*) FROM enquiries WHERE mobile = ? AND created_at >= UTC_TIMESTAMP() - INTERVAL ? HOUR',
        );
        $st->execute([$mobile, $hours]);
        return (int) $st->fetchColumn();
    }

    public function setEmailStatus(string $uuid, string $status, bool $attempted): void
    {
        $this->pdo->prepare(
            'UPDATE enquiries SET email_status = ?, email_attempts = email_attempts + ? WHERE client_uuid = ?',
        )->execute([$status, $attempted ? 1 : 0, $uuid]);
    }

    /**
     * Rows the cron should (re)send (§8.6): failed with < 3 attempts, plus pending rows whose post-response
     * send never reported back (the PHP worker died), all from the last 48 h (DECISIONS P19).
     *
     * @return list<array<string, scalar|null>>
     */
    public function forEmailRetry(): array
    {
        $st = $this->pdo->query(
            "SELECT * FROM enquiries
             WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 48 HOUR
               AND ((email_status = 'failed' AND email_attempts < 3)
                 OR (email_status = 'pending' AND created_at < UTC_TIMESTAMP() - INTERVAL 10 MINUTE))
             ORDER BY created_at",
        );
        /** @var list<array<string, scalar|null>> $rows */
        $rows = $st === false ? [] : $st->fetchAll();
        return $rows;
    }

    /** @return array{rate_limits: int, enquiries: int} rows deleted */
    public function purge(int $retentionDays): array
    {
        $rl = $this->pdo->exec('DELETE FROM rate_limits WHERE expires_at < UTC_TIMESTAMP()');
        $st = $this->pdo->prepare('DELETE FROM enquiries WHERE created_at < UTC_TIMESTAMP() - INTERVAL ? DAY');
        $st->execute([$retentionDays]);
        return ['rate_limits' => (int) $rl, 'enquiries' => $st->rowCount()];
    }

    public function ping(): void
    {
        $this->pdo->query('SELECT 1');
    }

    /** All stored leads, for cron/config-check.php. */
    public function count(): int
    {
        $st = $this->pdo->query('SELECT COUNT(*) FROM enquiries');
        return $st === false ? 0 : (int) $st->fetchColumn();
    }
}
