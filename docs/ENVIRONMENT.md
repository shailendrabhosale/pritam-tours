# Environment — Hostinger (pritamtours.in)

Observed **2026-12-02** from hPanel → Plan details (screenshots) and read-only Hostinger API calls; nothing was changed on the account. This file merges the records from two sessions; every fact below was re-checked against the API on 2026-12-02. Re-check anything marked **UNVERIFIED** in Phase 0, in hPanel or with the temporary `diag-<random>.php` (MASTER_PROMPT §3). No secrets belong in this file; the FTP username and passwords stay in hPanel and GitHub Environment secrets.

## Plan and server

| Item | Observed |
|---|---|
| Plan | `hostinger_starter_v6` (Single), order created 2026-12-01, active |
| Websites | 1 (`pritamtours.in`, main vhost, enabled, no app detected yet) |
| Disk / inodes | 10 GB / 200,000 |
| CPU / RAM | 1 core / 1024 MB |
| Max processes / PHP workers | 40 / 20 |
| Bandwidth | 100 GB per month |
| Server location | Asia (India), server1117 |
| Backups location | Singapore |
| Website IP | 193.203.185.150 |
| Web server | LiteSpeed expected; **UNVERIFIED** (check the `Server` header on staging) |
| Document root | `/home/<ftp-user>/domains/pritamtours.in/public_html` |
| Secrets folder (planned) | `/home/<ftp-user>/domains/pritamtours.in/pt-private/` (`open_basedir` is empty; confirm with diag that PHP can read it) |

## SSL, HTTPS, CDN and cache

| Item | Observed |
|---|---|
| SSL | **Active**, Hostinger lifetime certificate (`hssl`); current certificate valid to 2027-03-01, auto-renewed |
| Force HTTPS | **On** (`is_https_redirect_enabled: true`). Do not add a second HTTPS redirect in `.htaccess`. |
| CDN | **On.** Apex `ALIAS → pritamtours.in.cdn.hstgr.net`, `www CNAME → www.pritamtours.in.cdn.hstgr.net`. Which header carries the real client IP (rate limiter, §8.3) and whether the CDN caches HTML: **UNVERIFIED**, check with diag. |
| Server page cache | Off; cacheless mode off |

## Node.js web apps (offered, not used)

- Frontend frameworks: Angular, Astro, Gatsby, Next.js, Nitro, Nuxt, Parcel, React, React Router, Svelte, SvelteKit, Vite, Vue.js.
- Backend frameworks: Astro, Express, Fastify, Hono, NestJS, Next.js, Nitro, Nuxt, React Router, SvelteKit.
- Node.js 24.x, 22.x, 20.x, 18.x · npm (default), yarn, pnpm, bun.
- Not used: see master prompt §3/§4. The project pins Node 24 so a Hostinger-side build stays possible.

## PHP

| Item | Observed |
|---|---|
| Current version | **8.5.13** (switched from 8.3.37 on 2026-12-02, re-checked via the API). Pin CI to PHP 8.5. |
| Offered | 7.3, 7.4, 8.0, 8.1, 8.2, 8.3, 8.4, 8.5 |
| Required extensions | `intl`, `mbstring`, `nd_pdo_mysql`, `curl` (built in), `openssl` (built in), `json` (built in): all present after the switch to 8.5. `sodium` is **disabled** (not needed: the IP hash uses `hash_hmac`). |
| Options | `display_errors` Off · `log_errors` **On** (set 2026-12-02) · `expose_php` **Off** (set 2026-12-02) · `date.timezone` UTC · `memory_limit` 512M · `max_execution_time` 300 · `allow_url_fopen` On |
| Disabled functions | `system, exec, shell_exec, passthru, popen, proc_open, symlink, link, mb_send_mail, …` (PHPMailer over SMTP is unaffected) |

Changing the PHP version resets extensions and options to defaults, so re-read them after any future switch.

## Databases and cron

- Databases: **none created yet** (plan allows 2). Engine and version **UNVERIFIED** (`SELECT VERSION()` once the staging DB exists). App host: `localhost` (PHP), or `127.0.0.1` for anything else.
- Cron jobs: **none yet**. PHP CLI binary path **UNVERIFIED**.

## Domain and DNS

| Item | Observed |
|---|---|
| Registrar | **Hostinger**; registered 2026-12-01, **expires 2027-12-01** |
| Nameservers | `orbit.dns-parking.com`, `horizon.dns-parking.com` (Hostinger), so DNS is edited in hPanel |
| Email DNS | Already present: SPF `v=spf1 include:_spf.mail.hostinger.com ~all` · DKIM CNAMEs `hostingermail-a/b/c._domainkey` · DMARC `p=none` · MX `mx1`/`mx2.hostinger.com` |
| Other records | `ftp` A → 193.203.185.150 · `autodiscover` / `autoconfig` CNAMEs |
| Parked domains / subdomains | None yet; no `staging` record. Subdomain limit **UNVERIFIED** (expected 2). |

## FTP and deploy

- FTP: host `pritamtours.in` / `ftp.pritamtours.in` (→ the IP above), upload path `public_html`, 1 account. FTPS support **UNVERIFIED**.
- SSH: expected not included; **UNVERIFIED** (the API doesn't expose it).
- Git deploy: available (`hosting_deploy`, static type); no repositories linked yet. It runs `composer install` when the branch has a `composer.json`.

## Mail

| Item | Observed |
|---|---|
| Product | Starter Business Email **free trial** (1 seat); 0 mailboxes created |
| Expires | **2027-01-01**. **Decision (2026-12-02): it will not be paid for.** Don't build on it. |
| Lead email instead | **Gmail SMTP with an app password** (master prompt §8.5): `smtp.gmail.com`, 465/SSL or 587/STARTTLS. The From address is the sending Gmail account, not `@pritamtours.in`. Whether Hostinger allows outbound connections to `smtp.gmail.com`: **UNVERIFIED** (test from diag). |
| Domain mail DNS | MX, SPF and DKIM still point at Hostinger mail. Once the trial ends, mail sent to `@pritamtours.in` will bounce. That's harmless while the site publishes no `@pritamtours.in` address. |

## Still to verify in Phase 0

DB engine/version · FTPS · PHP CLI path for hPanel cron · outbound SMTP to `smtp.gmail.com` (465/587) · the client-IP header behind the CDN and whether the CDN caches HTML · SSH (expected: not included) · subdomain limit · LiteSpeed `Server` header.
