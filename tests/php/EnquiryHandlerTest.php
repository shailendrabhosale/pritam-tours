<?php
declare(strict_types=1);

namespace Pt\Tests;

use Pt\Catalog;
use Pt\Clock;
use Pt\Config;
use Pt\EnquiryHandler;
use Pt\FakeTurnstile;
use Pt\Log;
use Pt\Request;
use Pt\Response;
use Pt\TurnstileVerifier;
use Pt\Validator;

/** Every §8.2 status code and the §8.4 failure policy, against the real MariaDB service (§13). */
final class EnquiryHandlerTest extends DbTestCase
{
    private const NOW = '2026-12-02T06:30:00Z'; // 12:00 IST
    private const ORIGIN = 'https://pritamtours.in';
    private string $logFile;
    private RecordingNotifier $mail;

    protected function setUp(): void
    {
        parent::setUp();
        $this->logFile = sys_get_temp_dir() . '/pt-handler-' . bin2hex(random_bytes(4)) . '.log';
        $this->mail = new RecordingNotifier();
    }

    protected function tearDown(): void
    {
        @unlink($this->logFile);
    }

    /**
     * @param array<string, mixed> $patch
     * @return array<string, mixed>
     */
    private static function lead(array $patch = []): array
    {
        return $patch + [
            'tripType' => 'one_way', 'pickupLocation' => 'Swargate', 'destinationId' => 'alibaug',
            'destinationOther' => null, 'placesToVisit' => null, 'pickupDate' => '2026-12-05', 'pickupTime' => '09:00',
            'returnDate' => null, 'passengers' => 2, 'vehicle' => 'suggest', 'packageIds' => [], 'cta' => 'vehicle-tt_12',
            'customerName' => 'Test Customer', 'mobile' => '9876543210', 'notes' => '', 'website' => '',
            'clientUuid' => '1a2b3c4d-0000-4000-8000-000000000001', 'fillMs' => 9000, 'pagePath' => '/',
            'utmSource' => 'insta', 'cf-turnstile-response' => 'token',
        ];
    }

    /**
     * @param array<string, mixed> $body
     * @param array<string, mixed> $over Request constructor arguments
     */
    private static function post(array $body = [], array $over = []): Request
    {
        $json = json_encode($body === [] ? self::lead() : $body);
        return new Request(...$over + [
            'method' => 'POST', 'contentType' => 'application/json', 'body' => (string) $json,
            'origin' => self::ORIGIN, 'ip' => '203.0.113.7', 'userAgent' => 'PHPUnit',
        ]);
    }

    private function handler(?\Closure $connect = null, bool $turnstile = true, ?Config $config = null, ?TurnstileVerifier $verifier = null): EnquiryHandler
    {
        $config ??= $this->config;
        return new EnquiryHandler(
            $config,
            new Validator(Catalog::load(dirname(__DIR__, 2) . '/src/data/catalog.json')),
            $verifier ?? new FakeTurnstile($turnstile),
            $connect ?? fn (): \PDO => $this->db(),
            $this->mail,
            new Log($this->logFile),
            new Clock(new \DateTimeImmutable(self::NOW)),
        );
    }

    private function call(Request $r, ?EnquiryHandler $h = null): Response
    {
        $res = ($h ?? $this->handler())->handle($r);
        if ($res->after !== null) {
            ($res->after)();
        }
        return $res;
    }

    /** @return array<string, mixed>|null */
    private function row(): ?array
    {
        $r = $this->q('SELECT * FROM enquiries')->fetch();
        return $r === false ? null : $r;
    }

    public function test405ForGet(): void
    {
        $res = $this->call(new Request('GET'));
        self::assertSame(405, $res->status);
        self::assertSame('POST', $res->headers['Allow']);
    }

    public function test413ForOversizedBody(): void
    {
        self::assertSame(413, $this->call(self::post([], ['tooLarge' => true]))->status);
        self::assertSame(413, $this->call(self::post([], ['body' => str_repeat('x', 20 * 1024)]))->status);
    }

    public function test415ForNonJson(): void
    {
        self::assertSame(415, $this->call(self::post([], ['contentType' => 'text/plain']))->status);
        self::assertSame(201, $this->call(self::post([], ['contentType' => 'Application/JSON; charset=utf-8']))->status);
    }

    public function test403ForForeignOrigin(): void
    {
        self::assertSame(403, $this->call(self::post([], ['origin' => 'https://evil.example']))->status);
        self::assertSame(403, $this->call(self::post([], ['origin' => 'null']))->status);
        self::assertSame(403, $this->call(self::post([], ['origin' => null, 'referer' => 'https://pritamtours.in.evil.example/']))->status);
        self::assertSame(403, $this->call(self::post([], ['origin' => null]))->status);
        self::assertNull($this->row());
    }

    public function testRefererFallsBackWhenOriginIsAbsent(): void
    {
        self::assertSame(201, $this->call(self::post([], ['origin' => null, 'referer' => 'https://pritamtours.in/destinations/']))->status);
    }

    public function test400ForBadJson(): void
    {
        self::assertSame(400, $this->call(self::post([], ['body' => '{"a":']))->status);
        self::assertSame(400, $this->call(self::post([], ['body' => '[1,2]']))->status);
        self::assertSame(400, $this->call(self::post([], ['body' => '{"a":{"b":{"c":{"d":1}}}}']))->status, 'depth > 4');
    }

    public function test204HoneypotStoresNothing(): void
    {
        $res = $this->call(self::post(self::lead(['website' => 'http://spam'])));
        self::assertSame(204, $res->status);
        self::assertNull($this->row());
        self::assertSame([], $this->mail->sent);
    }

    public function test204FastFillStoresNothing(): void
    {
        self::assertSame(204, $this->call(self::post(self::lead(['fillMs' => 2499])))->status);
        self::assertSame(204, $this->call(self::post(self::lead(['fillMs' => '9000'])))->status);
        self::assertNull($this->row());
    }

    public function test429AfterFiveInTenMinutesWithRetryAfter(): void
    {
        for ($i = 0; $i < 5; $i++) {
            $uuid = sprintf('1a2b3c4d-0000-4000-8000-%012d', $i);
            self::assertSame(201, $this->call(self::post(self::lead(['clientUuid' => $uuid, 'mobile' => '98765432' . (10 + $i)])))->status);
        }
        $res = $this->call(self::post(self::lead(['clientUuid' => '1a2b3c4d-0000-4000-8000-000000000099'])));
        self::assertSame(429, $res->status);
        // 06:30:00Z sits on a 10-minute boundary, so the window ends 600 s later.
        self::assertSame('600', $res->headers['Retry-After']);
        $other = self::post(self::lead(['clientUuid' => '1a2b3c4d-0000-4000-8000-000000000098']), ['ip' => '198.51.100.9']);
        self::assertSame(201, $this->call($other)->status, 'another IP is unaffected');
    }

    public function test422WithFieldCodes(): void
    {
        $res = $this->call(self::post(self::lead(['mobile' => '12345', 'pickupDate' => '2026-02-31', 'clientUuid' => 'nope'])));
        self::assertSame(422, $res->status);
        $errors = $res->body['errors'] ?? null;
        self::assertIsArray($errors);
        ksort($errors);
        self::assertSame(['clientUuid' => 'invalid', 'mobile' => 'invalid', 'pickupDate' => 'invalid'], $errors);
    }

    public function testTrailingNewlinesAreNotAcceptedByTheAnchors(): void
    {
        $res = $this->call(self::post(self::lead(['clientUuid' => "1a2b3c4d-0000-4000-8000-000000000001\n"])));
        self::assertSame(422, $res->status);
        self::assertSame('invalid', $res->body['errors']['clientUuid'] ?? null);

        $this->call(self::post(self::lead(['pagePath' => "/x\n", 'utmSource' => "insta\n"])));
        $row = $this->row();
        self::assertNotNull($row);
        self::assertNull($row['page_path']);
        self::assertNull($row['utm_source']);
    }

    public function testQueryFailureAfterAGoodConnectAlsoFallsBackToEmail(): void
    {
        // Connects fine, but the tables are missing: every query throws, as on max_user_connections mid-request.
        $db = $this->config->db();
        $noTables = fn (): \PDO => \Pt\LeadRepository::connect(['dsn' => str_replace('dbname=pritam_test', 'dbname=mysql', $db['dsn'])] + $db);
        $res = $this->call(self::post(), $this->handler($noTables));
        self::assertSame(202, $res->status);
        self::assertCount(1, $this->mail->sent);
    }

    public function testTurnstileIdempotencyKeyIsFreshPerRequestNotTheClientUuid(): void
    {
        $spy = new class () implements TurnstileVerifier {
            /** @var list<string> */
            public array $keys = [];

            public function verify(string $token, string $ip, string $idempotencyKey): bool
            {
                $this->keys[] = $idempotencyKey;
                return true;
            }
        };
        $this->call(self::post(), $this->handler(verifier: $spy));
        $this->call(self::post(), $this->handler(verifier: $spy));
        $keys = $spy->keys;
        self::assertCount(2, $keys);
        self::assertNotSame($keys[0], $keys[1]);
        foreach ($keys as $k) {
            self::assertMatchesRegularExpression('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/D', $k);
            self::assertNotSame('1a2b3c4d-0000-4000-8000-000000000001', $k);
        }
    }

    public function test403TurnstileWithTheBodyTheOutboxReads(): void
    {
        $res = $this->call(self::post(), $this->handler(turnstile: false));
        self::assertSame(403, $res->status);
        self::assertSame(['ok' => false, 'errors' => ['turnstile' => 'failed']], $res->body);
        self::assertNull($this->row());
    }

    public function test201StoresTheLeadAndEmailsWithSource(): void
    {
        $res = $this->call(self::post(self::lead(['clientUuid' => '1A2B3C4D-0000-4000-8000-000000000001', 'ref' => 'PT-FORGED00'])));
        self::assertSame(201, $res->status);
        self::assertSame(['ok' => true, 'ref' => 'PT-1A2B3C4D'], $res->body);
        $row = $this->row();
        self::assertNotNull($row);
        self::assertSame('1a2b3c4d-0000-4000-8000-000000000001', $row['client_uuid']);
        self::assertSame('PT-1A2B3C4D', $row['ref'], 'the server recomputes the ref');
        self::assertSame('vehicle-tt_12', $row['cta']);
        self::assertSame('insta', $row['utm_source']);
        self::assertSame('sent', $row['email_status']);
        self::assertSame(1, (int) $row['email_attempts']);
        self::assertSame(32, strlen((string) $row['ip_hash']));
        self::assertNotContains('203.0.113.7', $row);
        self::assertCount(1, $this->mail->sent);
    }

    public function testUnknownCtaIsStoredAsNull(): void
    {
        $this->call(self::post(self::lead(['cta' => 'made-up'])));
        $row = $this->row();
        self::assertNotNull($row);
        self::assertArrayHasKey('cta', $row);
        self::assertNull($row['cta']);
    }

    public function test200ForADuplicateUuid(): void
    {
        $this->call(self::post());
        $res = $this->call(self::post());
        self::assertSame(200, $res->status);
        self::assertSame(['ok' => true, 'ref' => 'PT-1A2B3C4D', 'duplicate' => true], $res->body);
        self::assertSame(1, (int) $this->q('SELECT COUNT(*) FROM enquiries')->fetchColumn());
        self::assertCount(1, $this->mail->sent, 'no second email');
    }

    public function testFailedEmailIsMarkedForTheCron(): void
    {
        $this->mail->succeed = false;
        self::assertSame(201, $this->call(self::post())->status);
        self::assertSame('failed', $this->row()['email_status'] ?? null);
    }

    public function testPerMobileThrottleSkipsTheFourthEmail(): void
    {
        $ip = 0;
        foreach (range(1, 4) as $i) {
            $uuid = sprintf('1a2b3c4d-0000-4000-8000-%012d', $i);
            self::assertSame(201, $this->call(self::post(self::lead(['clientUuid' => $uuid]), ['ip' => '203.0.113.' . (++$ip)]))->status);
        }
        self::assertCount(3, $this->mail->sent);
        $statuses = $this->q('SELECT email_status FROM enquiries ORDER BY id')->fetchAll(\PDO::FETCH_COLUMN);
        self::assertSame(['sent', 'sent', 'sent', 'skipped'], $statuses);
    }

    public function testNoOwnerEmailMeansSkipped(): void
    {
        $this->mail = new RecordingNotifier(enabled: false);
        self::assertSame(201, $this->call(self::post())->status);
        self::assertSame('skipped', $this->row()['email_status'] ?? null);
    }

    public function testDbDownFallsBackToEmailWith202(): void
    {
        $down = static fn (): \PDO => throw new \PDOException('down');
        $res = $this->call(self::post(), $this->handler($down));
        self::assertSame(202, $res->status);
        self::assertSame(['ok' => true, 'ref' => 'PT-1A2B3C4D', 'stored' => false], $res->body);
        self::assertSame('Test Customer', $this->mail->sent[0]['customer_name'] ?? null);
    }

    public function testDbAndEmailDownIs503SoTheOutboxKeepsIt(): void
    {
        $this->mail->succeed = false;
        $down = static fn (): \PDO => throw new \PDOException('down');
        self::assertSame(503, $this->call(self::post(), $this->handler($down))->status);
    }

    public function testLogsCarryNoPersonalData(): void
    {
        $this->call(self::post());
        $this->call(self::post(self::lead(['mobile' => 'bad'])));
        $this->call(self::post(), $this->handler(static fn (): \PDO => throw new \PDOException('down')));
        $log = (string) file_get_contents($this->logFile);
        self::assertStringContainsString('"event":"stored"', $log);
        foreach (['Test Customer', '9876543210', '203.0.113.7', 'Swargate', 'PHPUnit'] as $pii) {
            self::assertStringNotContainsString($pii, $log);
        }
    }
}
