<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/**
 * The enquiry.php pipeline (§8.2), fail fast and in spec order, with the §8.4 failure policy. Pure apart
 * from its collaborators, so PHPUnit drives it with Request objects instead of HTTP.
 */
final class EnquiryHandler
{
    public const BODY_LIMIT = 16384;
    private const MIN_FILL_MS = 2500;
    private const UUID = '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iD';

    private ?\PDO $pdo = null;

    /** @param \Closure(): \PDO $connect opened lazily; may throw PDOException when the DB is down */
    public function __construct(
        private readonly Config $config,
        private readonly Validator $validator,
        private readonly TurnstileVerifier $turnstile,
        private readonly \Closure $connect,
        private readonly LeadNotifier $notifier,
        private readonly Log $log,
        private readonly Clock $clock,
    ) {
    }

    private function pdo(): \PDO
    {
        return $this->pdo ??= ($this->connect)();
    }

    public function handle(Request $r): Response
    {
        if ($r->method !== 'POST') {
            return Response::json(405, ['ok' => false], ['Allow' => 'POST']);
        }
        if ($r->tooLarge || strlen($r->body) > self::BODY_LIMIT) {
            return Response::json(413, ['ok' => false]);
        }
        if ($r->mediaType() !== 'application/json') {
            return Response::json(415, ['ok' => false]);
        }
        if (!$this->originAllowed($r)) {
            $this->log->event('origin_rejected', ['status' => 403]);
            return Response::json(403, ['ok' => false, 'errors' => ['origin' => 'forbidden']]);
        }
        try {
            $d = json_decode($r->body, true, 4, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            return Response::json(400, ['ok' => false]);
        }
        if (!is_array($d) || !str_starts_with(ltrim($r->body), '{')) {
            return Response::json(400, ['ok' => false]);
        }

        // Bots get a fake success and nothing is stored.
        if (($d['website'] ?? '') !== '') {
            $this->log->event('honeypot', ['status' => 204]);
            return Response::json(204);
        }
        $fill = $d['fillMs'] ?? null;
        if (!is_int($fill) || $fill < self::MIN_FILL_MS) {
            $this->log->event('fast_fill', ['status' => 204]);
            return Response::json(204);
        }

        $now = $this->clock->now();
        $ipHash = hash_hmac('sha256', 'ip|' . $r->ip, $this->config->pepper(), true);
        try {
            $wait = (new RateLimiter($this->pdo(), $this->config->pepper(), $this->config->rateLimits()))
                ->hit($r->ip, $now->getTimestamp());
        } catch (\PDOException) {
            // A lead must survive a DB outage (§8.4): skip the limiter and let the insert fail over to email.
            $this->log->event('ratelimit_db_fail', ['status' => 0]);
            $wait = 0;
        }
        if ($wait > 0) {
            $this->log->event('rate_limited', ['status' => 429]);
            return Response::json(429, ['ok' => false], ['Retry-After' => (string) $wait]);
        }

        $result = $this->validator->validate($d, $now);
        $uuid = is_string($d['clientUuid'] ?? null) && preg_match(self::UUID, $d['clientUuid']) === 1
            ? strtolower($d['clientUuid']) : null;
        if (!$result['ok'] || $uuid === null) {
            $errors = $result['ok'] ? [] : $result['errors'];
            if ($uuid === null) {
                $errors['clientUuid'] = 'invalid';
            }
            $this->log->event('invalid', ['status' => 422, 'code' => implode(',', array_keys($errors))]);
            return Response::json(422, ['ok' => false, 'errors' => $errors]);
        }

        $token = is_string($d['cf-turnstile-response'] ?? null) ? $d['cf-turnstile-response'] : '';
        // A fresh idempotency key per request, never the client's uuid: Cloudflare accepts a token again with the
        // same key, so a client-chosen key would let one solve replay for 300 s (Phase 4 security review).
        $key = self::uuid4();
        if (!$this->turnstile->verify($token, $r->ip, $key)) {
            $why = $this->turnstile instanceof CloudflareTurnstile && $this->turnstile->lastReason !== ''
                ? ':' . $this->turnstile->lastReason : '';
            $this->log->event('turnstile_failed', ['status' => 403, 'code' => $token === '' ? 'missing' : 'rejected' . $why]);
            return Response::json(403, ['ok' => false, 'errors' => ['turnstile' => 'failed']]);
        }

        $ref = 'PT-' . strtoupper(substr(str_replace('-', '', $uuid), 0, 8)); // never the client's ref
        $row = $this->row($result['value'], $d, $uuid, $ref, $ipHash, $r->userAgent);

        try {
            $repo = new LeadRepository($this->pdo());
            // More than 3 enquiries from one mobile in 24 h: keep the lead, skip the email (§8.4).
            $row['email_status'] = !$this->notifier->enabled() ? 'skipped'
                : ($repo->countRecentByMobile((string) $row['mobile']) >= 3 ? 'skipped' : 'pending');
            if (!$repo->insert($row)) {
                $this->log->event('duplicate', ['status' => 200, 'ref' => $ref]);
                return Response::json(200, ['ok' => true, 'ref' => $ref, 'duplicate' => true]);
            }
        } catch (\PDOException) {
            $this->log->event('db_fail', ['status' => 0, 'ref' => $ref]);
            if ($this->notifier->send($row)) {
                $this->log->event('stored_by_email', ['status' => 202, 'ref' => $ref]);
                return Response::json(202, ['ok' => true, 'ref' => $ref, 'stored' => false]);
            }
            $this->log->event('lead_not_saved', ['status' => 503, 'ref' => $ref]);
            return Response::json(503, ['ok' => false]);
        }

        $this->log->event('stored', ['status' => 201, 'ref' => $ref, 'code' => $row['email_status']]);
        $response = Response::json(201, ['ok' => true, 'ref' => $ref]);
        if ($row['email_status'] !== 'pending') {
            return $response;
        }
        return $response->then(function () use ($repo, $row, $uuid, $ref): void {
            $sent = $this->notifier->send($row);
            try {
                $repo->setEmailStatus($uuid, $sent ? 'sent' : 'failed', true);
            } catch (\PDOException) {
                // The row stays 'pending'; the cron resends it after 10 min (a possible duplicate email).
                $this->log->event('email_status_fail', ['ref' => $ref, 'code' => $sent ? 'sent' : 'failed']);
                return;
            }
            $this->log->event($sent ? 'email_sent' : 'email_failed', ['ref' => $ref, 'attempts' => 1]);
        });
    }

    private static function uuid4(): string
    {
        $b = random_bytes(16);
        $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
        $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
    }

    private function originAllowed(Request $r): bool
    {
        $allowed = $this->config->allowedOrigins();
        if ($r->origin !== null) {
            return in_array($r->origin, $allowed, true);
        }
        foreach ($allowed as $o) {
            if ($r->referer !== null && ($r->referer === $o || str_starts_with($r->referer, $o . '/'))) {
                return true;
            }
        }
        return false;
    }

    /**
     * @param array<string, mixed>    $v validated enquiry
     * @param array<array-key, mixed> $d raw request
     * @return array<string, scalar|null>
     */
    private function row(array $v, array $d, string $uuid, string $ref, string $ipHash, ?string $ua): array
    {
        $tag = static fn (string $k): ?string => is_string($d[$k] ?? null) && preg_match('/^[A-Za-z0-9._-]{1,100}$/D', $d[$k]) === 1
            ? $d[$k] : null;
        $path = is_string($d['pagePath'] ?? null) && preg_match('#^/[\x21-\x7E]{0,199}$#D', $d['pagePath']) === 1
            ? $d['pagePath'] : null;
        /** @var list<string> $packages */
        $packages = $v['packageIds'];
        $notes = $v['notes'];
        return [
            'client_uuid' => $uuid,
            'ref' => $ref,
            'trip_type' => $v['tripType'],
            'customer_name' => $v['customerName'],
            'mobile' => $v['mobile'],
            'pickup_location' => $v['pickupLocation'],
            'destination_id' => $v['destinationId'],
            'destination_text' => $v['destinationOther'],
            'places_to_visit' => $v['placesToVisit'],
            'pickup_date' => $v['pickupDate'],
            'pickup_time' => $v['pickupTime'],
            'return_date' => $v['returnDate'],
            'passengers' => $v['passengers'],
            'vehicle_pref' => $v['vehicle'],
            'package_ids' => $packages === [] ? null : json_encode($packages),
            'notes' => $notes === '' ? null : $notes,
            'utm_source' => $tag('utmSource'),
            'utm_medium' => $tag('utmMedium'),
            'utm_campaign' => $tag('utmCampaign'),
            'page_path' => $path,
            'cta' => $v['cta'],
            'ip_hash' => $ipHash,
            'user_agent' => $ua === null ? null : mb_substr(mb_scrub($ua, 'UTF-8'), 0, 255, 'UTF-8'),
            'email_status' => 'pending',
        ];
    }
}
