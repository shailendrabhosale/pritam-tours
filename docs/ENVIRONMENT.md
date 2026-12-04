# Environment — Hostinger Single (observed facts)

Source of truth is the purchased plan, not the pricing page (master prompt §3). Most rows were read on 2026-12-02 through the **Hostinger API** (Claude's Hostinger plugin); the rest from outside (DNS, TLS, `curl`). Observed values only: anything not seen is `UNVERIFIED`. What is still left to check by hand: [PHASE0_CHECKLIST.md](PHASE0_CHECKLIST.md).

Status key: `UNVERIFIED` · `OBSERVED` · `N/A`

Account facts used by later phases: hosting username **`u606956177`**, document root **`/home/u606956177/domains/pritamtours.in/public_html`**, so the secrets file goes to **`/home/u606956177/domains/pritamtours.in/pt-private/config.php`** (§8.1).

## Plan and server

| # | Item | Expected (§3) | Observed | Source · date | Status |
|---|---|---|---|---|---|
| E1 | Plan and expiry | Single Web Hosting | Hosting order `1010468959`, plan id `hostinger_starter_v6` (Single), status `active`, created 2026-12-01 12:07 UTC; plan expiry shown in hPanel: 2027-01-01 | API `hosting_orders_list`; Owner, hPanel · 2026-12-02 | OBSERVED |
| E2 | Runtime | Static + PHP 8.x + MySQL/MariaDB; no Node, no Java | CloudLinux website (`vhost_type: main`, `website_type: other`), PHP via `/opt/alt/php85`. No Node.js builds. | API `hosting_websites_list`, `hosting_get-deployment` · 2026-12-02 | OBSERVED |
| E3 | SSH access | Not included | **No SSH** | Owner, hPanel · 2026-12-02 | OBSERVED |
| E4 | Web server | LiteSpeed (`.htaccess`) | Public responses come from the CDN (`Server: hcdn`, `platform: hostinger`, `panel: hpanel`). Behind it the origin is **LiteSpeed**, PHP SAPI `litespeed` (`SERVER_SOFTWARE`, `PHP_SAPI`) | curl -I · 2026-12-02; apex probe · 2026-12-04 | OBSERVED |
| E5 | PHP versions offered / selected | ≥ 8.2; newest 8.x | Offered: 7.3, 7.4, 8.0–8.5. **Switched 8.3.37 → 8.5 (8.5.13)** on 2026-12-02 (DECISIONS P7). | API `hosting_php_get` / `hosting_php_update` · 2026-12-02 | OBSERVED |
| E6 | PHP extensions | `pdo_mysql`, `mbstring`, `intl`, `curl`, `openssl`, `json` | `intl` enabled · `mbstring` enabled · `nd_pdo_mysql` + `pdo` + `mysqlnd` enabled · `curl`, `openssl`, `json` built in. (`sodium` is disabled; not needed.) | API `hosting_php_get` after the switch · 2026-12-02 | OBSERVED |
| E7 | `litespeed_finish_request` / `fastcgi_finish_request` | One available (§8.2) | `litespeed_finish_request` exists; `fastcgi_finish_request` doesn't | apex probe · 2026-12-04 | OBSERVED |
| E8 | `disable_functions` | — | `system, exec, shell_exec, passthru, mysql_list_dbs, ini_alter, dl, symlink, link, chgrp, leak, popen, apache_child_terminate, virtual, mb_send_mail, proc_open` (default). Nothing the build needs; `mail()` is not disabled. | API `hosting_php_get` · 2026-12-02 | OBSERVED |
| E9 | Absolute document root | `/home/uXXXX/domains/pritamtours.in/public_html` | `/home/u606956177/domains/pritamtours.in/public_html` | API `hosting_websites_list` · 2026-12-02 | OBSERVED |
| E10 | `open_basedir`; parent of `public_html` readable | Parent readable | `open_basedir` empty (default). `/home/u606956177/domains/pritamtours.in` is readable by the account user (`test -r` → yes from cron). From a web request too: staging's `enquiry.php` loads `pt-private-staging/config.php` outside the web root (enquiry stored). | API `hosting_php_get`; cron probe · 2026-12-02; staging enquiry · 2026-12-04 | OBSERVED |
| E11 | PHP workers | 20 | **40** process/PHP-worker limit | Owner, hPanel · 2026-12-02 | OBSERVED |
| E12 | Storage / inodes | 10 GB / 200,000 | 10 GB / 200,000 | Owner, hPanel · 2026-12-02 | OBSERVED |
| E37 | Other PHP options | — | Defaults: `display_errors` Off · `expose_php` **Off** since 2026-12-02 (set by Shailu; no `X-Powered-By` header in `curl -I`) · `log_errors` On · `date.timezone` UTC · `memory_limit` 512M · `max_execution_time` 300 · `post_max_size` 256M · `allow_url_fopen` On | API `hosting_php_get` · 2026-12-02 | OBSERVED |

## Database

| # | Item | Expected (§3) | Observed | Source · date | Status |
|---|---|---|---|---|---|
| E13 | Databases allowed | 2 | 2 created (prod + staging). The number allowed isn't shown in hPanel. | API `hosting_databases_list`; Owner, hPanel · 2026-12-02 | OBSERVED (2 exist) · limit UNVERIFIED |
| E14 | Max user connections / size | 25 / 3 GB | Size **3,072 MB per database** (API `max_size_mb`). Max user connections not shown anywhere. | API; Owner, hPanel · 2026-12-02 | OBSERVED (size) · connections UNVERIFIED |
| E15 | Engine and version (`SELECT VERSION()`) | MariaDB or MySQL | **`11.8.9-MariaDB-log`** → CI and local Docker use `mariadb:11.8` | phpMyAdmin (owner) · 2026-12-02 | OBSERVED |
| E16 | DB host | `localhost` | **`srv1117.hstgr.io`, port 3306** (not `localhost`) | API `hosting_databases_list`; Owner, hPanel · 2026-12-02 | OBSERVED |
| E17 | Prod DB created | name only | `u606956177_pt_prod` / user `u606956177_pt_prod`, created 2026-12-02 08:07 UTC, full privileges on its own DB. **No schema yet** (Phase 6). | API · 2026-12-02 | OBSERVED |
| E18 | Staging DB created; `001_init.sql` imported | name only | `u606956177_pt_staging` / user `u606956177_pt_staging`, created 08:08 UTC. `001_init.sql` imported: `SHOW TABLES` → `enquiries`, `rate_limits`, `schema_migrations`; `schema_migrations.version` = `001`. | API; phpMyAdmin (owner) · 2026-12-02 | OBSERVED |

## Deploy, files, cron

| # | Item | Expected (§3) | Observed | Source · date | Status |
|---|---|---|---|---|---|
| E19 | FTP accounts | 1 | **2**: the main account, and a staging account limited to `public_html/staging` (E36) | Owner, hPanel · 2026-12-02; Shailu · 2026-12-03 | OBSERVED |
| E20 | FTP host / port / FTPS | FTPS works | Host `pritamtours.in`, port 21, user `u606956177`. **Explicit FTPS works, but the certificate is `*.hstgr.io`**: `ftp.pritamtours.in` presents it (name mismatch, so the first staging deploy failed verification), while `srv1117.hstgr.io` (same server) verifies OK. Use the `hstgr.io` name as `FTP_HOST`. Login and upload over FTPS work (`lftp` in the staging deploys). | Owner, hPanel · 2026-12-02; `openssl s_client -starttls ftp`, deploy runs 46970232804, 46972198212 · 2026-12-03; 47345482223 · 2026-12-04 | OBSERVED |
| E21 | FTP root path | — | `/home/u606956177/domains/pritamtours.in/public_html`, so the FTP user **can't reach `pt-private/`**: the secrets file is created through File Manager (as §8.1 already planned) | Owner, hPanel · 2026-12-02 | OBSERVED |
| E22 | Git deploy | Included | Available. The GitHub import had turned **auto-deploy ON** (`shailendrabhosale/pritam-tours`, branch `main`, directory = document root, via the Hostinger GitHub app). **Turned off on 2026-12-02** (DECISIONS P6); read back as `gitAutoDeployment: null`. The API can also deploy a branch on demand (`hosting_deploy`) and list/deploy manual Git repos (none linked). | API `hosting_get-deployment` before/after · 2026-12-02 | OBSERVED |
| E23 | Cron jobs | Unlimited | **At most 2 jobs on this plan**: with 2 jobs present, `hosting_cron-jobs_create` answers 422 "You've already reached maximum cron job amount". Staging and production need 2 each (retry-email, purge), so they can't all run at once. The API can create, list, delete and read the output of cron jobs, and stores a command as given. | API `hosting_cron-jobs_create` / `_list` · 2026-12-02, 2026-12-04 | OBSERVED (limit 2) |
| E24 | PHP binary for cron | e.g. `/usr/bin/php` | **`php` in cron = `/usr/bin/php` → `/opt/alt/php85/usr/bin/php`, PHP 8.5.13** (follows the website's selected version). CLI modules include `pdo_mysql`, `mysqlnd`, `mbstring`, `intl`, `curl`, `openssl`, `json`, `Zend OPcache` (also `redis`, `monarxprotect`). Use `/usr/bin/php /home/u606956177/domains/pritamtours.in/public_html/api/_lib/cron/<script>.php` in Phase 5. Notes: cron commands are capped at 255 characters after escaping, and the API's job output keeps **only the last line**. | Three temporary cron probes (created, output read, deleted; cron list empty afterwards) · 2026-12-02 | OBSERVED |
| E25 | Subdomains allowed | 2 | **2** allowed; 0 used | API; Owner, hPanel · 2026-12-02 | OBSERVED |
| E26 | Password-protect directories | Available | **Yes** | Owner, hPanel · 2026-12-02 | OBSERVED |
| E35 | Website state | Attached, empty | Website created 2026-12-02 06:05 UTC as an **empty website** (setup `completed`, `type: null`). The Git auto-deploy at ~06:07 UTC put `README.md`, `docs/MASTER_PROMPT_ASTRO_LAUNCH.md` and `docs/COMPETITOR_TEARDOWN_ROYALCABS.md` into `public_html`, and **both docs are publicly readable** (HTTP 200 `text/plain`) until deleted by hand. `/` → 403 (no index file). A `.git/` folder is probably there too (`/.git/config` → 403); the file listing doesn't show hidden entries. **Cleaned up 2026-12-02 (owner, File Manager):** the API lists `public_html` as empty (0 items); `README.md`, both `docs/*.md` and `/docs/` → 404 (also with a cache-busting query); `/.git/config` and `/.git/HEAD` → 403 (blocked either way). | API `hosting_files_list-website-and-directories`; curl · 2026-12-02 | OBSERVED — clean |
| E36 | `staging.pritamtours.in` docroot | Created in Phase 5 | **`public_html/staging`** (nested inside the prod web root; reported by Shailu 2026-12-03, the only option hPanel gave). Staging is also reachable at `pritamtours.in/staging/`, behind the same basic auth. Secrets: `domains/pritamtours.in/pt-private-staging/config.php` (P22). hPanel Password Protect wrote `.htaccess` + `.htpasswd` into a stray `public_html/staging/public_html/`; keep that folder (vars.STAGING_HTPASSWD points there). The `.htpasswd` sits inside the web root, hidden only by the dot-path 404 rule: check with curl on staging. Staging FTP account is limited to `public_html/staging`, so `REMOTE_ROOT` is `/`. The deploys land there and smoke passes, including the `.htpasswd` 404 and basic auth on pages and the API (401 without credentials). hPanel also left `default.php` and `default.php.old.php` (its placeholder page) in `public_html/staging`, behind basic auth. | Shailu, hPanel · 2026-12-03; deploys, smoke, API file list · 2026-12-04 | OBSERVED |

## Email, CDN, TLS, DNS

| # | Item | Expected (§3) | Observed | Source · date | Status |
|---|---|---|---|---|---|
| E27 | Mailbox included | Unclear | Not in the hosting plan. A separate "Starter Business Email Free Trial" (1 seat) ends 2027-01-01, and **the owner won't pay for it** → lead email uses Gmail SMTP with an app password (§8.5 fallback a; DECISIONS P10) | API `mail_orders_list`; owner · 2026-12-02 | OBSERVED — decided |
| E28 | SMTP host / port / encryption | `smtp.hostinger.com` 465/SSL | N/A for Hostinger mail. Gmail: `smtp.gmail.com` 465/SSL (or 587/STARTTLS). Whether Hostinger allows outbound SMTP to Gmail is tested in Phase 3. | owner decision · 2026-12-02 | N/A (Hostinger) · Gmail reachability UNVERIFIED |
| E29 | SPF / DKIM / DMARC | Addable | SPF `v=spf1 include:_spf.mail.hostinger.com ~all`; DMARC `v=DMARC1; p=none`; DKIM CNAMEs `hostingermail-{a,b,c}._domainkey` → Hostinger, but no active key (empty `p=`) | nslookup · 2026-12-01 | OBSERVED (DNS) |
| E30 | CDN | Free CDN | **Enabled** (`cdn.is_enabled: true`); Mumbai edge (`…-mum-edge*`) | API `hosting_websites_get-settings`; curl · 2026-12-02 | OBSERVED |
| E31 | CDN effect on `REMOTE_ADDR`, `HTTPS`, HTML caching; purge | — | **`REMOTE_ADDR` is the visitor's own address**, IPv4 and IPv6 (the probe's hash of it equals the hash of the requester's address, the same on repeat requests), so each visitor gets their own rate-limit bucket. The CDN appends the visitor to `X-Forwarded-For` and overwrites `X-Real-IP`; a forged `X-Forwarded-For` or `X-Real-IP` doesn't change `REMOTE_ADDR`. The origin also answers directly, bypassing the CDN, and there too a forged `X-Forwarded-For` is ignored. `HTTPS=on`, port 443. The CDN passed every test POST body to the origin, attack strings included (no content filter seen). Server-side cache **off** (`cache.is_enabled: false`); dynamic responses show `x-hcdn-cache-status: DYNAMIC`. Purge method not checked. | API; curl · 2026-12-02; apex probe, POST bodies · 2026-12-04 | OBSERVED · purge UNVERIFIED |
| E32 | SSL for apex + www | Active | `status: active`, provider `hssl`, lifetime certificate (auto-renewed); current cert Let's Encrypt `YE1`, SAN apex + www, valid until 2027-03-01 | API; Python TLS handshake · 2026-12-02 | OBSERVED |
| E33 | Force HTTPS | Exists | **HTTPS redirect is ON** (`is_https_redirect_enabled: true`); `http://pritamtours.in/` → 301 `https://pritamtours.in/`. `https://www.pritamtours.in/` currently → **403**, so no www → apex redirect yet (Phase 4 `.htaccess`). | API; curl · 2026-12-02 | OBSERVED |
| E34 | Registrar / DNS / nameservers | — | **Registered at Hostinger** 2026-12-01, expires **2027-12-01**, status active, transfer-locked (60-day lock until 2027-01-30), owner email verified, WHOIS privacy not allowed for `.in`. NS `horizon.dns-parking.com`, `orbit.dns-parking.com` (Hostinger DNS). A (apex, www) → the Hostinger shared-hosting IP (full address kept out of the repo); MX `mx1`/`mx2.hostinger.com`. | API `domains_portfolio_get`; nslookup · 2026-12-02 | OBSERVED |

## Diag file log

No longer needed: the API answered most of what the diag file was for, and a temporary probe on the apex answered E4, E7 and E31 on 2026-12-04 (it printed codes and 12-character SHA-256 prefixes only, never an address, and deleted itself on `?end=1`). The staging endpoint answered E10.

| File name | Created (IST) | Deleted (IST) | Gone after delete verified |
|---|---|---|---|
| `diag-ae4d87a7c5ac4099.php` | not uploaded | — | — |
| `public_html/ptprobe-50aada7b3fd9ac5c.php` (API upload, owner's OK) | 2026-12-04 19:17 | 2026-12-04 ≈19:18 (`?end=1` → 410) | yes: GET → 404; API file list shows only `staging/` and `.htaccess` |
