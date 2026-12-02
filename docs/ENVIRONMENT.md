# Environment — Hostinger (observed)

Source: read-only calls through the Hostinger connector (Hostinger API) on 2026-12-02. Nothing was changed on the account.
Rows the API cannot show are marked **UNVERIFIED** and still need hPanel or the temporary `diag-<random>.php` (MASTER_PROMPT §3).

## Account

| Item | Observed |
|---|---|
| Hosting plan | `hostinger_starter_v6` (Single), active since 2026-12-01 |
| Websites on the account | 1: `pritamtours.in` (main vhost, enabled, no app detected yet) |
| Document root | `/home/u606956177/domains/pritamtours.in/public_html` (matches the expected pattern) |
| Domain registrar | Hostinger; registered 2026-12-01, **expires 2027-12-01** (OPEN_QUESTIONS #10: registered and DNS-managed at Hostinger) |
| DNS | Hostinger nameservers/zone (see below) |

## §3 constraint rows

| Item | Expected | Observed |
|---|---|---|
| Runtime | PHP 8.x + MySQL | PHP **8.3.37** active. Offered: 7.3–8.5 (8.4 and 8.5 available). Pin CI to the minor chosen here. |
| PHP extensions | pdo_mysql, mbstring, intl, curl, openssl, json | All present: `nd_pdo_mysql`, `mbstring`, `intl` enabled; `curl`, `openssl`, `json` built in. `sodium` is **disabled**. |
| `open_basedir` | ? | Empty by default (not restricted at the php.ini level). Confirm with diag that PHP can read the parent of `public_html`. |
| `disable_functions` | — | Includes `exec`, `shell_exec`, `system`, `passthru`, `popen`, `proc_open`, `mb_send_mail`. PHPMailer over SMTP is unaffected. |
| `date.timezone` | — | `UTC` (matches §8: store UTC, convert with `Asia/Kolkata` in code). |
| `display_errors` / `log_errors` / `expose_php` | — | Off / **Off** / **On** (defaults). Consider `log_errors=On`, `expose_php=Off`. |
| SSL | — | **Active**, Hostinger lifetime cert (`hssl`), current cert valid to 2027-03-01 (auto-renewed). |
| Force HTTPS toggle | exists? | **Exists and is ON** (`is_https_redirect_enabled: true`). Do not add a second HTTPS redirect in `.htaccess`. |
| CDN | listed | **ON.** Apex `ALIAS → pritamtours.in.cdn.hstgr.net`, `www CNAME → www.pritamtours.in.cdn.hstgr.net`. Affects `REMOTE_ADDR` for the rate limiter (§8): **UNVERIFIED** which header carries the client IP; check with diag. |
| Server page cache | — | Off; cacheless mode off. |
| MySQL databases | 2 | **0 created so far.** Engine/version **UNVERIFIED** (`SELECT VERSION()` in phpMyAdmin). |
| Cron | unlimited | **0 jobs so far.** PHP CLI binary path **UNVERIFIED**. |
| Mailbox | unclear | **Starter Business Email — FREE TRIAL**, 1 seat, **ends 2027-01-01**. 0 mailboxes created. Decision needed before relying on `enquiries@pritamtours.in` (§8.5). |
| Email DNS | SPF/DKIM/DMARC | Already present: SPF `include:_spf.mail.hostinger.com ~all`; DKIM CNAMEs `hostingermail-a/b/c`; DMARC `p=none`; MX `mx1/mx2.hostinger.com`. |
| FTP | 1 account, FTPS | `ftp.pritamtours.in` → `193.203.185.150`. Account, root path and FTPS support **UNVERIFIED**. |
| SSH | not included | **UNVERIFIED** (not exposed by the API). |
| Git deploy | included | Available through the API (`hosting_deploy`, static type). No repositories linked yet. |
| Storage / inodes | 10 GB / 200k | **UNVERIFIED**. |
| Subdomains | 2 | **UNVERIFIED**; no `staging` record in DNS yet. |
| Web server | LiteSpeed | **UNVERIFIED** (check `Server` header on staging). |
