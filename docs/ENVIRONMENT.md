# Environment — Hostinger (pritamtours.in)

Observed **2026-12-02** from hPanel → Plan details (screenshots) and the read-only Hostinger API. Re-check anything marked UNVERIFIED in Phase 0. No secrets belong in this file; the FTP username and passwords stay in hPanel and GitHub Environment secrets.

## Plan and server

| Item | Observed |
|---|---|
| Plan | `hostinger_starter_v6` (Single), order created 2026-12-01, active |
| Websites | 1 (`pritamtours.in`, type `other`, enabled) |
| Disk / inodes | 10 GB / 200,000 |
| CPU / RAM | 1 core / 1024 MB |
| Max processes / PHP workers | 40 / 20 |
| Bandwidth | 100 GB per month |
| Server location | Asia (India), server1117 |
| Backups location | Singapore |
| Website IP | 193.203.185.150 |
| Document root | `/home/<ftp-user>/domains/pritamtours.in/public_html` |
| Secrets folder (planned) | `/home/<ftp-user>/domains/pritamtours.in/pt-private/` (PHP can read it: `open_basedir` is empty) |

## Node.js web apps (offered, not used)

- Frontend frameworks: Angular, Astro, Gatsby, Next.js, Nitro, Nuxt, Parcel, React, React Router, Svelte, SvelteKit, Vite, Vue.js.
- Backend frameworks: Astro, Express, Fastify, Hono, NestJS, Next.js, Nitro, Nuxt, React Router, SvelteKit.
- Node.js 24.x, 22.x, 20.x, 18.x · npm (default), yarn, pnpm, bun.
- Not used: see master prompt §3/§4. The project pins Node 24 so a Hostinger-side build stays possible.

## PHP

| Item | Observed |
|---|---|
| Current version | 8.3.37 (**switch to 8.5 in Phase 0**) |
| Offered | 7.3, 7.4, 8.0, 8.1, 8.2, 8.3, 8.4, 8.5 |
| Required extensions | `intl`, `mbstring`, `nd_pdo_mysql`, `curl` (built in), `openssl` (built in), `json` (built in): all present |
| Defaults | `display_errors` Off · `expose_php` On (turn Off) · `date.timezone` UTC · `memory_limit` 512M · `max_execution_time` 300 · `allow_url_fopen` On |
| Disabled functions | `system, exec, shell_exec, passthru, popen, proc_open, symlink, link, mb_send_mail, …` |

Changing the PHP version resets extensions and options to defaults, so re-read them after switching.

## Databases

None created yet. Engine and version: **UNVERIFIED** (`SELECT VERSION()` once the staging DB exists). App host: `localhost` (PHP), or `127.0.0.1` for anything else.

## Domain, DNS, subdomains

- Nameservers: `orbit.dns-parking.com`, `horizon.dns-parking.com` (Hostinger), so DNS is edited in hPanel.
- Registrar: **UNVERIFIED**.
- Parked domains / subdomains: none yet (`staging` still to create).

## FTP

- Host `pritamtours.in` (also the IP above), upload path `public_html`, 1 account.
- FTPS support: **UNVERIFIED**.

## Mail

| Item | Observed |
|---|---|
| Product | Starter Business Email **free trial** (1 seat) |
| Expires | **2027-01-01** (owner decision pending: pay, or switch to the Gmail SMTP fallback) |
| Mailbox limits | 1 GB storage · 100 outbound/day · 300 inbound/day · 100 recipients per message · 35 MB per message |
| Protocols | IMAP, POP3 enabled; SMTP host and port **UNVERIFIED** (expected `smtp.hostinger.com:465`) |

## Still to verify in Phase 0

DB engine/version · FTPS · PHP binary path for hPanel cron · "Force HTTPS" toggle · CDN on/off and its effect on `REMOTE_ADDR`, `HTTPS` and HTML caching · SSH (expected: not included) · subdomain limit.
