<?php
declare(strict_types=1);

namespace Pt\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Pt\Catalog;
use Pt\Validator;

/** §7.4 rule parity: the same golden fixtures Vitest runs through enquiry-rules.ts. */
final class ValidatorParityTest extends TestCase
{
    /** @return iterable<string, array{array<string, mixed>}> */
    public static function fixtures(): iterable
    {
        foreach (glob(dirname(__DIR__) . '/fixtures/enquiries/*.json') ?: [] as $file) {
            /** @var array<string, mixed> $fx */
            $fx = json_decode((string) file_get_contents($file), true, 16, JSON_THROW_ON_ERROR);
            yield basename($file) => [$fx];
        }
    }

    /** @param array<string, mixed> $fx */
    #[DataProvider('fixtures')]
    public function testFixture(array $fx): void
    {
        $v = new Validator(Catalog::load(dirname(__DIR__, 2) . '/src/data/catalog.json'));
        /** @var array<string, mixed> $input */
        $input = $fx['input'];
        $r = $v->validate($input, new \DateTimeImmutable((string) $fx['now']));
        if (isset($fx['errors'])) {
            self::assertFalse($r['ok']);
            $keys = array_keys($r['errors']);
            sort($keys);
            self::assertSame($fx['errors'], $keys);
        } else {
            self::assertTrue($r['ok'], json_encode($r) ?: '');
            self::assertSame($fx['expected'], $r['value']);
        }
    }
}
