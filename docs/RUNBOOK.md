# Runbook

For Shailu (developer) running pritamtours.in on Hostinger Single. Facts about the host are in [ENVIRONMENT.md](ENVIRONMENT.md); why things are built this way is in [DECISIONS.md](DECISIONS.md). Lines marked **(verify on staging)** have not been observed on the real host yet; see STATE.md → UNVERIFIED.

## 1. Secrets file (once per environment)

- Path: `<domain folder>/pt-private/config.php`, the folder **next to** `public_html` (§8.1). Create it in hPanel → File Manager; CI never uploads it. Staging has its own copy.
- Start from [config.example.php](../config.example.php). Keys: `env` (`prod` or `staging`; anything else is refused), `db` (DSN, user, password from hPanel → Databases), `turnstile` (`verifier: cloudflare` and the secret), `allowed_origins` (https only), `smtp` (Gmail SMTP with an app password, P10), `owner_email`, `ip_pepper`, `retention_days`, optional `rate_limits` and `log_path`.
- Pepper: 32 random bytes, base64. Generate it on your own machine: `php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"`. Changing it later only resets rate-limit buckets and makes old `ip_hash` values unmatchable.
- The prod guard refuses to serve (bare 503, `prod_guard` in the log) when `env` is unknown, Turnstile is fake or has no secret, any origin isn't https, or the pepper is missing or short.
- Leaving `owner_email` empty (OPEN_QUESTIONS Q1) is allowed: leads are stored with `email_status = skipped`.

## 2. Database

- Import [db/migrations/001_init.sql](../db/migrations/001_init.sql) in phpMyAdmin on each DB. It is idempotent (`CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE` of version `001`).
- `enquiries.status` is the owner's column (new → contacted → quoted → won/lost/spam). Nothing in the code reads it.
- Backups: hPanel's own. Before any manual SQL, export the table first.

## 3. Cron (hPanel → Advanced → Cron Jobs)

The `php` binary follows the website's PHP version (E24). Commands are capped at 255 characters, and hPanel keeps only the last output line, so each script prints one summary line.

| Job | Schedule | Command |
|---|---|---|
| Owner-email retry | every 15 min (`*/15 * * * *`) | `php /home/<user>/domains/pritamtours.in/public_html/api/_lib/cron/retry-email.php` |
| Purge + log rotation | daily 03:30 IST = 22:00 UTC (`0 22 * * *`) **(verify the cron timezone)** | `php /home/<user>/domains/pritamtours.in/public_html/api/_lib/cron/purge.php` |

Expected output: `retry-email: sent N, failed N` / `purge: rate_limits N, enquiries N, log kept|rotated`. `… config refused` means the prod guard tripped; `… db unavailable` means the DB connect failed.

## 4. Health and logs

- `GET /api/health.php` → `200 {"ok":true}` when the config loads and the DB answers, else `503 {"ok":false}`. No details either way.
- Log: `pt-private/logs/api.log` (JSON lines, rotated to `api.log.1` over 5 MB). It holds only event names, refs, status codes and counts, never a name, mobile or IP.

| Event | Meaning | Action |
|---|---|---|
| `stored` (`code` = email status) | Lead saved | — |
| `duplicate` | Outbox resend of a saved lead | — |
| `invalid` (`code` = field names) | 422. Many `pickupDate`/`pickupTime` ones point at visitors with wrong device clocks (§9.5) | Look for patterns |
| `turnstile_failed` (`missing`/`rejected`) | 403; the client outbox keeps the lead | A spike: check the widget and secret |
| `rate_limited` | 429 | A spike from everyone at once: see §6 (CDN address) |
| `honeypot`, `fast_fill`, `origin_rejected` | Bots | — |
| `db_fail`, `ratelimit_db_fail` | DB down or out of connections | Check hPanel; leads go by email (202) |
| `stored_by_email` | DB down, lead emailed | Re-enter it from the email if needed |
| `lead_not_saved` | DB **and** email failed (503) | The visitor's outbox retries on their next visit |
| `email_failed` / `email_sent` | Owner email result; cron retries failures 3 times within 48 h | Check SMTP if failures repeat |
| `email_status_fail` | Email went out but the row couldn't be updated; the cron may send it again | — |
| `prod_guard` (`code` = problems) | Config refused | Fix `config.php` |

## 5. Deploy and rollback

**One-time GitHub setup (Shailu):** create environments `staging` and `production` (production with a required reviewer, Q18). Per environment, secrets `FTP_HOST` (the server's `srvNNNN.hstgr.io` name, not `pritamtours.in`: the FTPS certificate is `*.hstgr.io`), `FTP_USER`, `FTP_PASSWORD`, and the variable `REMOTE_ROOT` (that site's `public_html` as the FTP account sees it; a secret `/` would mask every slash in the logs); staging also `STAGING_BASIC_AUTH` (`user:password`, used only by smoke). Variables: staging `STAGING_HTPASSWD` (absolute path of an `.htpasswd` outside the web root, created once in hPanel or with `htpasswd`) and optionally `TURNSTILE_SITEKEY_STAGING`; production `TURNSTILE_SITEKEY` (required: the production build fails without a real key).

**Staging config:** `env => 'staging'`, its own DB, `allowed_origins => ['https://staging.pritamtours.in']`, and its own real Turnstile widget (hostname `staging.pritamtours.in`; site key in the repo variable `TURNSTILE_SITEKEY_STAGING`, secret in `config.php`). Cloudflare's test keys do not work end to end: its siteverify answers hostname `example.com` with no action, and the verifier requires an allowed hostname and action `enquiry` (observed 2026-12-03: every staging submit was a 403 `errors.turnstile`). Staging lives in `public_html/staging` (E36), so its config goes in `domains/pritamtours.in/pt-private-staging/config.php`, not `pt-private/`; the staging deploy adds the pointer that finds it (P22).

**Flow:** a push to `main` runs CI; when it passes, `deploy.yml` ships CI's staging artifact (adding noindex and basic auth to `.htaccess`), then runs `smoke.sh`. Production: Actions → Deploy → Run workflow with a ref; the job builds with the production site key, uploads, keeps the build as an artifact, and runs smoke. Rollback: run it again with an older ref.


CI builds `dist/` (with `composer install --no-dev --classmap-authoritative` into `public/api/_lib/vendor`) and uploads it by FTPS: assets and PHP first, HTML last (§14). Rollback = re-run the deploy with an earlier artifact. `bootstrap.php` loads our classes from `_lib/` itself, so the vendor folder only has to provide PHPMailer (P19).

## 6. Checks after each deploy (verify on staging)

```
curl -sI https://pritamtours.in/                      # HSTS, nosniff, Referrer-Policy, Permissions-Policy, frame-ancestors, X-Frame-Options, COOP same-origin-allow-popups, no X-Powered-By, Cache-Control no-cache
curl -sI https://pritamtours.in/_astro/<any file>     # Cache-Control: public, max-age=31536000, immutable
curl -sI https://www.pritamtours.in/x/?a=1            # 301 → https://pritamtours.in/x/?a=1
curl -s -o /dev/null -w '%{http_code}' https://pritamtours.in/api/_lib/bootstrap.php   # 403 or 404
curl -s -o /dev/null -w '%{http_code}' https://pritamtours.in/api/enquiry.php          # 405
curl -s https://pritamtours.in/api/health.php                                          # {"ok":true}
```
Never POST a valid enquiry to production (§0 rule 4); `scripts/smoke.sh` (Phase 5) sends only invalid ones.

- **HTTPS:** hPanel's "Force HTTPS" toggle, not `.htaccess` (a redirect behind the CDN can loop).
- **HSTS ramp:** `max-age=300` at launch → `86400` after a week → `31536000` after a month (edit `public/.htaccess`, redeploy). No `includeSubDomains` or preload yet.
- **CDN and `REMOTE_ADDR`:** if `REMOTE_ADDR` turns out to be the CDN's address (E31), all visitors share one rate-limit bucket. Raise `rate_limits` in `config.php` as a stopgap and trust a forwarded header only from the CDN's published ranges (§8.3).
- **Compression:** check `content-encoding` (gzip/br) on HTML, CSS and JS.

## 7. Local

- `docker compose up -d db` then `docker compose run --rm php vendor/bin/phpunit` / `vendor/bin/phpstan analyse --memory-limit=1G` (Git Bash: prefix `MSYS_NO_PATHCONV=1`).
- Dev loop: `npm run dev` plus `php -S 127.0.0.1:8081 -t public` (Vite proxies `/api`).
- Built site with PHP: `php -S 127.0.0.1:8080 -t dist scripts/router.php`. `php -S` ignores `.htaccess`.

## 8. Edge-case register (§9.5)

| Case | Where it is covered |
|---|---|
| Popup blocking (iOS Safari / Chrome) | e2e `handoff › popup allowed` and `popup blocked` (all four browsers) |
| In-app browsers (Instagram, Facebook, Gmail) | Same-tab fallback + "Tap here" link: e2e `popup blocked` and `the fallback is there synchronously`. **Manual on real phones (Phase 5)** |
| Popup opened, WhatsApp not installed (desktop) | Our tab keeps the status panel: e2e `popup allowed` asserts the panel. **Manual: WhatsApp Web in Chrome, Edge, Firefox (Phase 5)** |
| COOP vs `window.open` | `public/.htaccess` sets `same-origin-allow-popups`; check-dist fails a build without it or with `same-origin`. **curl on staging** |
| Back button / bfcache | e2e `bfcache return re-enables the button and keeps the panel`. **Manual on real phones** |
| Page left open past IST midnight | e2e `a page left open past IST midnight refreshes the date min`; server re-checks (fixtures `invalid-time-now-and-return-past`, Vitest IST boundary 18:29:59Z / 18:30:00Z) |
| Wrong device clock | Server 422 is logged as `invalid` with the field names (§4 above); the WhatsApp still goes out |
| Date typed by hand / unsupported input | `pattern` on both date inputs; `Validator.php` parses with `createFromFormat('!Y-m-d')` and requires the round trip to match (fixture `invalid-impossible-date`: 2026-02-31) |
| Turnstile blocked | e2e `Turnstile blocked: the handoff still happens at once`; server 403 `errors.turnstile` → outbox keeps it (Vitest outbox matrix, PHPUnit `test403TurnstileWithTheBodyTheOutboxReads`) |
| Token expired (form open > 5 min) | `refresh-expired: auto` in `enquiry-form.ts`; a 403 keeps the outbox item (same tests). **Real token expiry: staging** |
| JS disabled | e2e `the <noscript> block offers call and a tagged WhatsApp link` |
| Very long Devanagari input | Vitest cap/trim with Devanagari; full text stored (PHPUnit parity `valid-unicode-edges`) |
| Bidi / zero-width spoofing | Vitest `NFC, controls, bidi, zero-width, spaces`; fixture `valid-sightseeing-today` (both sides) |
| www / http | www → apex 301 in `public/.htaccess`; HTTPS by hPanel toggle. **curl on staging** |
| Direct "WhatsApp us" links | Placement-tagged greeting; check-dist fails any untagged `wa.me` link; e2e `every wa.me link and CTA on … carries an allowed placement`. Explained to the owner in OWNER_GUIDE.md |
| Prefill after typing | e2e `a CTA never overwrites a field outside its own target`, `destination card … warns of the trip change` |
| Sticky bar vs content / home indicator | `padding-bottom: calc(4.25rem + env(safe-area-inset-bottom))`; e2e `never covers the footer`, `hidden over the hero and form`. **Manual on iPhone (home indicator)** |
