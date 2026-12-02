<?php
declare(strict_types=1);

namespace Pt;

use PHPMailer\PHPMailer\PHPMailer;

defined('PT_APP') or exit;

/** PHPMailer over SMTP (§8.5; Gmail SMTP with an app password per DECISIONS P10). */
final class SmtpNotifier implements LeadNotifier
{
    /** @param array{host: string, port: int, user: string, pass: string, from: string, from_name: string} $smtp */
    public function __construct(
        private readonly array $smtp,
        private readonly string $to,
        private readonly EmailBody $email,
    ) {
    }

    public function enabled(): bool
    {
        return $this->to !== '' && $this->smtp['host'] !== '' && $this->smtp['from'] !== '';
    }

    public function send(array $row): bool
    {
        if (!$this->enabled()) {
            return false;
        }
        $m = new PHPMailer(true);
        try {
            $m->isSMTP();
            $m->Host = $this->smtp['host'];
            $m->Port = $this->smtp['port'];
            $m->SMTPSecure = $this->smtp['port'] === 465 ? PHPMailer::ENCRYPTION_SMTPS : PHPMailer::ENCRYPTION_STARTTLS;
            $m->SMTPAuth = $this->smtp['user'] !== '';
            $m->Username = $this->smtp['user'];
            $m->Password = $this->smtp['pass'];
            $m->Timeout = 10;
            $m->CharSet = PHPMailer::CHARSET_UTF8;
            $m->setFrom($this->smtp['from'], $this->smtp['from_name']);
            $m->addAddress($this->to);
            $m->isHTML(false);
            $m->Subject = $this->email->subject($row);
            $m->Body = $this->email->body($row);
            return $m->send();
        } catch (\Throwable) {
            return false;
        }
    }
}
