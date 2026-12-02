<?php
declare(strict_types=1);

namespace Pt;

defined('PT_APP') or exit;

/** A JSON response, plus optional work to run after the client has its answer (the owner email, §8.2). */
final class Response
{
    /**
     * @param array<string, mixed>|null $body
     * @param array<string, string>     $headers
     */
    public function __construct(
        public readonly int $status,
        public readonly ?array $body = null,
        public readonly array $headers = [],
        public readonly ?\Closure $after = null,
    ) {
    }

    /**
     * @param array<string, mixed>|null $body
     * @param array<string, string>     $headers
     */
    public static function json(int $status, ?array $body = null, array $headers = []): self
    {
        return new self($status, $body, $headers);
    }

    public function then(\Closure $after): self
    {
        return new self($this->status, $this->body, $this->headers, $after);
    }

    public function emit(): void
    {
        http_response_code($this->status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        foreach ($this->headers as $name => $value) {
            header("$name: $value");
        }
        if ($this->body !== null && $this->status !== 204) {
            echo json_encode($this->body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        }
        if ($this->after !== null) {
            ignore_user_abort(true);
            if (function_exists('litespeed_finish_request')) {
                litespeed_finish_request();
            } elseif (function_exists('fastcgi_finish_request')) {
                fastcgi_finish_request();
            } else {
                while (ob_get_level() > 0) {
                    ob_end_flush();
                }
                flush();
            }
            ($this->after)();
        }
    }
}
