<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/** The parts of an HTTP request the enquiry pipeline looks at (§8.2). */
final class Request
{
    public function __construct(
        public readonly string $method,
        public readonly string $contentType = '',
        public readonly string $body = '',
        public readonly bool $tooLarge = false,
        public readonly ?string $origin = null,
        public readonly ?string $referer = null,
        public readonly string $ip = '',
        public readonly ?string $userAgent = null,
    ) {
    }

    /**
     * Reads at most $limit bytes of the body, so an oversized upload is never buffered whole.
     *
     * @param int<0, max> $limit
     */
    public static function fromGlobals(int $limit): self
    {
        $h = static fn (string $k): ?string => isset($_SERVER[$k]) && is_string($_SERVER[$k]) ? $_SERVER[$k] : null;
        $method = $h('REQUEST_METHOD') ?? 'GET';
        $length = $h('CONTENT_LENGTH');
        $tooLarge = $length !== null && ctype_digit($length) && (int) $length > $limit;
        $body = '';
        if ($method === 'POST' && !$tooLarge) {
            $read = file_get_contents('php://input', false, null, 0, $limit + 1);
            $body = $read === false ? '' : $read;
            $tooLarge = strlen($body) > $limit;
        }
        return new self(
            method: $method,
            contentType: $h('CONTENT_TYPE') ?? '',
            body: $tooLarge ? '' : $body,
            tooLarge: $tooLarge,
            origin: $h('HTTP_ORIGIN'),
            referer: $h('HTTP_REFERER'),
            ip: $h('REMOTE_ADDR') ?? '',
            userAgent: $h('HTTP_USER_AGENT'),
        );
    }

    /** "application/json; charset=utf-8" → "application/json". */
    public function mediaType(): string
    {
        return strtolower(trim(explode(';', $this->contentType, 2)[0]));
    }
}
