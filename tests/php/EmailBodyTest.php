<?php
declare(strict_types=1);

namespace Pt\Tests;

use PHPUnit\Framework\TestCase;
use Pt\Catalog;
use Pt\EmailBody;

final class EmailBodyTest extends TestCase
{
    private static function email(): EmailBody
    {
        return new EmailBody(Catalog::load(dirname(__DIR__, 2) . '/src/data/catalog.json'));
    }

    /**
     * @param array<string, scalar|null> $patch
     * @return array<string, scalar|null>
     */
    private static function row(array $patch = []): array
    {
        return $patch + [
            'ref' => 'PT-1A2B3C4D', 'trip_type' => 'round_trip', 'customer_name' => 'Test Customer', 'mobile' => '9876543210',
            'pickup_location' => 'FC Road', 'destination_id' => 'mahabaleshwar', 'destination_text' => null,
            'places_to_visit' => null, 'pickup_date' => '2026-12-05', 'pickup_time' => '07:30:00', 'return_date' => '2026-12-07',
            'passengers' => 4, 'vehicle_pref' => 'seat_7', 'package_ids' => null, 'notes' => "Two kids.\nChild seat.",
            'cta' => 'destination-mahabaleshwar', 'page_path' => '/destinations/', 'utm_source' => 'insta',
            'utm_medium' => null, 'utm_campaign' => null,
        ];
    }

    public function testSubjectUsesOnlyRefTripAndDate(): void
    {
        self::assertSame('New enquiry PT-1A2B3C4D · Round Trip · 05 Dec', self::email()->subject(self::row()));
        self::assertSame('New enquiry PT-? · Round Trip · 05 Dec', self::email()->subject(self::row(['ref' => "PT-X\r\nBcc: a@b"])));
    }

    public function testBodyCarriesEveryFieldAndTheSource(): void
    {
        $b = self::email()->body(self::row());
        foreach ([
            'Ref: PT-1A2B3C4D', 'Trip: Round Trip', 'Name: Test Customer', 'Mobile: 9876543210', 'Pickup: FC Road',
            'Drop: Mahabaleshwar', 'Date: 05 Dec 2026, 7:30 AM', 'Return: 07 Dec 2026', 'Passengers: 4',
            'Vehicle: 7-seater car/SUV', "Notes: Two kids.\n  Child seat.", 'Source: destination-mahabaleshwar',
            'Page: /destinations/', 'Campaign: insta',
        ] as $line) {
            self::assertStringContainsString($line, $b);
        }
    }

    public function testUnknownSourceAndSightseeingPlaces(): void
    {
        $b = self::email()->body(self::row(['cta' => null, 'trip_type' => 'sightseeing', 'places_to_visit' => "Fort\nLake", 'return_date' => null]));
        self::assertStringContainsString('Source: unknown', $b);
        self::assertStringContainsString("Places: Fort\n  Lake", $b);
        self::assertStringNotContainsString('Drop:', $b);
        self::assertStringNotContainsString('Return:', $b);
    }
}
