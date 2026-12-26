# Runbook

For Shailu (developer) running pritamtours.in on Hostinger Single. Facts about the host are in [ENVIRONMENT.md](ENVIRONMENT.md); why things are built this way is in [DECISIONS.md](DECISIONS.md). Lines marked **(verify on staging)** have not been observed on the real host yet; see STATE.md → UNVERIFIED.

## 1. Secrets file (once per environment)

- Path: `<domain folder>/pt-private/config.php`, the folder **next to** `public_html` (§8.1). Create it in hPanel → File Manager; CI never uploads it. Staging has its own copy.
- Start from [config.example.php](../config.example.php). Keys: `env` (`prod` or `staging`; anything else is refused), `db` (DSN, user, password from hPanel → Databases), `turnstile` (`verifier: cloudflare` and the secret), `allowed_origins` (https only), `smtp` (Gmail SMTP with an app password, P10), `owner_email`, `ip_pepper`, `retention_days`, optional `rate_limits` and `log_path`.
- Pepper: 32 random bytes, base64. Generate it on your own machine: `php -r "echo base64_encode(random_bytes(32)), PHP_EOL;"`, or without PHP in any desktop browser's console (F12): `btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32))))`. Paste it straight into `config.php` and nowhere else. Changing it later only resets rate-limit buckets and makes old `ip_hash` values unmatchable.
- The prod guard refuses to serve (bare 503, `prod_guard` in the log) when `env` is unknown, Turnstile is fake or has no secret, the secret is one of Cloudflare's test secrets (`turnstile_test_secret`) or still the template's `TURNSTILE_SECRET` (`turnstile_placeholder`), any origin isn't https, or the pepper is missing or short.
- A `config.php` that can't load (missing, a syntax error, not returning an array) is also a bare 503; it logs `config_error` to `<config folder>/logs/api.log` if that `logs` folder already exists.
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

The plan allows only 2 jobs (E23): since 2026-12-05 both are production's, and staging has none (purge its test leads by hand when needed).

Expected output: `retry-email: sent N, failed N` / `purge: rate_limits N, enquiries N, log kept|rotated`. `… config refused` means the prod guard tripped (the config check below says why); `… db unavailable` means the DB connect failed.

**hPanel's form appears to add `/usr/bin/php /home/<user>/` in front of what you type** (inferred from the job list and output, not seen in the form), so enter only the part after `/home/<user>/` (e.g. `domains/pritamtours.in/public_html/api/_lib/cron/retry-email.php`). Pasting the full command doubled the prefix on staging (observed 2026-12-03 through the API: the job's output was `Could not open input file: /home/<user>//usr/bin/php`). A job created through the Hostinger API runs its command as given. Staging scripts live under `public_html/staging/api/_lib/cron/`.

**Config check (on demand, not scheduled):** a temporary every-minute job; read its output, then delete the job. Through the API the command is `/usr/bin/php /home/<user>/domains/pritamtours.in/public_html/staging/api/_lib/cron/config-check.php`; in hPanel enter only `domains/pritamtours.in/public_html/staging/api/_lib/cron/config-check.php` (production: without `staging/`). It prints one line of codes, never a value:

`config-check: env=staging guard=ok secret=real len=35 stray=0 keys=1 cf=secret_ok leads=3 last=<ts>,stored,skipped`

- `guard`: the same problem list as the endpoints (`ok` = none). `secret`: `real` (starts `0x`), `test`, `placeholder`, `empty` or `other`. `len`: its length. `stray=1`: a character outside printable ASCII (space, newline, non-breaking or zero-width space, smart quote). `keys`: how many `'secret' =>` lines the file has (2+ means the last one wins).
- `cf`: Cloudflare's answer to the secret with a junk token. `secret_ok` (only for a `real` secret) means Cloudflare knows the secret; `cf:invalid-input-secret` means it doesn't.
- `leads`: rows in `enquiries`, or `db_fail:<n>` with the MySQL error number (never the message, which names the user and host): `1045` user or password wrong, `1044`/`1049` database name wrong, `2002`/`2005` host wrong (e.g. still `DB_HOST`), `1146` tables missing (import `001_init.sql`). `last`: the log's last event (time, event, code).
- `config=<code>` alone means the file didn't load (`config_missing`, `config_invalid` or an exception class).

## 4. Health and logs

- `GET /api/health.php` → `200 {"ok":true}` when the config loads and the DB answers, else `503 {"ok":false}`. No details either way.
- Log: `pt-private/logs/api.log`, staging `pt-private-staging/logs/api.log` (JSON lines, rotated to `api.log.1` over 5 MB). It holds only event names, refs, status codes and counts, never a name, mobile or IP.

| Event | Meaning | Action |
|---|---|---|
| `stored` (`code` = email status) | Lead saved | — |
| `duplicate` | Outbox resend of a saved lead | — |
| `invalid` (`code` = field names) | 422. Many `pickupDate`/`pickupTime` ones point at visitors with wrong device clocks (§9.5) | Look for patterns |
| `turnstile_failed` (`missing`, or `rejected:` + why: `cf:<Cloudflare error code>`, `host:<hostname>`, `action:<action>`) | 403; the client outbox keeps the lead | `cf:invalid-input-secret` on every submit: the secret in `config.php` is wrong (run the config check, §3). A spike of others: check the widget |
| `rate_limited` | 429 | A spike from everyone at once: see §6 (CDN address) |
| `honeypot`, `fast_fill`, `origin_rejected` | Bots | — |
| `db_fail`, `ratelimit_db_fail` | DB down or out of connections | Check hPanel; leads go by email (202) |
| `stored_by_email` | DB down, lead emailed | Re-enter it from the email if needed |
| `lead_not_saved` | DB **and** email failed (503) | The visitor's outbox retries on their next visit |
| `email_failed` / `email_sent` | Owner email result; cron retries failures 3 times within 48 h | Check SMTP if failures repeat |
| `email_status_fail` | Email went out but the row couldn't be updated; the cron may send it again | — |
| `prod_guard` (`code` = problems) | Config refused | Fix `config.php` |
| `config_error` (`code` = `config_missing`, `config_invalid` or an exception class such as `ParseError`) | `config.php` didn't load | Fix the file or its path; the config check (§3) shows the same code |

## 5. Deploy and rollback

**One-time GitHub setup (Shailu):** create environments `staging` and `production` (production with a required reviewer, Q18). Per environment, secrets `FTP_HOST` (the server's `srvNNNN.hstgr.io` name, not `pritamtours.in`: the FTPS certificate is `*.hstgr.io`), `FTP_USER`, `FTP_PASSWORD`, and the variable `REMOTE_ROOT` (that site's `public_html` as the FTP account sees it; a secret `/` would mask every slash in the logs); staging also `STAGING_BASIC_AUTH` (`user:password`, used only by smoke). Variables: staging `STAGING_HTPASSWD` (absolute path of an `.htpasswd` outside the web root, created once in hPanel or with `htpasswd`); production `TURNSTILE_SITEKEY` (required: the production build fails without a real key). `TURNSTILE_SITEKEY_STAGING` is a **repository** variable, not an environment one: CI builds staging in a job with no `environment:`, so an environment-scoped value is invisible there. It is required: check-dist fails a staging build that carries a Cloudflare test site key, which is what an empty value produces.

**Staging config:** `env => 'staging'`, its own DB, `allowed_origins => ['https://staging.pritamtours.in']`, and its own real Turnstile widget (hostname `staging.pritamtours.in`; site key in the repo variable `TURNSTILE_SITEKEY_STAGING`, secret in `config.php`). Cloudflare's test keys do not work end to end: the verifier requires an allowed hostname and action `enquiry`, and Cloudflare answers the always-pass test secret with hostname `example.com` (observed 2026-12-04 by the config check: `cf=host:example.com`). The prod guard refuses the test secrets. Staging lives in `public_html/staging` (E36), so its config goes in `domains/pritamtours.in/pt-private-staging/config.php`, not `pt-private/`; the staging deploy adds the pointer that finds it (P22).

**Flow:** a push to `main` runs CI; when it passes, `deploy.yml` ships CI's staging artifact (adding noindex and basic auth to `.htaccess`), then runs `smoke.sh`. Production: Actions → Deploy → Run workflow with a ref; the job builds with the production site key, uploads, keeps the build as an artifact, and runs smoke. Rollback: run it again with an older ref. To retry a failed staging deploy, re-run the **newest** Deploy run: re-running an older run replays that run's own workflow file. Smoke runs after the upload and nothing rolls back, so a failed smoke leaves the new files on the host.


CI builds `dist/` (with `composer install --no-dev --classmap-authoritative` into `public/api/_lib/vendor`) and uploads it by FTPS: assets and PHP first, then HTML, then the asset manifest `.pt-assets` (§14). Before uploading, it reads the previous `.pt-assets` and stops if it can't: the host, the FTP account's root or `REMOTE_ROOT` is wrong (a brand-new root needs an empty `.pt-assets` created there first). `FTP_HOST` must be `srv1117.hstgr.io`: the FTPS certificate is `*.hstgr.io`, so any other name (the domain, an IP) fails verification. Rollback rebuilds from a ref (Flow above); the kept `dist-production` artifact is a record of what shipped, not a rollback path. The upload never deletes outside `_astro/`, so a page dropped from the build stays on the host until removed by hand. `bootstrap.php` loads our classes from `_lib/` itself, so the vendor folder only has to provide PHPMailer (P19).

## 6. Checks after each deploy (verify on staging)

```
curl -sI https://pritamtours.in/                      # HSTS, nosniff, Referrer-Policy, Permissions-Policy, frame-ancestors, X-Frame-Options, COOP same-origin-allow-popups, no X-Powered-By, Cache-Control no-cache
curl -sI https://pritamtours.in/_astro/<any file>     # Cache-Control: public, max-age=31536000, immutable
curl -sI https://www.pritamtours.in/x/?a=1            # 301 → https://pritamtours.in/x/?a=1
curl -s -o /dev/null -w '%{http_code}' https://pritamtours.in/api/_lib/bootstrap.php   # 403 or 404
curl -s -o /dev/null -w '%{http_code}' https://pritamtours.in/api/enquiry.php          # 405
curl -s https://pritamtours.in/api/health.php                                          # {"ok":true}
```
Never POST a valid enquiry to production (§0 rule 4); `scripts/smoke.sh` (Phase 5) sends only invalid ones. It runs all of the above after every deploy, plus compression; the www line only for production. On production it also checks the site stays indexable (no `X-Robots-Tag`, no noindex meta, robots allows crawling, canonical on the production origin).

- **HTTPS:** hPanel's "Force HTTPS" toggle, not `.htaccess` (a redirect behind the CDN can loop).
- **HSTS ramp:** `max-age=300` at launch → `86400` after a week → `31536000` after a month (edit `public/.htaccess`, redeploy). No `includeSubDomains` or preload yet.
- **CDN and `REMOTE_ADDR`:** observed 2026-12-04 (E31): behind the CDN, PHP gets the visitor's own address, and a forged `X-Forwarded-For` or `X-Real-IP` doesn't change it, so the code reads `REMOTE_ADDR` only. If `rate_limited` ever spikes for everyone at once, check this again first; if `REMOTE_ADDR` has become the CDN's address, raise `rate_limits` in `config.php` as a stopgap and trust a forwarded header only from the CDN's published ranges (§8.3).
- **Compression:** `content-encoding` br or gzip on HTML, CSS and JS (`smoke.sh` checks it).

## 7. Local

- `docker compose up -d db` then `docker compose run --rm php vendor/bin/phpunit` / `vendor/bin/phpstan analyse --memory-limit=1G` (Git Bash: prefix `MSYS_NO_PATHCONV=1`).
- Dev loop: `npm run dev` plus `php -S 127.0.0.1:8081 -t public` (Vite proxies `/api`).
- Built site with PHP: `php -S 127.0.0.1:8080 -t dist scripts/router.php`. `php -S` ignores `.htaccess`.

## 8. Edge-case register (§9.5)

The **Manual** rows are step by step in [MANUAL_CHECKS.md](MANUAL_CHECKS.md), with which checks to repeat after changing a component.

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

## 9. pritamcabs.in, once bought (P27)

1. hPanel → Websites → pritamtours.in → Domains → **Parked domains**: add `pritamcabs.in`. Don't create a second website for it.
2. Point its DNS at this website if needed, then install its SSL.
3. `curl -sI https://pritamcabs.in/` must answer 301 to `https://pritamtours.in/`.
