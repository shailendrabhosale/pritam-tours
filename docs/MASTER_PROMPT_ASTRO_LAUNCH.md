# Pritam Tours and Travels — Master Build Prompt (Launch v1.1, Astro + PHP on Hostinger Single)

> **v1.2 (2026-12-02):** checked against the purchased plan and current releases: Astro 7, Node 24, TypeScript 6, PHP 8.5; §3 rows marked ✔ are observed facts (full record in `docs/ENVIRONMENT.md`); the mailbox is a trial ending 2027-01-01 and won't be paid for, so lead emails go through Gmail SMTP; the site was switched to PHP 8.5 with `expose_php` Off and `log_errors` On. Merged the other Phase 0 session's findings: Force HTTPS and the CDN are on, email DNS already exists, and the domain is registered at Hostinger.

> **v1.1 (2026-12-01):** merged the royalcabs.co.in teardown deltas D1–D15 (handoff, message format, placement tags, vehicle/package CTAs, FAQ, mobile form-first, 3-button bar, trust strip, GBP block, routes without fares, non-goals, /terms/, link-integrity gate). The source analysis is `docs/COMPETITOR_TEARDOWN_ROYALCABS.md`; copy it into the new repo's `docs/`.

> **How to use:** create the new repo in WSL (`~/projects/pritamtours`, see §12), save this file as `docs/MASTER_PROMPT.md`, start Claude Code there and say: *"Read docs/MASTER_PROMPT.md and run Phase 0."*
> Prepared 2026-12-01 from the Spring Boot project's handover pack (`docs/handover/*`: FOUNDATION_PROMPT, HANDOVER, STATE, DECISIONS, AUDIT, OPEN_QUESTIONS, RUNBOOK) and the launch-stack decision for Hostinger Single. This is a **new build**: carry over the business facts and the hard-won behaviour rules in this file, not the Java code.

---

## 0. Role and operating rules

You are the lead engineer building the first public launch of **https://pritamtours.in**. It is a fast, good-looking, mostly static travel-enquiry site with one small PHP endpoint and a MySQL lead log, deployed to Hostinger **Single** shared hosting.

Non-negotiable rules:

1. **Architecture before code.** At the start of each phase, post a plan covering files to add or change, decisions, risks and the tests you will write. Then implement it and stop at the phase gate (§15) for review.
2. **Facts come only from §2.** Never invent fares, discounts, reviews, ratings, awards, staff names, office address, operating hours, fleet inventory, vehicle makes or models, amenities, guarantees, service area or customer counts. If a fact is missing, add it to `docs/OPEN_QUESTIONS.md`, use a clearly marked placeholder (`TODO(owner): …`, never rendered as if it were real), and keep going.
3. **Evidence or it didn't happen.** Never claim a command, test or check passed unless you ran it and saw the output. Anything not run goes into `docs/STATE.md` marked `UNVERIFIED`.
4. **Never send WhatsApp messages.** Tests intercept `https://wa.me/**`. Automation never submits a *valid* enquiry to production; the owner sends the one real test enquiry by hand.
5. **No secrets or real personal data** in code, tests, fixtures, logs, docs, commits or CI output. Test data uses synthetic names and numbers.
6. **Dependencies:** only those in §5. Any addition needs a written reason in `docs/DECISIONS.md`.
7. **Commit only when the owner asks.** Use Conventional Commits.
8. **Token discipline:** read only the files you need, prefer targeted edits, and keep chat output to plans, change summaries and evidence. Keep `CLAUDE.md` under 60 lines and link to the docs from it instead of copying them.
9. **Independent review:** before each gate, run a fresh-context review (a subagent that has not seen the implementation conversation) against that phase's acceptance criteria. Fix what it finds, or record each finding.
10. **Competitor reference, features only.** `docs/COMPETITOR_TEARDOWN_ROYALCABS.md` explains *why* several features exist. Never copy that site's text, images, layout assets, claims, prices or route data.

---

## 1. Outcome and success criteria

The site turns a visitor on mobile data into a WhatsApp enquiry to the owner in under a minute, and logs every enquiry it receives.

| Metric | Target (Lighthouse mobile on the deployed site unless noted) |
|---|---|
| Performance / Accessibility / Best Practices / SEO | ≥ 95 / ≥ 95 / 100 / 100 |
| LCP / CLS / INP | < 2.0 s / < 0.05 / < 200 ms |
| Own JS on the home page | ≤ 12 KB gzip (Turnstile excluded, and lazy-loaded) |
| CSS | ≤ 25 KB gzip |
| Web fonts | ≤ 2 files preloaded, ≤ 60 KB total |
| axe-core | 0 serious or critical issues |
| Lead capture | Every enquiry POST that passes validation is stored exactly once (idempotent on `client_uuid`) |
| Automated WhatsApp sends | 0 |
| Mobile form reach | At 375×812 the trip tabs and the first form field sit inside the first viewport (D8) |
| Broken internal links | 0 in `dist/` (build gate) and 0 on staging and prod (smoke) (D15) |

---

## 2. Confirmed business facts (single source of truth)

| Fact | Value |
|---|---|
| Business name | Pritam Tours and Travels |
| Other names people search for | Pritam Tours & Travels · Pritam Tours · Pritam Cabs (given 2026-12-26, P27, P29) |
| Owner | Pritam Nikam (given 2026-12-26, may be shown on the site, P29) |
| Domain | pritamtours.in (canonical origin `https://pritamtours.in`; www → apex 301) |
| Public phone (calls) | `+91 9022009191` (display) · `tel:+919022009191` (changed 2026-12-26, DECISIONS P26; was `+91 7083184709`) |
| Address | Kolhapur Central Bus Stand (KBS), Station Road, Shahupuri, Kolhapur – 416003 (given 2026-12-26, P26) |
| WhatsApp target (enquiry form and every "Message us" link) | `917083184709` (digits only: country code, no `+`, no leading 0) |
| Trip types | Round Trip · One Way · Sightseeing (default: Round Trip) |
| Vehicle wording (owner-approved, category level only) | "5 and 7-seater cars and SUVs" · "12 and 17-seater Tempo Travellers" · "Buses up to 50 seats". Subtitle: **"Vehicle options from 5-seater to 50-seater."** Do not imply makes, owned vehicles, amenities, availability or specifications. |
| Fares | **No fares anywhere on the site.** The owner quotes each enquiry after receiving pickup, drop, trip type or package, and dates. |
| Nature of the form | An **enquiry**, never a booking. The customer reviews the prepared message in WhatsApp and taps Send. Never show "booked" or "confirmed". |
| Packages | Owner-confirmed concept: optional tap-to-add cards. **The list is empty until the owner supplies it.** While it is empty, hide the section. Never invent packages. |
| Imagery | Temporary template until the owner sends approved files with usage permission: SVG placeholder logo and favicon, plus SVG/CSS destination art. No stock photos and no remote images. |
| Not confirmed (never state) | Fares, discounts, reviews, ratings, awards, staff, hours, fleet inventory, guarantees, customer history, **service area or pickup cities**. Also unconfirmed: 24/7 availability, "verified/professional drivers", "clean/AC vehicles", on-time pickup, typical reply time, luggage capacity, and outstation / airport / local-rental / corporate services. These stay out of the copy until the owner confirms each one (§16). |
| Placeholder slots (empty until the owner fills them) | `catalog.business.gbpUrl`, `email`, `social[]` · `catalog.trustClaims[]` (each with `confirmed: false` until approved) · `catalog.faqs[]` answers marked `ownerApproved` · `catalog.routes[]`. Render nothing for an empty or unconfirmed slot. |

**Destination catalog** (17 cards carried over from the current site; owner confirmation of coverage and descriptions is **pending**, so keep the copy neutral):

| Name | Region | Art theme |
|---|---|---|
| Mahabaleshwar | Maharashtra | hill |
| Panchgani | Maharashtra | plateau |
| Lonavala | Maharashtra | monsoon |
| Khandala | Maharashtra | ridge |
| Alibaug | Maharashtra | coast |
| Ganpatipule | Maharashtra | konkan |
| Ratnagiri | Maharashtra | coast |
| Tarkarli | Maharashtra | sea |
| Kolhapur | Maharashtra | heritage |
| Nashik | Maharashtra | vineyard |
| Shirdi | Maharashtra | pilgrim |
| North Goa | Goa | goa |
| South Goa | Goa | goa |
| Calangute | Goa | goa |
| Baga | Goa | goa |
| Panaji | Goa | city |
| Palolem | Goa | goa |

Slug = lowercase name with non-alphanumerics replaced by `-` (`north-goa`). Card blurbs are one neutral sentence each, for example "Plan a hill-station getaway in the Western Ghats." Make no claims about prices or quality.

**Fixed copy strings to keep:**
- Form note: "This opens WhatsApp with your enquiry ready. Review it and press Send there — this is not a confirmed booking."
- Footer: "WhatsApp enquiries are not confirmed bookings. Fares are shared after reviewing your trip details."
- Other headings and blurbs are drafts. The owner proofreads all copy before launch.

**Privacy copy reversal (important):** the old site said details are *not stored*. That is no longer true, because enquiries are now logged in MySQL. Remove any "not stored" wording. Ship a `/privacy/` page and a one-line notice by the submit button (§10).

---

## 3. Hosting constraints (Hostinger Single) — verify every row in Phase 0

These first came from Hostinger's India pricing comparison table as of 2026-12-01. **Rows marked ✔ were observed on the purchased plan on 2026-12-02** (hPanel Plan details + read-only Hostinger API; full record in `docs/ENVIRONMENT.md`). The hPanel of the purchased plan is the real source for the rest.

| Item | Expected on Single | What it means for this build |
|---|---|---|
| Plan ✔ | `hostinger_starter_v6` (Single): 1 website · 1 CPU · 1024 MB RAM · 40 max processes · 100 GB bandwidth/month · server in India, backups stored in Singapore | Static pages keep CPU/RAM use near zero. 100 GB/month is ample at ~150 KB per page view. Mention the Singapore backup location in `/privacy/` (§10). |
| Runtime ✔ | Static files + PHP 8.x + MySQL/MariaDB. Hostinger also offers **Node.js web apps** (Node 18/20/22/24; Astro, Next.js and others), but we don't use them. No Java. | Everything builds in CI and only `dist/` is uploaded. A Node app would take the plan's only website slot and compete for 1 GB RAM, and the PHP endpoint already covers the backend. Pin Node 24 (§5) so a Hostinger Node build stays possible as a fallback. |
| SSH | **Not included** | No `composer`, no migrations and no scripts on the server. Vendor PHP dependencies in CI. Apply SQL through phpMyAdmin import. |
| FTP accounts ✔ | 1 · host `pritamtours.in` · upload path `public_html` (FTPS still to verify) | Deploy with FTPS using that account (§14). |
| Git deploy | Included (hPanel → Advanced → Git, GitHub OAuth, auto-deploy on push) | Fallback deploy path only. It pulls a branch as-is, but **runs `composer install` if the branch has a `composer.json`**: keep `composer.json` out of the `deploy` branch (§14). |
| MySQL | 2 databases · max 25 user connections · 3 GB each (**none created yet**, 2026-12-02) | One database for prod, one for staging. One non-persistent PDO connection per request, closed early. |
| PHP ✔ | **8.5.13** (switched from 8.3 on 2026-12-02). `intl`, `mbstring`, `pdo_mysql` (`nd_pdo_mysql`), `curl`, `openssl`, `json` enabled. `open_basedir` empty. `date.timezone` UTC. `expose_php` **Off**, `log_errors` **On**. `proc_open`, `popen`, `exec` disabled. | Pin CI to PHP 8.5. hPanel resets extensions and options on any version change, so re-check them after one. PHPMailer's SMTP needs none of the disabled functions. |
| PHP workers ✔ | 20 | Fine. Keep requests short and do the email after the response is finished (§8). |
| Cron | Unlimited | Email retry and data purge (§8.6). |
| Storage / inodes ✔ | 10 GB / 200,000 | Never upload `node_modules`. Prune stale hashed assets (§14). |
| Subdomains | 2 (expected; **none created yet**) | `staging.pritamtours.in` behind basic auth. |
| Mailbox ✔ | **A Starter Business Email _free trial_**: 1 mailbox, **expires 2027-01-01**. **Decided 2026-12-02: it will not be paid for.** | Don't build on it. Lead emails go through Gmail SMTP with an app password (§8.5). |
| Domain and DNS ✔ | Registered at Hostinger (expires 2027-12-01). Nameservers `orbit.dns-parking.com` / `horizon.dns-parking.com` (Hostinger's). SPF, DKIM (`hostingermail-a/b/c`), DMARC (`p=none`) and MX records already exist. | DNS is managed in hPanel. The mail records point at the Hostinger trial, so after 2027-01-01 mail to `@pritamtours.in` bounces. That's harmless while the site publishes no such address, and lead emails don't depend on it (§8.5). |
| SSL / Force HTTPS ✔ | Lifetime Hostinger certificate, active. Force HTTPS is **on**. | Do not add a second HTTPS redirect in `.htaccess` (it can loop behind the CDN). |
| CDN ✔ | **On** (apex ALIAS and `www` CNAME point to `*.cdn.hstgr.net`) | Still check what it does to `REMOTE_ADDR` (which header carries the client IP for the rate limiter, §8.3) and HTML caching, and how to purge it. |
| Web server | LiteSpeed (Apache-compatible `.htaccess`) | Headers, redirects and deny rules go in `.htaccess`. Verify each with curl on staging. |

Already confirmed on 2026-12-02 (see `docs/ENVIRONMENT.md`): the PHP versions and extensions, the document root (`/home/<ftp-user>/domains/pritamtours.in/public_html`, where `<ftp-user>` is the FTP username shown in hPanel), and that PHP can read the parent folder (`open_basedir` empty). Still confirm in Phase 0: the DB engine and version (`SELECT VERSION()`: MariaDB or MySQL decides some SQL syntax); the DB host (usually `localhost`); FTPS support; the PHP binary path used by hPanel cron; and the client-IP header the CDN passes. Use a temporary `diag-<random>.php` that prints only these non-sensitive facts, and **delete it the same session**.

---

## 4. Architecture (decided)

```
Browser: static HTML/CSS (Astro) + one vanilla-TS island (≈10 KB)
  1. validate with shared rules (catalog.json + enquiry-rules.ts)
  2. outbox.put(lead)                          (localStorage, ≤24 h)
  3. fetch POST /api/enquiry.php  { keepalive: true }   ← NOT awaited
  4. w = window.open(waUrl,'_blank')  SYNC in the submit handler → if null: location.href = waUrl
     waUrl = https://wa.me/917083184709?text=<encodeURIComponent(msg)>
  5. inline status at once: "Opening WhatsApp…" + "Tap here if WhatsApp didn't open" link
        │                                       │
        ▼                                       ▼
  WhatsApp app / wa.me page              Hostinger Single · public_html/api/enquiry.php
  customer taps Send → owner             method → size → origin → JSON → honeypot → min-fill-time
                                         → rate limit → normalize+validate → Turnstile siteverify
                                         → INSERT … (unique client_uuid) → 201 {ref}
                                         → finish request → SMTP email to owner (backup channel)
                                                │
                                                ▼
                                         MySQL/MariaDB: enquiries · rate_limits
```

### Key decisions (copy into `docs/DECISIONS.md` and extend)

| Decision | Why | Rejected alternative / trade-off |
|---|---|---|
| Astro 7 static output + Tailwind CSS v4 (`@tailwindcss/vite`) | Ships almost no JS, gives component-based design with no server runtime, fits Single. | Hostinger's Node.js web apps (Astro SSR, Next.js, Express) would run on Single, but they would take the only website slot and share 1 GB RAM / 40 processes for no benefit to a mostly static site. Spring Boot cannot run here. WordPress is heavier and slower, and plugins add attack surface. |
| One vanilla-TS island for the form | It is one form. React or Preact would be dead weight. | Framework islands add 30–45 KB for no benefit. |
| **`wa.me` prefilled link for launch** | Free, needs no Meta approval, and the message arrives from the customer's own number so the owner can reply directly. | WhatsApp Cloud API needs Meta Business verification, an approved template (no free-form messages outside the 24-hour window) and usually a separate sending number. It is a later swap behind a `LeadNotifier` interface (§17). |
| **Fire-and-forget save + synchronous `window.open(_blank)` with a `location.href` fallback** (owner-specified save; open pattern from D1) | Popup blockers allow `window.open()` only when it runs synchronously inside the user's tap, so never after an `await`, timer or promise callback. Opening a new tab keeps our page alive on desktop, so the save acknowledgement, outbox cleanup and fallback link still work. If the popup is blocked (`null`), same-tab `location.href` still hands off. `keepalive` lets the POST finish even if the page unloads. | **Honest consequence:** the save is *dispatched* before the handoff, not *confirmed*. Server-only rejections are invisible to the customer. Mitigations: an exact client/server rule mirror (§7.4), a localStorage outbox with idempotent retry (§9.4), a `Ref` in the WhatsApp text so the owner can reconcile, and an email fallback when the DB fails (§8.4). The handoff never waits on the save (§9.3). |
| WhatsApp message built on the client only | Static site, and the server never returns a URL. A single builder avoids two message implementations drifting apart. | The server builds the owner *email* from validated fields. Different format, no parity needed. |
| Shared `catalog.json` (business, trip types, vehicles, destinations, packages, limits) | One whitelist is used by Astro at build, the TS validator and the PHP validator. | Duplicated lists drift. Parity is enforced by shared golden fixtures run by both Vitest and PHPUnit. |
| Public PHP entry points only: `api/enquiry.php` (+ `api/health.php`). Library code lives under `api/_lib/` with deny-all `.htaccess` **and** a `defined('PT_APP') or exit;` guard | Works the same with FTPS or hPanel Git deploy, and gives defence in depth if `.htaccess` is ever ignored. | Putting the library outside `public_html` is cleaner, but Git deploy can't place it there. **Secrets do live outside the web root** (§8.1). |
| No session or CSRF token (static pages) | CSRF defence is an exact `Origin` allowlist, plus `Content-Type: application/json`, plus Turnstile. | A session would need dynamic HTML. |
| Cloudflare Turnstile (free) + honeypot + min-fill-time + per-IP rate limit in MySQL | Bots will find the endpoint. | A file counter is racy under concurrency. reCAPTCHA is heavier and less private. |
| IPs stored only as HMAC-SHA256 with a server-side pepper | Rate limiting and abuse analysis work without keeping raw IPs (data minimisation). | A raw IP is personal data with no added value here. |
| VARCHAR + application whitelist instead of SQL ENUM | Adding a vehicle or trip type needs no `ALTER TABLE` through phpMyAdmin. | The DB itself does not enforce the values. The app validator is authoritative. |
| Dates validated in `Asia/Kolkata` on both sides; the date `min` is set by JS at runtime, **never baked at build time** | A static build would freeze the minimum at deploy time. | The server stays authoritative. A wrong device clock can show the wrong minimum, and the server then rejects it (§9.5). |
| One form instance on the page; every CTA scrolls to it and prefills it | One validation path and one set of IDs. Prefill from vehicle, package, destination and route CTAs makes the in-page form behave like a modal without being one. | A duplicated modal form (the competitor runs 6 instances) means duplicate IDs, drift and a heavier DOM. |
| No timed or exit-intent popups | An interruption hurts trust, and Google can demote intrusive interstitials on mobile. | The competitor opens a quote modal after 12 s. We rely on the hero form, the sticky "Get quote" button and in-page CTAs. |
| Placement-tagged WhatsApp links + a stored `cta` field | The owner sees which button produced each chat or lead, which is free attribution without analytics cookies. | UTM-only attribution misses direct chats. A third-party analytics script would cost performance and consent work. |
| No fares, ratings or unverified claims, even where the competitor shows them | The owner's no-fares decision, and facts we can't verify. | Fare tables, "₹/km" titles, star ratings and "24/7"/"verified drivers" badges drive clicks for them, but for us they would be false or unverified claims. |

---

## 5. Stack and versions (pin exact versions in lockfiles)

- **Node:** **24.x**, pinned in `.nvmrc` and in CI. Astro 7 needs ≥ 22.23.4. Node 26 is now the Active LTS, but Hostinger's Node runtime stops at 24.x, and 24 keeps a Hostinger-side build possible as a fallback. Node 22 reaches end of life in April 2027.
- **Front end:** `astro@7`, `@tailwindcss/vite` + `tailwindcss@4`, `@astrojs/sitemap`, `@astrojs/check`, `typescript@6` (strict). **Do not take TypeScript 7:** `@astrojs/check` supports only TypeScript 5 or 6. (Latest versions checked on 2026-12-02: astro 7.4.14, tailwindcss 4.3.5, @astrojs/sitemap 3.7.7, @astrojs/check 0.9.12.)
- **Fonts:** Astro Fonts API with self-hosted output (no runtime Google requests). Proposed pairing: **Baloo 2** (headings, 700/800) and **Mukta** (body, 400/600). Both have Devanagari coverage for a later Marathi/Hindi version. Latin subset at launch, `font-display: swap`, metric-matched fallbacks. Confirm the config syntax against the current Astro docs.
- **Tests:** `vitest`, `@playwright/test`, `@axe-core/playwright`, `@lhci/cli`.
- **PHP:** **8.5**, the newest minor hPanel offers. The site runs 8.5.13 since 2026-12-02. Use the same minor in CI. Composer runtime dependency: `phpmailer/phpmailer` (7.x). Dev: `phpunit/phpunit` (13.x, which needs PHP ≥ 8.4.1), `phpstan/phpstan` (level 8).
- **DB:** whatever Phase 0 reports (MariaDB or MySQL and version). The CI service image must match it.
- **Not allowed:** React/Vue/Svelte, jQuery, any CSS framework besides Tailwind, analytics that set cookies, Google Fonts at runtime, CDN-hosted JS except Turnstile, any Node or Java backend, WordPress, and Hostinger's AI site builders (the bundled Hostinger Credits are irrelevant to this stack).
- **Explicit non-goals (D13):** timed or exit-intent popups and modals · duplicated form instances · GSAP, Three.js/WebGL, jQuery, jQuery UI, Bootstrap, Font Awesome, mega-menu plugins · hardcoded star ratings or review counts · fare tables or "starting ₹X/km" copy · a back-to-top button (the sticky action bar covers navigation) · a blog at launch.

---

## 6. Information architecture and design

### 6.1 Pages
| Route | Content |
|---|---|
| `/` | **Header** (logo, nav: Services · Destinations · Vehicles · FAQ · Contact, call link, "WhatsApp us" link tagged `header`) → **Hero** (compact below 640 px, D8) → **Enquiry form** → **Trust strip** (D10) → **Services** (3 trip types; each CTA preselects its tab) → **Destinations grid** (17 cards; "Plan this trip" selects One Way, fills the destination, scrolls to the form and focuses Pickup) → **Popular routes** chips (D12, rendered only when `catalog.routes` is non-empty) → **Vehicle category cards** (D5) → **Packages** (D6, hidden while the list is empty) → **How it works** (1. share your trip → 2. WhatsApp opens with it ready → 3. we reply with a personalised quote) → **FAQ** (D7) → **Google Business Profile block** (D11, only when `gbpUrl` is set) → **Contact band** (tap-to-call, WhatsApp tagged `contact`) → **Footer** (disclaimer, Privacy, Terms, social links only if set, © year) → **Sticky mobile bar** (D9). |
| `/privacy/` | What is collected, why, where it is stored (server in India; Hostinger keeps backups in Singapore), retention, the short on-device outbox hold, how to request deletion (WhatsApp or phone), and that IPs are hashed. Draft only; the owner must approve. Not legal advice. |
| `/terms/` | **D14.** Short and owner-approved: the site takes enquiries only, a WhatsApp enquiry is not a booking, quotes and vehicle availability are confirmed directly with the owner, and the site states no fares. Linked from the footer and the form note. Draft only; not legal advice. |
| `/404.html` | Branded, with links home and to the form. |
| `/destinations/<slug>/` | **Built only when `catalog.destinations[i].page === true`**, which requires owner-approved unique copy of ≥ 150 words. Default is false for all, so none are built at launch. This avoids thin or doorway pages. |
| `/routes/<from>-to-<to>/` | **D12, built only when `catalog.routes[i].page === true`** (owner-confirmed pickup city + route). Template: H1 "<From> to <To> cab enquiry" · route facts (approximate distance and drive time, **from the owner or a source cited in the catalog entry**, labelled "approx.") · vehicle category cards · 4–6 route FAQs (owner-approved) · 4 related-route links · the enquiry form prefilled with pickup and drop · ≥ 300 words unique to that route. **No fares, no "starting ₹/km", no ratings.** Title pattern: "<From> to <To> Cab Enquiry \| Pritam Tours and Travels". None are built at launch. |

### 6.2 Art direction: "sunlit Konkan road trip", similar in spirit to the current site
- **Palette** (keep these tokens; contrast was measured on the old site): cream `#fff9e9`, paper `#fffefa`, ink `#173b36`, muted `#586c61`, orange `#f07842` (decorative only), **action-orange `#b94d2e`** (white text 5.04:1), **green `#15866c`** (white text 5.73:1), sun `#ffd34f`, sky `#a8e7df`, pink `#f7a58b`. Define them in Tailwind v4 `@theme` as `--color-*`. Re-measure every text/background pair you add; AA requires ≥ 4.5:1 for body text.
- **Motifs:** layered inline-SVG landscapes (sky gradient, sun, hills or sea, a dashed route line, a small generic vehicle silhouette with no brand or model). One SVG component, `DestinationArt`, with a theme variant per catalog theme. Each hero SVG must be ≤ 6 KB. No raster images until approved photos arrive.
- **Shape and depth:** 24 px card radius, pill buttons with a 5 px solid "pressed" shadow (as on the old site), soft section curves, generous whitespace.
- **Motion:** sun "breathing", a slow cloud drift, the vehicle easing along the route, card lift on hover. Everything turns off under `prefers-reduced-motion: reduce`. Animate transforms and opacity only.
- **Type scale:** fluid `clamp()` sizes. H1 is about 3–6 rem with tight tracking. Body ≥ 16 px, line-height about 1.6.
- **Mobile-first at 360 px:** no horizontal overflow at 360, 390, 768 or 1280 px. Tap targets ≥ 44 px.
- **Sticky mobile bar (D9), 3 equal actions:** **Call** (`tel:`) · **Get quote** (primary colour; scrolls to the form and focuses the first empty required field) · **WhatsApp** (placement `mobile-bar`). Shown below 768 px after the hero, and hidden while the form is in view (IntersectionObserver). Add bottom padding to `<body>` equal to the bar's height plus `env(safe-area-inset-bottom)` so the bar never covers the footer.
- **Mobile form-first (D8):** below 640 px the hero compacts to an eyebrow line, the H1 (≤ 3 lines) and one sentence, with the art band reduced to a thin strip or hidden. The trip tabs and the first form field must sit inside the first 812 px at a 375 px width. A Playwright assertion enforces this. Desktop keeps the full hero with the form beside it.
- **The LCP element is text** (the hero H1). The form sits above the fold on desktop.
- **Trust strip (D10):** 3 short items with small SVG icons, rendered from `catalog.trustClaims` where `confirmed: true`. Launch defaults, all already true: "Personal quote on WhatsApp" · "Vehicles from 5 to 50 seats" · "One-way, round trip & sightseeing". Owner-pending slots (`confirmed: false`, never rendered): "24/7 availability", "Verified drivers", "Clean, sanitised vehicles", "Typical reply within <N> minutes".
- **Vehicle category cards (D5):** one card per `catalog.vehicles` entry except `suggest`: generic SVG silhouette (no brand or model), approved category label, seat count, "Quote on request". Primary CTA "Enquire for this vehicle" preselects `vehicle`, scrolls to the form and focuses Name. Secondary CTA is a WhatsApp link tagged `vehicle-<id>`. **No models, luggage figures, AC or amenity claims** until the owner confirms them.
- **Photo slot for later:** `src/assets/destinations/<slug>.(jpg|png|webp)`. If present, render it with `astro:assets` `<Picture>` (AVIF + WebP, explicit width and height, lazy below the fold). Otherwise render the SVG art. No code change needed.

### 6.3 Accessibility (WCAG 2.2 AA)
Skip link · `lang="en"` · landmarks · a keyboard-operable menu (Escape closes it; `aria-expanded` and `aria-controls`) · the trip tabs as a radio group (`role="radiogroup"` or native radios styled as pills) · a visible `<label>` for every field · errors linked with `aria-describedby` and `aria-invalid` · an error summary that receives focus on a failed submit · visible focus (3 px) · package cards as native checkboxes · FAQ as native `<details>/<summary>` (keyboard and screen-reader support built in; the `name` attribute for an exclusive accordion where supported) · the sticky bar as a `<nav aria-label="Quick actions">` · the inline submit status in an `aria-live="polite"` region · `<noscript>` block with tap-to-call and a plain `wa.me` link.

### 6.4 FAQ (D7)
6–8 items from `catalog.faqs`, rendered only when `ownerApproved: true`. Draft questions, answered strictly from §2 facts: *Is this a booking?* (no, it's an enquiry; the owner replies on WhatsApp with a quote) · *How do I get a fare?* (send the form; the owner quotes from your route, dates, trip type and passengers) · *Which vehicle sizes can I ask for?* (approved category wording) · *Can I plan sightseeing with several stops?* (yes, list them in "Places to visit") · *How soon will you reply?* (**owner answer required**; hidden until approved) · *How do I change or cancel an enquiry?* (reply in the same WhatsApp chat or call) · *Do you store my details?* (yes, to answer your enquiry; link to /privacy/). The section ends with an "Ask on WhatsApp" link tagged `faq`. FAQPage JSON-LD is optional and off by default: Google no longer shows FAQ rich results for most sites, so it adds bytes for no SERP gain.

---

## 7. Enquiry form specification

### 7.1 Fields (limits are Unicode code points; the server uses `mb_strlen`)
| Field | Required when | Rule (client and server) |
|---|---|---|
| `tripType` | always | ∈ `round_trip` · `one_way` · `sightseeing` |
| `pickupLocation` | always | 1–120, free text (area or landmark) |
| `destinationId` | one_way, round_trip | ∈ catalog slugs ∪ `other` |
| `destinationOther` | destinationId = other | 1–120 |
| `placesToVisit` | sightseeing | 1–500 |
| `pickupDate` | always | `YYYY-MM-DD`, strict parse (reject `2026-02-31`). ≥ today (IST) and ≤ today + 365 (new sanity bound; the owner can change it). |
| `pickupTime` | always | `HH:MM` 24 h. If pickupDate is today (IST), it must be later than now (IST). |
| `returnDate` | round_trip | strict parse. ≥ pickupDate and ≤ today + 365. |
| `passengers` | always | integer 1–50 (`filter_var` INT, so no `3.5`, `1e2` or leading `+`) |
| `vehicle` | optional | ∈ `suggest` (default) · `seat_5` "5-seater car/SUV" · `seat_7` "7-seater car/SUV" · `tt_12` "12-seater Tempo Traveller" · `tt_17` "17-seater Tempo Traveller" · `bus_50` "Bus (up to 50 seats)". If passengers > seats, show a client hint only ("we'll suggest a suitable vehicle"). Never block on it. *(Owner to confirm the field: OPEN_QUESTIONS.)* |
| `packageIds[]` | optional | ≤ 20, distinct, each ∈ catalog package ids. Hidden while the list is empty. A package card's "Add to my enquiry" CTA ticks its id here (D6). |
| `cta` | optional | ∈ `catalog.placements` (`hero-form` default · `service-<trip>` · `destination-<slug>` · `route-<id>` · `vehicle-<id>` · `package-<id>` · `mobile-bar` · `faq` · `contact`). The **last** CTA that prefilled or focused the form, kept in a JS variable (never in storage). Unknown values are stored as `null`, never rejected. |
| `customerName` | always | 1–100 |
| `mobile` | always | normalise, then `^[6-9]\d{9}$` |
| `notes` | optional | 0–500 |
| hidden | — | `website` (honeypot), `cf-turnstile-response`, `clientUuid`, `fillMs`, `utmSource/Medium/Campaign` (≤ 100, `[A-Za-z0-9._-]`), `pagePath` |

Not built at launch: a pickup-city dropdown. The owner has not confirmed a service area. Once the owner provides the list, add `pickupCity` ∈ whitelist (§16).

### 7.2 Normalisation (identical in TS and PHP; golden fixtures prove it)
- Text: Unicode NFC (PHP `Normalizer` from `intl`; if `intl` is missing, record that and skip this step on both sides), strip C0/C1 control characters except `\n` in textareas, strip bidi overrides (U+202A–U+202E, U+2066–U+2069) and zero-width characters (U+200B–U+200D, U+FEFF), collapse runs of spaces, trim. Emoji are allowed in notes.
- Mobile: remove spaces, `(`, `)` and `-`. Then strip a leading `+91`, or a leading `91` when the result has 12 digits, or a leading `0` when it has 11 digits. Must pass: `+91 98765 43210`, `098765 43210`, `919876543210`, `+91-98765-43210`. Must fail: `+1 4155550100`, `5876543210`, `98765432`, `98765 432100`.
- Client `maxlength` counts UTF-16 code units, which is never fewer than code points, so the client is at least as strict as the server. Keep it that way.

### 7.3 WhatsApp message (`src/lib/whatsapp.ts`; pure function, unit-tested) — compact customer voice (D3)
The customer sends this from their own phone, so it is written in their voice. It has one field per line and no blank lines, which keeps it shorter to read and about 25% shorter as a URL than a spaced layout.
```
Hello Pritam Tours and Travels, I'd like a quote for this trip.
Ref: PT-1A2B3C4D
Trip: Round Trip
Name: <name>
Mobile: <10 digits>
Pickup: <text>
Drop: <catalog name | other text>     ← "Places: <text>" for sightseeing
Date: 05 Dec 2026, 7:30 AM
Return: 07 Dec 2026                   ← round trip only
Passengers: 4
Vehicle: 7-seater car/SUV             ← only if ≠ suggest
Packages: <names, comma-separated>    ← only if any
Notes: <notes>                        ← only if non-empty
```
- Wording rules: "quote", never "book", "booking" or "confirm". No fare, price or availability words. User text is inserted after normalisation (§7.2), so no control or bidi characters reach WhatsApp.
- Multi-line notes and places: keep the user's line breaks, and indent continuation lines by two spaces so each field stays visually grouped.

### 7.3a Direct WhatsApp links with placement tags (D4; `src/lib/whatsapp.ts#directLink`)
Every WhatsApp link that is **not** the form submission uses `https://wa.me/917083184709?text=` + `encodeURIComponent("Hello Pritam Tours and Travels, I'd like a trip quote. (via website · <placement>)")`, where placement ∈ `header` · `hero` · `vehicle-<id>` · `package-<id>` · `route-<id>` · `faq` · `contact` · `footer` · `mobile-bar` · `noscript`. Links are generated at build time from `catalog.placements`, so there is no runtime JS. Unit-test that every rendered `wa.me` href decodes to an allowed placement, and that `check-dist` finds no untagged `wa.me` links except the form's runtime URL.
- `Ref` = `PT-` + the first 8 hex characters of `clientUuid`, uppercased. The server **recomputes** it from the UUID and never trusts a client-sent ref.
- Format dates and times with fixed English month names and 12-hour time from the `HH:MM` input. Do not depend on `Intl` locale output.
- URL = `https://wa.me/917083184709?text=` + `encodeURIComponent(message)`.
- **Length cap:** if the encoded URL exceeds `MAX_WA_URL = 6000` characters (a conservative, configurable starting value; the real ceiling is UNVERIFIED), trim the notes, then the places, adding `… (full details saved — Ref PT-…)`. The DB keeps the full text. Test with long Marathi/Devanagari input, where each character encodes to 9 URL characters.

### 7.4 Rule parity
`tests/fixtures/enquiries/*.json` holds input, expected normalised output, expected field errors (keys only) and, when valid, the expected message. Vitest runs them through `enquiry-rules.ts` + `whatsapp.ts`. PHPUnit runs the same files through `Validator.php`. If either side fails, the build is red.

---

## 8. Backend specification (`public/api/`)

### 8.1 Files and config
```
public/api/enquiry.php        public entry
public/api/health.php         200 {"ok":true} | 503 (checks a DB ping); no details
public/api/.htaccess          deny all except enquiry.php and health.php; no indexes
public/api/_lib/.htaccess     Require all denied
public/api/_lib/*.php         bootstrap, Config, Http, Validator, RateLimiter, TurnstileVerifier (+ Fake for tests), LeadRepository, Mailer (LeadNotifier), Log
public/api/_lib/cron/*.php    retry-email.php, purge.php (exit unless PHP_SAPI === 'cli')
public/api/_lib/catalog.json  generated by scripts/sync-catalog.mjs (gitignored)
public/api/_lib/vendor/       composer --no-dev output (gitignored, built in CI)
```
Secrets live in `config.php` **outside the web root**: `dirname(__DIR__, 3) . '/pt-private/config.php'` from `_lib/` (that is `/home/uXXXX/domains/pritamtours.in/pt-private/config.php`; Phase 0 confirms the path). The env var `PT_CONFIG` overrides the path for dev and CI. The file is created once through hPanel File Manager and never deployed by CI. A committed `config.example.php` lists the keys: `env` (prod|staging|test), DB DSN/user/pass, Turnstile secret, allowed origins, SMTP host/port/user/pass/from, owner email, IP pepper (32 random bytes, base64), retention days, rate limits. Bootstrap **refuses to start** (logs and returns 503) when `env=prod` and the Fake Turnstile verifier, a non-HTTPS origin or an empty pepper is configured. Unit-test this guard.

### 8.2 `enquiry.php` pipeline (fail fast and in this order)
| Step | Rule | Response |
|---|---|---|
| Method | POST only | 405 + `Allow: POST` |
| Size | `CONTENT_LENGTH` ≤ 16 KB; read `php://input` with that limit | 413 |
| Content-Type | `application/json` | 415 |
| Origin | `Origin` ∈ allowlist (`https://pritamtours.in`, plus `https://staging.pritamtours.in` on staging). If `Origin` is absent, accept only a `Referer` that starts with an allowed origin. | 403 |
| JSON | `json_decode(..., flags: JSON_THROW_ON_ERROR, depth: 4)`; must be an object; unknown keys ignored | 400 |
| Honeypot | `website` non-empty | **204** (fake success, store nothing) |
| Min fill time | `fillMs` < 2500 | **204** (same) |
| Rate limit | per IP hash: 5 per 10 min and 20 per day | 429 + `Retry-After` |
| Validate | §7.1–7.2 rules, shared catalog | 422 `{ok:false, errors:{field:"code"}}` |
| Turnstile | POST `https://challenges.cloudflare.com/turnstile/v0/siteverify` with `secret`, `response`, `remoteip`, `idempotency_key`. Require `success`, `hostname` ∈ allowed and `action === "enquiry"`. Timeout 5 s. Tokens are single-use and valid for 300 s. | 403 `{errors:{turnstile:"failed"}}` |
| Insert | prepared statement. Duplicate `client_uuid` → idempotent | 201 `{ok:true, ref}` / 200 `{ok:true, ref, duplicate:true}` |
| Post-response | `ignore_user_abort(true)`, then `litespeed_finish_request()` (or `fastcgi_finish_request()` if present, otherwise flush), then email | — |

Every response sets `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store` and `X-Content-Type-Options: nosniff`. `display_errors=0`. Errors never echo internals.

### 8.3 Data layer
- PDO: `mysql:host=…;dbname=…;charset=utf8mb4`, `ERRMODE_EXCEPTION`, `EMULATE_PREPARES=false`, non-persistent. Store `created_at` in **UTC** (`UTC_TIMESTAMP()`). All business-date logic uses `new DateTimeZone('Asia/Kolkata')`.
- The rate limiter uses fixed windows with the window index inside the key: `bucket = HMAC(pepper, scope|ip|floor(now/window))`. It does `INSERT … ON DUPLICATE KEY UPDATE hits = hits + 1`, then reads `hits`. This syntax works on both MariaDB and MySQL; do not use `VALUES()` or the `AS new` alias.
- IP = `REMOTE_ADDR`. Trust a forwarded header **only** if Phase 0 shows a CDN or proxy in front, and then only when `REMOTE_ADDR` is inside that proxy's published ranges.

### 8.4 Failure policy (a lead must survive whatever single failure it can)
- DB insert fails (down, or `max_user_connections`): try the email **anyway** with the full lead, log `db_fail` with the ref, return 202 `{ok:true, stored:false}`. If the email also fails, return 503 and the client outbox keeps the lead (§9.4).
- SMTP fails: `email_status='failed'`, `email_attempts+1`. Cron retries.
- Per-mobile email throttle: if the same mobile has more than 3 enquiries in 24 h, store the lead but set `email_status='skipped'`, so a spammer cannot flood the owner's inbox.

### 8.5 Owner email (backup channel)
- PHPMailer over SMTP to the owner's notification address (owner input). **Decided 2026-12-02: the Hostinger mailbox trial won't be paid for, so use Gmail SMTP** (`smtp.gmail.com`, 465/SSL or 587/STARTTLS) with an app password. That needs 2-Step Verification on the sending Google account. The From address is that Gmail account; Gmail rewrites any other From, so don't use `enquiries@pritamtours.in`. Keep the app password only in `config.php` outside the web root (§8.1). Phase 0 checks that Hostinger allows outbound connections to `smtp.gmail.com`.
- Subject comes **only** from whitelisted values and the ref: `New enquiry PT-1A2B3C4D · One Way · 05 Dec`. User input never goes into headers. The body is plain text with every field, plus `Source: <cta>` so the owner sees which button produced the lead.
- **If Gmail SMTP is blocked from the server:** fall back to PHP `mail()` (poor deliverability; last resort). Record the final choice in DECISIONS.

### 8.6 Cron (hPanel → Cron Jobs; use the PHP path Phase 0 recorded)
- `retry-email.php` every 15 min: rows with `email_status='failed'` and `email_attempts < 3`, created in the last 48 h.
- `purge.php` daily at 03:30 IST: `rate_limits` past `expires_at`; `enquiries` older than `retention_days` (default 365, owner to confirm); log rotation over 5 MB.

### 8.7 Schema (`db/migrations/001_init.sql`; idempotent; applied by phpMyAdmin import)
```sql
CREATE TABLE IF NOT EXISTS enquiries (
  id               BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  client_uuid      CHAR(36)         NOT NULL,
  ref              CHAR(11)         NOT NULL,
  created_at       DATETIME         NOT NULL,              -- UTC
  trip_type        VARCHAR(16)      NOT NULL,
  customer_name    VARCHAR(100)     NOT NULL,
  mobile           CHAR(10)         NOT NULL,
  pickup_location  VARCHAR(120)     NOT NULL,
  destination_id   VARCHAR(40)      NULL,
  destination_text VARCHAR(120)     NULL,
  places_to_visit  VARCHAR(500)     NULL,
  pickup_date      DATE             NOT NULL,
  pickup_time      TIME             NOT NULL,
  return_date      DATE             NULL,
  passengers       TINYINT UNSIGNED NOT NULL,
  vehicle_pref     VARCHAR(16)      NOT NULL DEFAULT 'suggest',
  package_ids      VARCHAR(1000)    NULL,                  -- JSON array text
  notes            VARCHAR(500)     NULL,
  utm_source       VARCHAR(100)     NULL,
  utm_medium       VARCHAR(100)     NULL,
  utm_campaign     VARCHAR(100)     NULL,
  page_path        VARCHAR(200)     NULL,
  cta              VARCHAR(32)      NULL,                  -- D4 placement whitelist; NULL if unknown
  ip_hash          BINARY(32)       NOT NULL,
  user_agent       VARCHAR(255)     NULL,
  email_status     VARCHAR(12)      NOT NULL DEFAULT 'pending',  -- pending|sent|failed|skipped
  email_attempts   TINYINT UNSIGNED NOT NULL DEFAULT 0,
  status           VARCHAR(12)      NOT NULL DEFAULT 'new',      -- new|contacted|quoted|won|lost|spam (owner edits in phpMyAdmin)
  UNIQUE KEY uq_client_uuid (client_uuid),
  KEY ix_created (created_at),
  KEY ix_mobile_created (mobile, created_at),
  KEY ix_ref (ref),
  KEY ix_email_retry (email_status, email_attempts, created_at),
  KEY ix_cta_created (cta, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket     BINARY(32)        NOT NULL PRIMARY KEY,
  hits       SMALLINT UNSIGNED NOT NULL,
  expires_at DATETIME          NOT NULL,
  KEY ix_expires (expires_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version VARCHAR(32) NOT NULL PRIMARY KEY,
  applied_at DATETIME NOT NULL
) ENGINE=InnoDB;
```
Hostinger gives one full-privilege user per DB, so least privilege isn't available. Prepared statements everywhere are mandatory. `docs/OWNER_GUIDE.md` includes saved phpMyAdmin queries: today's leads, leads by ref, unsent emails, leads per `cta` over the last 30 days (which buttons work). It also warns that exports opened in Excel can execute cells starting with `= + - @`; any export script must prefix those cells with `'`.

---

## 9. Front-end island (`src/scripts/enquiry-form.ts` + pure libs in `src/lib/`)

### 9.1 Behaviour
- **Trip switching:** show or hide the conditional fields, toggle `required`, and **clear hidden values** so stale data never goes into the message.
- **Dates:** on load, on `pageshow` and on `visibilitychange`, set `min` from today in IST (`Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Kolkata'}).formatToParts`). Keep `returnDate.min` at or after pickupDate. Set `max` to today + 365. Never read `min` from build-time HTML.
- **Mobile:** live normalisation on blur, matching §7.2.
- **Validation:** the same `enquiry-rules.ts` the fixtures test. On failure, show an error summary, focus it and mark each field.
- **Prefill CTAs (one shared `prefillForm({trip, destinationId, pickup, vehicle, packageId, cta})` helper):**
  - Destination cards and service CTAs: set the trip type, fill the destination, smooth-scroll (instant under reduced motion) and focus pickup.
  - Vehicle cards (D5): set `vehicle` and focus Name.
  - Package cards (D6): tick the package and scroll to the package picker.
  - Route chips (D12): set One Way, pickup and drop (or `other` + text when the drop isn't in the catalog), then focus the date.
  - Sticky "Get quote" (D9): focus the first empty required field.
  - Each CTA records its placement in the in-memory `cta` (§7.1). Prefill never overwrites a field the user already typed in unless that field is the CTA's own target.
- **Double submit:** disable the button. Re-enable it after **2.5 s**, or on `pageshow` when `event.persisted` is true, and generate a fresh `clientUuid` for any next attempt.

### 9.2 Turnstile
- Load `https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit` **lazily**, on the first focus inside the form or when the form comes within 200 px of the viewport. Render explicitly with `action: 'enquiry'`, `appearance: 'interaction-only'`, `refresh-expired: 'auto'`.
- On submit: if the token is ready, include it. **Never wait for it** (a wait would break the synchronous open in §9.3 step 5). If it isn't ready (script blocked, slow or not yet solved), hand off to WhatsApp immediately. The lead goes to the outbox without a token, the server rejects that save with a logged 403, and the outbox retries with a fresh token on the next visit. To make a missing token rare: start loading the script on the first form focus, and disable nothing while it loads.
- Local, CI and e2e use Cloudflare's documented dummy test keys, or a stubbed `api.js`. Never use the production secret outside prod.

### 9.3 Handoff sequence (in the submit handler, in this order)
1. `const lead = buildPayload()`; `outbox.put(lead)`.
2. `send(lead)`: `fetch('/api/enquiry.php', {method:'POST', keepalive:true, headers:{'Content-Type':'application/json'}, body})`. Feature-detect, falling back to `navigator.sendBeacon(new Blob([body], {type:'application/json'}))`. Body ≤ 16 KB (the keepalive budget is 64 KB).
3. `.then(res => if non-retryable → outbox.remove(uuid))`. Because WhatsApp opens in a new tab or the app, our page normally stays alive, so this usually runs. The same-tab fallback is the only path where it may not, and the outbox covers that.
4. `HANDOFF_SAVE_WAIT_MS` is **fixed at 0**: the open in step 5 must stay synchronous. Waiting for the save response before opening would get the popup blocked (D1). Delete the knob if it adds nothing.
5. **Open WhatsApp synchronously (D1):**
   ```ts
   const w = window.open(waUrl, '_blank');          // NO 'noopener' feature string: it forces a null return, so a blocked popup can't be detected
   if (w) { try { w.opener = null; } catch {} }     // sever the opener ourselves
   else   { location.href = waUrl; }                // popup blocked or in-app browser → same-tab handoff
   ```
   Rule: **never call `window.open` after an `await`, a timer, a promise callback or a Turnstile wait.** If the Turnstile token isn't ready at tap time (§9.2), skip the wait: send the lead without a token (the server logs a 403 and the outbox keeps it) and open WhatsApp at once. The handoff matters more than the save.
6. **Inline status immediately (D2)**, in an `aria-live="polite"` region under the button: "Opening WhatsApp…", then a **"Tap here if WhatsApp didn't open"** `<a href=waUrl target="_blank" rel="noopener noreferrer">`, a tap-to-call link and "Your ref: PT-…". The same panel reappears on `pageshow` (bfcache return).

### 9.4 Outbox (`src/scripts/outbox.ts`)
localStorage key `pt_outbox_v1`, holding at most 3 items, each ≤ 24 h old (expired items are dropped on read). The Turnstile token is never stored. On the next home-page load, take the **most recent** pending item, get a fresh token and resend it with the same `clientUuid` (the server dedupes). Remove it on 2xx, 400, 403-origin, 413, 415 or 422. Keep it on network errors, 429, 503 and 403-turnstile. Wrap every storage call in try/catch, because storage can throw in private modes. Disclose this short on-device holding in `/privacy/`.

### 9.5 Edge-case register (each needs a test or a documented manual check)
| Case | Handling |
|---|---|
| iOS Safari / Chrome popup blocking | `window.open` runs only synchronously in the submit handler. A `null` return falls back to `location.href` (D1). Playwright covers both paths. |
| In-app browser (Instagram, Facebook, Gmail WebView) blocks or swallows `window.open` | The `null` → `location.href` fallback plus the immediate "Tap here" link (D2). Manual check on a real phone before launch. |
| Popup opened but WhatsApp not installed (desktop) | The new tab shows the wa.me page offering WhatsApp Web, and our tab stays put with the status panel |
| COOP header vs `window.open` | Use `Cross-Origin-Opener-Policy: same-origin-allow-popups` (§10), not `same-origin`, so opening the popup behaves predictably |
| Back button / bfcache after WhatsApp | `pageshow` resets the button, refreshes the date `min`, shows the fallback panel |
| Page left open past IST midnight | `min` refreshes on `visibilitychange`; the server re-checks |
| Wrong device clock or timezone | The client shows a possibly wrong `min`; the server's 422 is invisible under fire-and-forget, so the owner still gets the WhatsApp. Count these in the logs. |
| Date input unsupported or typed by hand | `pattern="\d{4}-\d{2}-\d{2}"`; the server parses strictly with `createFromFormat('!Y-m-d')`, checks `getLastErrors()` and requires a round-trip format match |
| Turnstile blocked by an ad blocker or a corporate proxy | No wait. Immediate handoff → token-less save → logged 403 → outbox retry on the next visit |
| Token expired (form open > 5 min) | `refresh-expired: auto`; the server's 403 keeps the item in the outbox |
| JS disabled | `<noscript>` with tap-to-call + `wa.me/917083184709?text=` generic greeting |
| Very long Devanagari input | §7.3 cap and trim; the full text is in the DB |
| Bidi or zero-width spoofing in names | Stripped (§7.2) |
| www / http | hPanel "Force HTTPS" toggle (on, observed 2026-12-02; no `.htaccess` HTTPS redirect, which can loop behind the TLS-terminating CDN) + `.htaccess` www → apex 301 |
| Direct "WhatsApp us" links (header, cards, FAQ, footer, mobile bar) | Placement-tagged greeting (§7.3a). They bypass the DB by design (a direct chat, not a form lead), and the tag tells the owner where the chat came from. Document this in OWNER_GUIDE. |
| Prefill CTA clicked after the user has typed | `prefillForm` overwrites only the CTA's own target field, and warns visibly when it changes the trip type |
| Sticky bar covering content or the iOS home indicator | Body bottom padding = bar height + `env(safe-area-inset-bottom)`; the bar hides while the form is in view |

---

## 10. SEO, metadata, privacy, security headers

- **Per page:** `<title>`, meta description, canonical (absolute, trailing slash), OG title, description and url, `og:image` only once an approved 1200×630 image exists, `theme-color`, SVG favicon plus 180 px PNG apple-touch-icon (from the placeholder logo).
- **JSON-LD** `TravelAgency`: `name`, `url`, `telephone: "+91-9022009191"`, `address` (P26). Add `areaServed` and `openingHours` **only after owner confirmation**. Add `sameAs` (GBP and social URLs) only when they are set in the catalog. Never add `aggregateRating` or reviews. Skip the WebSite `SearchAction` (there is no site search). Route pages get `BreadcrumbList` (Home › Routes › <route>).
- **Title and meta copy:** no prices, "lowest", "cheapest", "24*7" or "best" claims. Pattern: "<Topic> | Pritam Tours and Travels". The description says what the visitor can do: "Send your trip details and get a personal quote on WhatsApp."
- **Google Business Profile block (D11):** rendered only when `catalog.business.gbpUrl` is set: "See us on Google" (`gbpUrl`) + "Get directions" (owner-supplied Maps URL). **No hardcoded rating or review count.** It would go stale and become an unverifiable claim. No third-party review widget either (third-party JS, CSP and performance cost).
- **Footer legal and social:** Privacy and Terms always (both must resolve, D15). Social icons only for URLs set in `catalog.business.social`. No developer credit.
- `@astrojs/sitemap` (`site` set per environment). `robots.txt` from an endpoint: prod allows all and lists the sitemap; staging uses `Disallow: /` plus an `X-Robots-Tag: noindex` header.
- **Privacy notice by the submit button:** "Your details are saved to answer this enquiry. See our Privacy note and Terms." (draft for the owner to approve; both links resolve). Whether to add an explicit consent checkbox under India's DPDP Act 2023 is an owner decision; record it in OPEN_QUESTIONS. No analytics at launch.
- **CSP:** Astro's `security.csp` (introduced in Astro 6; confirm the option names in the Astro 7 docs) emits a per-page `<meta>` CSP with hashes for Astro's scripts and styles. Configure `scriptDirective.resources: ["'self'", "https://challenges.cloudflare.com"]` and `directives: ["default-src 'self'", "img-src 'self' data:", "font-src 'self'", "connect-src 'self'", "frame-src https://challenges.cloudflare.com", "form-action 'self'", "base-uri 'self'", "object-src 'none'", "upgrade-insecure-requests"]`. Check Turnstile's needs against Cloudflare's CSP reference page. `frame-ancestors` is ignored in `<meta>`, so set it as a header.
- **`public/.htaccess`** (verify each line on staging with `curl -I`): `Options -Indexes` · `ErrorDocument 404 /404.html` · www → apex 301 · `Header always set` for HSTS (**ramp:** `max-age=300` at launch → 86400 after a week → 31536000 after a month; no `includeSubDomains` or preload yet), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=()`, `Content-Security-Policy: frame-ancestors 'none'` (header CSP and meta CSP intersect, so they don't conflict), `X-Frame-Options: DENY`, `Cross-Origin-Opener-Policy: same-origin-allow-popups` (not `same-origin`: we open the wa.me popup ourselves, §9.3) · `Header unset X-Powered-By` (belt and braces: `expose_php` is already Off in hPanel → PHP Configuration, set 2026-12-02) · `Cache-Control: no-cache` for `*.html`; deny dotfiles, `*.md`, `*.sql`, `composer.*`. `public/_astro/.htaccess` sets `Cache-Control: public, max-age=31536000, immutable`. Check LiteSpeed's compression (gzip/br) with curl.

---

## 11. Repository layout

```
pritamtours/
├─ CLAUDE.md                  short rules + links to docs (≤60 lines)
├─ astro.config.mjs  tsconfig.json  package.json  package-lock.json  .nvmrc
├─ composer.json  composer.lock     ("config": {"vendor-dir": "public/api/_lib/vendor"})
├─ phpunit.xml  phpstan.neon  playwright.config.ts  vitest.config.ts  lighthouserc.json
├─ src/
│  ├─ data/catalog.json       business (name, phone, whatsapp, gbpUrl, mapsUrl, email, social[]) · tripTypes ·
│  │                          vehicles · destinations · packages · routes[] · faqs[] · trustClaims[] ·
│  │                          placements[] · limits
│  ├─ lib/                    enquiry-rules.ts · whatsapp.ts (message + directLink) · dates-ist.ts · normalize.ts   (pure, no DOM)
│  ├─ scripts/                enquiry-form.ts · prefill.ts · turnstile.ts · outbox.ts · nav.ts · action-bar.ts
│  ├─ components/             Header · Hero · EnquiryForm · TripTabs · PackagePicker · TrustStrip · Services ·
│  │                          DestinationCard · DestinationArt · PopularRoutes · VehicleCards · VehicleArt ·
│  │                          PackageCards · HowItWorks · Faq · GbpBlock · ContactBand · MobileActionBar ·
│  │                          Footer · Seo · JsonLd · WaLink (placement-tagged)
│  ├─ layouts/Base.astro
│  ├─ pages/                  index.astro · privacy.astro · terms.astro · 404.astro · robots.txt.ts ·
│  │                          destinations/[slug].astro (gated) · routes/[route].astro (gated)
│  ├─ assets/destinations/    (approved photos later)
│  └─ styles/global.css       @import "tailwindcss"; @theme { … }
├─ public/
│  ├─ .htaccess  favicon.svg  apple-touch-icon.png  _astro/.htaccess
│  └─ api/  enquiry.php  health.php  .htaccess  _lib/{…}
├─ db/migrations/001_init.sql
├─ scripts/  sync-catalog.mjs · check-dist.mjs · router.php (local preview) · smoke.sh
├─ tests/  unit/ (vitest) · php/ (phpunit) · e2e/ (playwright) · fixtures/enquiries/*.json
├─ .github/workflows/  ci.yml · deploy.yml
└─ docs/  MASTER_PROMPT.md · COMPETITOR_TEARDOWN_ROYALCABS.md · ENVIRONMENT.md · DECISIONS.md · STATE.md ·
          OPEN_QUESTIONS.md · RUNBOOK.md · OWNER_GUIDE.md
```
`scripts/sync-catalog.mjs` runs in `predev` and `prebuild` and copies `src/data/catalog.json` to `public/api/_lib/catalog.json`. A unit test asserts that the two files are byte-identical after a build.

`scripts/check-dist.mjs` fails the build if any of these hold: a `.map` file, `config.php`, `.env*`, phpunit or any dev package under `dist/api/_lib/vendor`; a page without a title, description, canonical or CSP meta; any `http://` reference, `localhost`, or an external host other than the site's own origin, `challenges.cloudflare.com`, `wa.me`, `schema.org` (JSON-LD context) and the hosts of URLs set in `catalog.business` (GBP, Maps, social); a JS or CSS budget overrun (§1); a WhatsApp number other than `917083184709`; a `wa.me` link in HTML without an allowed placement tag (§7.3a); a rendered trust claim or FAQ entry that isn't confirmed or owner-approved; any of "₹", "/km", "lowest price", "cheapest", "24/7", "24*7", "verified driver" or "rating" in rendered copy (case-insensitive, word-boundary match), unless the matching catalog entry is confirmed; more than one `<form>` with the enquiry fields on a page (D13).

**Link-integrity gate (D15):** `check-dist.mjs` parses every `href` and `src` in `dist/**/*.html`. It resolves internal ones against `dist/` (with trailing-slash and `index.html` rules) and fails on any missing target or `#fragment` id. External links are listed in the report, not fetched.

---

## 12. Local environment (Windows + WSL Ubuntu 24.04)

Keep the repo on the **WSL ext4 filesystem** (`~/projects/pritamtours`), not `/mnt/d/…`: npm and Vite file I/O over the Windows mount is several times slower. Open it with `code .` (VS Code WSL extension) or from Explorer at `\\wsl.localhost\Ubuntu-24.04\home\<you>\projects\pritamtours`.

```bash
# Node (nvm; install nvm per its README first)
nvm install 24 && nvm use 24 && node -v               # 24.x (matches .nvmrc; not --lts, which now gives 26)
# PHP matching hPanel's minor: 8.5 (24.04 ships 8.3, so add ppa:ondrej/php first)
sudo add-apt-repository -y ppa:ondrej/php
sudo apt update && sudo apt install -y php8.5-cli php8.5-mysql php8.5-mbstring php8.5-intl php8.5-curl php8.5-xml unzip
# Composer: official installer with checksum verification (getcomposer.org/download)
# DB matching Phase 0 (example: MariaDB 11) via Docker Desktop
docker run -d --name pt-db -p 3306:3306 -e MARIADB_ROOT_PASSWORD=devroot -e MARIADB_DATABASE=pritam mariadb:11
docker exec -i pt-db mariadb -uroot -pdevroot pritam < db/migrations/001_init.sql

# scaffold (Phase 1)
npm create astro@latest pritamtours -- --template minimal   # then set "extends": "astro/tsconfigs/strict" in tsconfig.json
cd pritamtours && npx astro add tailwind sitemap
composer require phpmailer/phpmailer && composer require --dev phpunit/phpunit phpstan/phpstan

# daily loop (two terminals)
npm run dev                                   # Astro on :4321; Vite proxies /api → :8081
PT_CONFIG=$PWD/.local/config.php php -S 127.0.0.1:8081 -t public
# full-fidelity local preview of the built site + PHP
npm run build && PT_CONFIG=$PWD/.local/config.php php -S 127.0.0.1:8080 -t dist scripts/router.php
npm test && vendor/bin/phpunit && npx playwright test
```
`.local/` is gitignored. `php -S` ignores `.htaccess`, so header, deny and redirect rules are verified only on staging (§14).

---

## 13. Testing

| Layer | Must cover |
|---|---|
| Vitest | Every fixture; mobile normalisation pass/fail sets; IST boundary with fake timers at `18:29:59Z` and `18:30:00Z` (IST midnight); same-day past time; return < pickup; passengers 0, 1, 50, 51 and `3.5`; the compact message (D3) for each trip type, with and without packages, vehicle and notes, including multi-line notes; no "book", "booking" or "confirm" in any generated message; encoding of `& ? # + % \n` and Devanagari; the URL cap and trim; the ref from the UUID; `directLink(placement)` for every placement, with an unknown placement throwing at build time; the `cta` whitelist (unknown → `null`) |
| PHPUnit (real DB service in CI) | The same fixtures; each pipeline status code (405, 413, 415, 403 origin, 400, 204 honeypot, 204 fast-fill, 429, 422, 403 turnstile, 201, 200 duplicate); the rate-limit window rollover; idempotent insert; DB-down → email path → 202; the per-mobile email throttle; the bootstrap prod-guard; no PII in log lines; `cta` stored when whitelisted and `NULL` otherwise; the email body carries `Source:` |
| Playwright (Chromium + WebKit, iPhone and Pixel viewports) | Trip switching clears stale fields; prefill from destination cards, service CTAs, vehicle cards (D5), package cards (D6), route chips (D12, with a fixture catalog) and sticky "Get quote" (D9), each with the correct focus target and `cta`; prefill not clobbering typed fields; client error summary and focus. **Handoff, both paths (D1):** (a) popup allowed: `context.waitForEvent('page')` catches the new tab, its URL matches `https://wa.me/917083184709?text=…` (route `https://wa.me/**` to a stub, never the real site), the decoded text equals the fixture, and the original page still shows the status panel; (b) popup blocked: stub `window.open = () => null` via `addInitScript` and assert same-tab navigation to the stubbed wa.me URL. **Immediate fallback (D2):** the status region and the "Tap here if WhatsApp didn't open" link exist within 100 ms of submit, and the button re-enables after 2.5 s. **Mobile form-first (D8):** at 375×812 the trip tabs and first field have `boundingBox().y + height ≤ 812`. **Sticky bar (D9):** visible after the hero, hidden while the form intersects. FAQ `<details>` keyboard toggle. Every rendered `wa.me` href decodes to an allowed placement. Bfcache fallback panel; outbox retry after a simulated 503; menu keyboard behaviour; no horizontal overflow at 360, 390, 768 and 1280; axe scan |
| Lighthouse CI | Budgets from §1 against `dist` served by `router.php` |
| `scripts/smoke.sh <base-url>` (staging and prod; **non-mutating**) | 200 for `/`, `/privacy/`, `/terms/`, `/sitemap-index.xml`, `/robots.txt`, and **every internal link in the home page's header, footer and sticky bar** (D15: crawl one level from `/`, same origin only); 404 page body; `Cross-Origin-Opener-Policy: same-origin-allow-popups` present; headers present; `_astro` immutable caching; `api/_lib/bootstrap.php` and `.htaccess` → 403 or 404; `GET /api/enquiry.php` → 405; bad Origin → 403; 20 KB body → 413; honeypot payload → 204; `health.php` → 200. **Never a valid lead.** |

Real-device checks (manual, before launch): Android Chrome and iPhone Safari (popup handoff opens the WhatsApp app, "Tap here" fallback, back button, date picker, sticky bar over the home indicator), the **Instagram, Facebook and Gmail in-app browsers** (popup blocked → same-tab fallback), plus WhatsApp Web on desktop Chrome, Edge and Firefox (new tab opens, our tab keeps the status panel). The owner sends one real enquiry containing Marathi text and confirms both the WhatsApp message and the email arrived, and that the row exists.

---

## 14. CI/CD

**`ci.yml`** (every push and PR):
1. Node LTS from `.nvmrc`, `npm ci`, `astro check`, Vitest.
2. Composer install (dev), PHPStan, PHPUnit against a `services:` DB container matching Phase 0.
3. `composer install --no-dev --classmap-authoritative`, then `npm run build` (runs `check-dist`).
4. Playwright + Lighthouse CI against `php -S … dist scripts/router.php` with the test config.
5. Upload `dist/` as an artifact (keep 10 runs, for rollback).

**`deploy.yml`:** on `main` after CI → **staging** automatically. **Production** runs only through `workflow_dispatch` with `environment: production` and a required reviewer.

1. Download the artifact built for that environment (`SITE_URL` differs).
2. FTPS upload with `lftp` from GitHub secrets (`FTP_HOST`, `FTP_USER`, `FTP_PASSWORD`, `REMOTE_ROOT`):
```bash
lftp -u "$FTP_USER","$FTP_PASSWORD" "$FTP_HOST" -e "
  set ftp:ssl-force true; set ftp:ssl-protect-data true; set ssl:verify-certificate yes;
  set net:max-retries 3; set net:timeout 20;
  mirror -R --parallel=4 --exclude-glob '*.html' dist/ $REMOTE_ROOT/;   # 1) new hashed assets + PHP first
  mirror -R --parallel=4 --include-glob '*.html' dist/ $REMOTE_ROOT/;   # 2) then HTML (no page ever points at a missing asset)
  quit"
```
3. **Stale cleanup:** delete remote `_astro/*` files not referenced by the current *or previous* release (keep one release of overlap for cached HTML). Never delete outside `$REMOTE_ROOT`. Exclude `.well-known/`, the staging folder if it is nested inside `public_html`, and anything Hostinger owns.
4. Run `smoke.sh` against the target and fail the job on any error. Purge the Hostinger CDN cache if Phase 0 shows it caches HTML.
5. **Rollback** = re-run the deploy with an earlier artifact.

Pin third-party actions to commit SHAs. The FTP password is the main hosting credential: keep it in GitHub Environment secrets only and rotate it if it is ever exposed. **Fallback path:** CI pushes `dist/` to an orphan `deploy` branch, and hPanel Git auto-deploys it. The target folder must be empty on first connect, and this path gives no upload ordering.

---

## 15. Phases and gates

| Phase | Scope | Gate (all must be true, with evidence in STATE.md) |
|---|---|---|
| **0 · Discovery** | §3 checks, using hPanel access the owner or Shailu provides. Write `docs/ENVIRONMENT.md`. Create the Turnstile widget (hostnames: apex, staging). Create the 2 DBs and import the migration on staging. | Every §3 row is filled in with an observed value or marked UNVERIFIED. The diag file is deleted. |
| **1 · Scaffold + design system + static pages** | Repo, CLAUDE.md, catalog (with empty placeholder slots), Tailwind theme, fonts, all sections incl. trust strip, vehicle category cards, FAQ, GBP block (hidden while empty), compact mobile hero, 3-button sticky bar, SVG art, privacy, terms and 404, gated destination and route templates (built against a fixture catalog in tests only), placement-tagged links, SEO metadata, sitemap and robots, CSP | Lighthouse budgets met on the local preview; axe clean; no overflow at the 4 widths; mobile form-first assertion green; check-dist green, including link integrity, claim and fare word scan, and the placement-tag check |
| **2 · Client enquiry** | rules/whatsapp/dates libs + fixtures (compact message), island, prefill helper for all CTAs, Turnstile lazy-load (test keys, never awaited), synchronous `window.open` handoff with `location.href` fallback, immediate status and "Tap here" link, outbox | Vitest + Playwright green, covering both handoff paths; JS budget met |
| **3 · PHP + DB + email** | Pipeline, rate limit, Turnstile verifier, repository, mailer, cron scripts, health | PHPUnit + PHPStan green; fixture parity green |
| **4 · Hardening** | `.htaccess` files, header CSP, failure-policy paths, edge-case register, OWNER_GUIDE, RUNBOOK | Fresh-context security review: no High or Critical open |
| **5 · CI/CD + staging** | Workflows, staging basic auth + noindex, first staging deploy, cron set up on staging | Smoke green on staging; real-device checks recorded |
| **6 · Production launch** | Prod config file, cron, DNS and SSL, HSTS ramp start, Search Console + sitemap submission, owner's real enquiry | Owner has approved the Privacy and Terms text and all copy; smoke green on prod (incl. link integrity); the owner's real enquiry is confirmed in WhatsApp, email and the DB, with the right `cta` |

---

## 16. Owner inputs (ask; launch defaults in brackets)

1. Owner notification email address for lead emails. [none → email disabled, DB + WhatsApp only]
2. ~~Will you pay for the `@pritamtours.in` mailbox after its trial ends on 2027-01-01?~~ Answered 2026-12-02: no. Lead emails use Gmail SMTP (§8.5). Still needed: which Gmail account sends them, and an app password created on it.
3. Service area and the pickup-city list (unlocks `pickupCity`, `areaServed` and route pages). [free-text pickup only]
4. Confirm the 17 destinations and their descriptions. Approved long copy unlocks the destination pages. [cards shown with neutral copy; no pages]
5. Package list (id, name, optional summary and duration, no prices). [section hidden]
6. Logo and photos with usage permission; an OG image. [SVG placeholders]
7. Privacy text, retention period, and the consent-checkbox decision. [draft text, 365 days, notice only]
8. Keep the optional vehicle-preference field? [yes, default "Suggest a vehicle for me"]
9. Address, hours and Google Business Profile (most local "cab" searches come through GBP). [not shown]
10. ~~Where `pritamtours.in` is registered and where its DNS is managed.~~ Answered 2026-12-02: both at Hostinger; the domain expires 2027-12-01 (renewal is the owner's to arrange).
11. Which services do you actually offer beyond one-way / round trip / sightseeing: outstation, airport transfer, local hourly rental, corporate? [only the 3 confirmed trip types]
12. Are any of these true and safe to publish: 24/7 availability, verified drivers, clean or AC vehicles, a typical reply time? Each one you confirm becomes a trust-strip item or an FAQ answer. [none shown; the "How soon will you reply?" FAQ stays hidden]
13. Luggage capacity per vehicle category, if you want it shown. [not shown]
14. Google Business Profile URL, a Maps directions link, social accounts and a public email address. [GBP block, social icons and email hidden]
15. Pickup cities and popular routes, with approximate distances and drive times you're comfortable publishing (or a source to cite). This unlocks route chips and route pages (D12). [none built]
16. Approve the `/privacy/` and `/terms/` text (D14) and each FAQ answer (D7). [Privacy and Terms ship as drafts on staging and **must be approved before the Phase 6 production gate**; FAQ items render only once each is approved]

---

## 17. Later upgrades (design for them now, don't build them)

- **WhatsApp Cloud API:** implement `LeadNotifier` with a `CloudApiNotifier` (needs Meta Business verification, an approved utility template and a sending number). The swap is one class plus config.
- **Marathi/Hindi:** the fonts already cover Devanagari. Keep all copy in `src/data/` so i18n becomes routing plus a strings file.
- **Bigger plan or VPS:** the same static front end. The endpoint can move to Spring Boot behind the same `/api/enquiry` contract (the JSON schema is in `docs/`).

## 18. Definition of done

All gates are green with evidence. `docs/` is complete: ENVIRONMENT, DECISIONS, STATE (with an UNVERIFIED list), OPEN_QUESTIONS, RUNBOOK (deploy, rollback, cron, rotating secrets, HSTS ramp, adding photos and packages), and OWNER_GUIDE (reading leads in phpMyAdmin, updating status, what the site never promises). Production serves `https://pritamtours.in` with every §1 target measured on the live URL. The owner has confirmed one real enquiry end to end.
