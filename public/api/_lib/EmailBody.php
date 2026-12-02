<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * Subject and plain-text body of the owner email (§8.5). The subject uses only whitelisted values and the
 * ref, so user input never reaches a header. The body carries every field plus "Source: <cta>".
 */
final class EmailBody
{
    public function __construct(private readonly Catalog $cat)
    {
    }

    /** @param array<string, scalar|null> $row */
    public function subject(array $row): string
    {
        $trip = $this->cat->trips[(string) $row['trip_type']] ?? 'Trip';
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', (string) $row['pickup_date']);
        $ref = preg_match('/^PT-[0-9A-F]{8}$/', (string) $row['ref']) === 1 ? (string) $row['ref'] : 'PT-?';
        return sprintf('New enquiry %s · %s · %s', $ref, $trip, $date === false ? '' : $date->format('d M'));
    }

    /** @param array<string, scalar|null> $row */
    public function body(array $row): string
    {
        $v = static fn (string $k): string => (string) ($row[$k] ?? '');
        $indent = static fn (string $s): string => str_replace("\n", "\n  ", $s);
        $date = \DateTimeImmutable::createFromFormat('!Y-m-d', $v('pickup_date'));
        $time = \DateTimeImmutable::createFromFormat('!H:i', substr($v('pickup_time'), 0, 5));
        $lines = [
            'New trip enquiry from the website.',
            '',
            'Ref: ' . $v('ref'),
            'Trip: ' . ($this->cat->trips[$v('trip_type')] ?? $v('trip_type')),
            'Name: ' . $v('customer_name'),
            'Mobile: ' . $v('mobile'),
            'Pickup: ' . $indent($v('pickup_location')),
        ];
        if ($v('trip_type') === 'sightseeing') {
            $lines[] = 'Places: ' . $indent($v('places_to_visit'));
        } else {
            $drop = $v('destination_id') === 'other' ? $v('destination_text') : ($this->cat->destinations[$v('destination_id')] ?? $v('destination_id'));
            $lines[] = 'Drop: ' . $drop;
        }
        $lines[] = 'Date: ' . ($date ? $date->format('d M Y') : $v('pickup_date')) . ', ' . ($time ? $time->format('g:i A') : $v('pickup_time'));
        if ($v('return_date') !== '') {
            $r = \DateTimeImmutable::createFromFormat('!Y-m-d', $v('return_date'));
            $lines[] = 'Return: ' . ($r ? $r->format('d M Y') : $v('return_date'));
        }
        $lines[] = 'Passengers: ' . $v('passengers');
        $lines[] = 'Vehicle: ' . ($this->cat->vehicles[$v('vehicle_pref')]['label'] ?? $v('vehicle_pref'));
        $packages = json_decode($v('package_ids') ?: '[]', true);
        if (is_array($packages) && $packages !== []) {
            $lines[] = 'Packages: ' . implode(', ', array_map(fn ($id): string => $this->cat->packages[(string) $id] ?? (string) $id, $packages));
        }
        if ($v('notes') !== '') {
            $lines[] = 'Notes: ' . $indent($v('notes'));
        }
        $lines[] = '';
        $lines[] = 'Source: ' . ($v('cta') ?: 'unknown');
        $lines[] = 'Page: ' . ($v('page_path') ?: 'unknown');
        $campaign = array_filter([$v('utm_source'), $v('utm_medium'), $v('utm_campaign')]);
        if ($campaign !== []) {
            $lines[] = 'Campaign: ' . implode(' / ', $campaign);
        }
        $lines[] = '';
        $lines[] = 'Reply on WhatsApp or call the customer. The website has not promised a fare or a vehicle.';
        return implode("\n", $lines) . "\n";
    }
}
