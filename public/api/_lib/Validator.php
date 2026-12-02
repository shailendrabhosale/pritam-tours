<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * §7.1 rules and §7.2 normalisation: the PHP twin of src/lib/enquiry-rules.ts. Both run the golden fixtures
 * in tests/fixtures/enquiries/ (§7.4), so any drift turns a test red.
 */
final class Validator
{
    private const CONTROL = '/[\x{0000}-\x{001F}\x{007F}-\x{009F}]/u';
    private const CONTROL_KEEP_NL = '/[\x{0000}-\x{0009}\x{000B}-\x{001F}\x{007F}-\x{009F}]/u';
    private const INVISIBLE = '/[\x{202A}-\x{202E}\x{2066}-\x{2069}\x{200B}-\x{200D}\x{FEFF}]/u';
    // Exactly what JS String.prototype.trim() removes: ASCII whitespace, NBSP, U+FEFF, space separators and
    // U+2028/U+2029. PHP's trim() is ASCII-only and would disagree with the client on, say, a trailing NBSP.
    private const JS_TRIM = '/^[\s\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]+|[\s\x{00A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}]+$/u';
    public const MOBILE = '/^[6-9]\d{9}$/D';

    public function __construct(private readonly Catalog $cat)
    {
    }

    /** NFC, strip controls (keeping \n in multi-line fields), bidi and zero-width, collapse spaces, trim. */
    public static function normaliseText(string $s, bool $multiline = false): string
    {
        $s = \Normalizer::normalize($s, \Normalizer::FORM_C) ?: $s;
        $s = (string) preg_replace($multiline ? self::CONTROL_KEEP_NL : self::CONTROL, '', $s);
        $s = (string) preg_replace(self::INVISIBLE, '', $s);
        $s = (string) preg_replace('/ {2,}/', ' ', $s);
        return self::jsTrim($s);
    }

    public static function jsTrim(string $s): string
    {
        return (string) preg_replace(self::JS_TRIM, '', $s);
    }

    /** The bare 10 digits for an Indian mobile number, otherwise the cleaned input. */
    public static function normaliseMobile(string $s): string
    {
        $m = (string) preg_replace('/[ ()\-]/', '', self::normaliseText($s));
        if (str_starts_with($m, '+91')) {
            return substr($m, 3);
        }
        if (strlen($m) === 12 && str_starts_with($m, '91')) {
            return substr($m, 2);
        }
        if (strlen($m) === 11 && str_starts_with($m, '0')) {
            return substr($m, 1);
        }
        return $m;
    }

    /**
     * @param array<array-key, mixed> $raw decoded request JSON; unknown keys are ignored
     * @return array{ok: true, value: array<string, mixed>}|array{ok: false, errors: array<string, string>}
     */
    public function validate(array $raw, \DateTimeImmutable $now): array
    {
        $errors = [];
        // Strings as sent; ints only where JS could send a number (passengers). Anything else is a type error
        // for that field, reported only if the field applies to the trip (as in the TS rules).
        $s = function (string $k) use ($raw, &$errors): string {
            $v = $raw[$k] ?? null;
            if ($v === null || is_string($v)) {
                return $v ?? '';
            }
            if (is_int($v) && $k === 'passengers') {
                return (string) $v;
            }
            $errors[$k] = 'invalid';
            return '';
        };
        $text = function (string $k, bool $required, bool $multiline = false) use ($s, &$errors): string {
            $v = self::normaliseText($s($k), $multiline);
            if (isset($errors[$k])) {
                return $v;
            }
            if ($v === '') {
                if ($required) {
                    $errors[$k] = 'required';
                }
            } elseif (mb_strlen($v, 'UTF-8') > $this->cat->limit($k)) {
                $errors[$k] = 'too_long';
            }
            return $v;
        };

        $trip = $s('tripType');
        if (!array_key_exists($trip, $this->cat->trips)) {
            $errors['tripType'] = 'invalid';
        }
        $needsDrop = $trip === 'one_way' || $trip === 'round_trip';

        $pickupLocation = $text('pickupLocation', true);

        $destinationId = null;
        $destinationOther = null;
        if ($needsDrop) {
            $destinationId = $s('destinationId');
            if (!isset($errors['destinationId'])) {
                if ($destinationId === '') {
                    $errors['destinationId'] = 'required';
                } elseif ($destinationId !== 'other' && !array_key_exists($destinationId, $this->cat->destinations)) {
                    $errors['destinationId'] = 'invalid';
                }
            }
            if ($destinationId === 'other') {
                $destinationOther = $text('destinationOther', true);
            }
        }
        $placesToVisit = $trip === 'sightseeing' ? $text('placesToVisit', true, true) : null;

        $ist = new \DateTimeZone('Asia/Kolkata');
        $local = $now->setTimezone($ist);
        $today = $local->format('Y-m-d');
        $last = $local->modify('+' . $this->cat->limit('daysAhead') . ' days')->format('Y-m-d');
        $date = function (string $k, string $min) use ($s, &$errors, $today, $last, $ist): string {
            $v = self::jsTrim($s($k));
            if (isset($errors[$k])) {
                return $v;
            }
            $d = \DateTimeImmutable::createFromFormat('!Y-m-d', $v, $ist);
            if ($v === '') {
                $errors[$k] = 'required';
            } elseif ($d === false || $d->format('Y-m-d') !== $v) {
                $errors[$k] = 'invalid';
            } elseif ($v < $min) {
                $errors[$k] = $k === 'returnDate' && $v >= $today ? 'before_pickup' : 'past';
            } elseif ($v > $last) {
                $errors[$k] = 'too_far';
            }
            return $v;
        };
        $pickupDate = $date('pickupDate', $today);

        $pickupTime = self::jsTrim($s('pickupTime'));
        if (!isset($errors['pickupTime'])) {
            if ($pickupTime === '') {
                $errors['pickupTime'] = 'required';
            } elseif (preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D', $pickupTime) !== 1) {
                $errors['pickupTime'] = 'invalid';
            } elseif ($pickupDate === $today && $pickupTime <= $local->format('H:i')) {
                $errors['pickupTime'] = 'past';
            }
        }

        $returnDate = null;
        if ($trip === 'round_trip') {
            $returnDate = $date('returnDate', !isset($errors['pickupDate']) ? $pickupDate : $today);
        }

        $p = self::jsTrim($s('passengers'));
        if (!isset($errors['passengers'])) {
            if ($p === '') {
                $errors['passengers'] = 'required';
            } elseif (
                preg_match('/^[1-9]\d*$/D', $p) !== 1
                || (int) $p < $this->cat->limit('passengersMin')
                || (int) $p > $this->cat->limit('passengersMax')
            ) {
                $errors['passengers'] = 'invalid';
            }
        }

        $vehicle = $s('vehicle');
        $vehicle = $vehicle === '' ? 'suggest' : $vehicle; // not ?:, which also swallows "0" (TS: || only on '')
        if (!isset($errors['vehicle']) && !array_key_exists($vehicle, $this->cat->vehicles)) {
            $errors['vehicle'] = 'invalid';
        }

        $packageIds = $raw['packageIds'] ?? [];
        if (
            !is_array($packageIds) || !array_is_list($packageIds)
            || count($packageIds) > $this->cat->limit('packageIdsMax')
            || array_filter($packageIds, fn ($id): bool => !is_string($id) || !array_key_exists($id, $this->cat->packages)) !== []
            || count(array_unique($packageIds)) !== count($packageIds)
        ) {
            $errors['packageIds'] = 'invalid';
            $packageIds = [];
        }

        $customerName = $text('customerName', true);
        $mobile = self::normaliseMobile($s('mobile'));
        if (!isset($errors['mobile'])) {
            if ($mobile === '') {
                $errors['mobile'] = 'required';
            } elseif (preg_match(self::MOBILE, $mobile) !== 1) {
                $errors['mobile'] = 'invalid';
            }
        }
        $notes = $text('notes', false, true);

        if ($errors !== []) {
            return ['ok' => false, 'errors' => $errors];
        }
        $cta = $raw['cta'] ?? null;
        /** @var list<string> $packageIds */
        return ['ok' => true, 'value' => [
            'tripType' => $trip,
            'pickupLocation' => $pickupLocation,
            'destinationId' => $destinationId,
            'destinationOther' => $destinationOther,
            'placesToVisit' => $placesToVisit,
            'pickupDate' => $pickupDate,
            'pickupTime' => $pickupTime,
            'returnDate' => $returnDate,
            'passengers' => (int) $p,
            'vehicle' => $vehicle,
            'packageIds' => $packageIds,
            // Unknown placements are stored as null, never rejected (§7.1).
            'cta' => is_string($cta) && in_array($cta, $this->cat->placements, true) ? $cta : null,
            'customerName' => $customerName,
            'mobile' => $mobile,
            'notes' => $notes,
        ]];
    }
}
