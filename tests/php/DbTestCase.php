<?php
declare(strict_types=1);

namespace Pt\Tests;

use PHPUnit\Framework\TestCase;
use Pt\Config;
use Pt\LeadRepository;

/** Tests against the real MariaDB service: the migration is applied once, tables are emptied per test. */
abstract class DbTestCase extends TestCase
{
    protected static ?\PDO $pdo = null;
    protected Config $config;

    protected function setUp(): void
    {
        $this->config = Config::load(dirname(__DIR__, 2) . '/tests/php/config.test.php');
        if (self::$pdo === null) {
            self::$pdo = LeadRepository::connect($this->config->db());
            $sql = (string) file_get_contents(dirname(__DIR__, 2) . '/db/migrations/001_init.sql');
            foreach (array_filter(array_map('trim', explode(';', (string) preg_replace('/--[ \t].*$/m', '', $sql)))) as $stmt) {
                self::$pdo->exec($stmt);
            }
        }
        self::$pdo->exec('DELETE FROM enquiries');
        self::$pdo->exec('DELETE FROM rate_limits');
    }

    protected function q(string $sql): \PDOStatement
    {
        return $this->db()->query($sql) ?: throw new \LogicException('query failed');
    }

    protected function db(): \PDO
    {
        return self::$pdo ?? throw new \LogicException('setUp not run');
    }
}
