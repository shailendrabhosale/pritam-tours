<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * The whitelists the validator and email need, read from catalog.json: the same file Astro and the TS
 * rules use (scripts/sync-catalog.mjs copies it into _lib/).
 */
final class Catalog
{
    /**
     * @param array<string, string>                                    $trips
     * @param array<string, string>                                    $destinations
     * @param array<string, array{label: string, seats: int|null}>     $vehicles
     * @param array<string, string>                                    $packages
     * @param list<string>                                             $placements
     * @param array<string, int>                                       $limits
     */
    public function __construct(
        public readonly string $business,
        public readonly array $trips,
        public readonly array $destinations,
        public readonly array $vehicles,
        public readonly array $packages,
        public readonly array $placements,
        public readonly array $limits,
    ) {
    }

    public static function load(string $path): self
    {
        $raw = file_get_contents($path);
        if ($raw === false) {
            throw new \RuntimeException('catalog_missing');
        }
        $c = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
        if (!is_array($c)) {
            throw new \RuntimeException('catalog_invalid');
        }
        $list = static fn (string $k): array => is_array($c[$k] ?? null) ? $c[$k] : [];
        $map = static function (array $items, string $key, string $value): array {
            $out = [];
            foreach ($items as $i) {
                if (is_array($i) && is_string($i[$key] ?? null) && is_string($i[$value] ?? null)) {
                    $out[$i[$key]] = $i[$value];
                }
            }
            return $out;
        };
        $vehicles = [];
        foreach ($list('vehicles') as $v) {
            if (is_array($v) && is_string($v['id'] ?? null) && is_string($v['label'] ?? null)) {
                $vehicles[$v['id']] = ['label' => $v['label'], 'seats' => is_int($v['seats'] ?? null) ? $v['seats'] : null];
            }
        }
        $business = is_array($c['business'] ?? null) && is_string($c['business']['name'] ?? null) ? $c['business']['name'] : '';
        /** @var array<string, int> $limits */
        $limits = array_filter($list('limits'), 'is_int');
        return new self(
            $business,
            $map($list('tripTypes'), 'id', 'label'),
            $map($list('destinations'), 'slug', 'name'),
            $vehicles,
            $map($list('packages'), 'id', 'name'),
            array_values(array_filter($list('placements'), 'is_string')),
            $limits,
        );
    }

    public function limit(string $key): int
    {
        return $this->limits[$key] ?? throw new \RuntimeException("catalog_limit_$key");
    }
}
