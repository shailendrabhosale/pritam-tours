<?php
declare(strict_types=1);

namespace Pt\Tests;

use PHPUnit\Framework\TestCase;
use Pt\Log;

final class LogTest extends TestCase
{
    private string $path;

    protected function setUp(): void
    {
        $this->path = sys_get_temp_dir() . '/pt-log-' . bin2hex(random_bytes(4)) . '/api.log';
    }

    protected function tearDown(): void
    {
        @unlink($this->path);
        @unlink($this->path . '.1');
        @rmdir(dirname($this->path));
    }

    public function testOnlyWhitelistedKeysAreWritten(): void
    {
        (new Log($this->path))->event('stored', ['ref' => 'PT-1A2B3C4D', 'status' => 201, 'mobile' => '9876543210', 'name' => 'Test']);
        $line = json_decode((string) file_get_contents($this->path), true);
        self::assertIsArray($line);
        self::assertSame(['ts', 'event', 'ref', 'status'], array_keys($line));
    }

    public function testRotateOnlyPastTheLimit(): void
    {
        $log = new Log($this->path);
        $log->event('a');
        self::assertFalse($log->rotate(1024));
        file_put_contents($this->path, str_repeat('x', 2048), FILE_APPEND);
        self::assertTrue($log->rotate(1024));
        self::assertFileExists($this->path . '.1');
        self::assertFileDoesNotExist($this->path);
    }
}
