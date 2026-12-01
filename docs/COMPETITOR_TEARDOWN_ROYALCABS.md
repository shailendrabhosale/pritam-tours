# Competitor teardown: royalcabs.co.in → Pritam Tours (pritamtours.in) feature map

Captured 2026-12-01 (IST) by rendering the live site in a real browser and reading its DOM and its theme JS (`hirecab-modern.js` v4.1.0). Pages covered: `/`, `/contact/`, `/outstation-rate/`, `/tour_package/shirdi-darshan/` and `/destination/kolhapur-to-goa-cab/`. `/privacy-policy/`, `/terms-and-conditions/` and `/blog/` all return **HTTP 404**, even though the footer links to them.

Verdict key: **HAVE** = already in MASTER_PROMPT v1 · **ADOPT** = take it as is · **ADAPT** = take the idea, change how it's done · **SKIP** = don't build (it conflicts with confirmed facts, or it hurts performance or UX).

---

## 1. Correction to the brief

Royal Cabs' form does **not** ask for name, passenger count or vehicle. All 6 form instances (3 trip tabs, each placed in the hero and in a popup modal) collect:

| Field (`name`) | Type | Required | Notes |
|---|---|---|---|
| `website` | text | — | Honeypot |
| `pickup` | text | yes | Free text ("Enter pickup location"), **not a city whitelist** |
| `destination` | text | yes | The Sightseeing tab relabels it "Tour / places to visit" with example places |
| `pickup_date` | date | **no** | `min` = today (device-local date) |
| `return_date` | date | no | Round Trip only. `min` follows pickup; a value earlier than pickup gets clamped |
| `pickup_time` | time | no | One Way and Sightseeing only |
| `customer_phone` | tel | yes | `maxlength=15`. Validation is only "≥ 10 digits after stripping non-digits" |
| hidden | — | — | `action=hirecab_submit_booking`, `trip_type`, `hirecab_nonce` (WordPress nonce) |

Vehicle choice happens only through the fleet and rate-table WhatsApp links. **Our v1 form is already richer** (name, passengers, vehicle preference, packages, notes) and stricter (IST dates, a `^[6-9]\d{9}$` mobile check, server validation).

## 2. Their submit handler: how it actually works

1. `preventDefault`, then run native `checkValidity()` and `reportValidity()`.
2. Build the message as one field per line, in the customer's own voice: a greeting "Hello <Brand>, I want to book a cab." followed by `Trip:`, `Pickup:`, `Drop:`, `Date:`, `Return date:`, `Pickup time:` and `Mobile:`. Then `encodeURIComponent` → `https://wa.me/917796717575?text=…`.
3. **Background email copy:** `navigator.sendBeacon(admin-ajax.php, new FormData(form))` (with a `fetch` keepalive fallback), wrapped in try/catch so it "never blocks" the redirect.
4. **`window.open(waUrl, '_blank')` called synchronously inside the submit handler**, then `opened.opener = null`. If the popup is blocked (`null`), fall back to `location.href = waUrl`.
5. Show "Opening WhatsApp…" plus an **inline "Tap here if it did not open" link** right away. Re-enable the button after 2.5 s. Close the modal if the form sits inside one.

Their architecture is the same one we chose (beacon save + synchronous WhatsApp handoff). The differences: they store nothing durable that the site can see (email only), there is no spam check beyond the honeypot, mobile validation is weak, and the pickup date is optional.

## 3. Feature matrix

| # | Royal Cabs feature | Pritam v1 | Verdict | How it lands in our stack |
|---|---|---|---|---|
| 1 | Trip tabs: Round Trip / One Way / Sightseeing | Same | **HAVE** | — |
| 2 | Sightseeing relabels the destination field with an example placeholder | `placesToVisit` field | **HAVE** | Add an example placeholder that uses our own catalog places |
| 3 | Date `min` = today; return `min` follows pickup and clamps | IST-aware, refreshed on focus/bfcache | **HAVE** (ours is better) | Theirs uses the device date. Ours uses Asia/Kolkata |
| 4 | Honeypot `website` | Same | **HAVE** | Plus Turnstile, a min fill time and a rate limit |
| 5 | Beacon lead copy that never blocks the handoff | keepalive + MySQL + outbox + email | **HAVE** (ours is better) | — |
| 6 | **Synchronous `window.open(_blank)` with a `location.href` fallback** | `location.href` only; v1 says "never `window.open`" | **ADAPT** | §5 D1. It keeps our tab alive on desktop, so the save acknowledgement and the "didn't open?" panel survive |
| 7 | **"Tap here if it did not open" shown immediately** | Fallback panel after 1.5 s or on bfcache | **ADOPT** | §5 D2 |
| 8 | **Compact, customer-voice message** (one field per line, no blank lines) | System-style header + blank line between fields | **ADOPT** | §5 D3. Shorter to read, and the URL is about 25% shorter |
| 9 | Placement-tagged WhatsApp links ("Trip: Header quick enquiry", "Service: …") | Plain generic link | **ADOPT** | §5 D4. The owner can see which button produced each chat |
| 10 | Popup modal on a 12 s timer, once per session (`sessionStorage`) | None | **SKIP** | It interrupts the user and risks Google's intrusive-interstitial demotion on mobile. Keep CTAs that scroll to the form and focus it |
| 11 | Booking modal reachable from any `[data-open-booking]` CTA | CTAs scroll to the in-page form | **SKIP** | One form, one place. No duplicate form instances to keep in sync (they run 6) |
| 12 | **Form above the H1 on mobile** (form starts 272 px from the top, H1 at 1,462 px at 375 px wide) | Form directly after the hero | **ADAPT** | §5 D8. Compact the hero below 640 px so the first form field fits in the first viewport |
| 13 | Service cards (One-Way, Round Trip, Outstation, Local Sightseeing, Corporate), each with a WhatsApp "Book now" | 3 service cards that preselect the form tab | **HAVE** (scope differs) | Outstation, Corporate and Airport services are **not confirmed**. Ask the owner (§6) |
| 14 | Fleet cards naming models (Ertiga, Innova Crysta, Dzire, Tempo Traveller) with seats, luggage, "Fare on request", Call + WhatsApp | Category copy only | **ADAPT** | §5 D5. Use category cards (5-seater, 7-seater, 12/17 TT, bus up to 50) whose CTA preselects the vehicle in the form. **No models and no luggage figures** until the owner confirms them |
| 15 | Tour package grid + detail pages | Tap-to-add packages (empty list) | **HAVE** / **ADAPT** | §5 D6. A package CTA preselects it. Their detail pages have no itinerary and reuse the site-wide rate table (thin content), so skip ours until the owner writes real itineraries |
| 16 | Gallery: 3 MP4s (`preload="none"`) | — | **SKIP** (later) | No owner media. When it exists: `preload="none"`, a poster image, muted, no autoplay |
| 17 | 28 route landing pages (`/destination/<a>-to-<b>-cab/`) + state-wise accordion directory in the footer | Gated pages (built only with owner-approved copy) | **ADAPT** | §5 D12. A route template that holds verifiable route facts and FAQs **without fares**. Unlocked only after the owner confirms pickup cities |
| 18 | Outstation rate table: 19 routes × 5 cars, search, sort, car filter; each fare cell opens WhatsApp with route + car + fare | No fares (owner decision) | **SKIP** (fares) / **ADAPT** | §5 D12. A "popular routes" quick pick with no prices that fills pickup and drop in the form |
| 19 | Trust bar / "Why choose us": verified drivers, clean vehicles, transparent pricing, on-time pickup, 24/7 | — | **ADAPT** | §5 D10. Only statements we can stand behind. Every claim above is unconfirmed for Pritam |
| 20 | About block with a "24/7" stat | — | **SKIP** until confirmed | Hours and availability are not confirmed |
| 21 | 3-step "How booking works" | "How it works" | **HAVE** | Our wording stays enquiry → quote, never "confirm your fare" |
| 22 | Testimonials (3, anonymous attribution) | — | **SKIP** | Never fabricate. Only real reviews published with the customer's consent |
| 23 | Google reviews block (4.9 ★, 367 reviews) + "View profile" + "Get directions" | — | **ADAPT** | §5 D11. Link to the owner's Google Business Profile once it exists. Don't hardcode a rating: it goes stale and becomes an unverifiable claim |
| 24 | FAQ accordion (20 questions) + "Ask on WhatsApp" | — | **ADOPT** | §5 D7. 6–8 owner-approved answers using `<details>/<summary>` (zero JS) |
| 25 | Blog / travel guides (3 posts; `/blog/` is 404; a title typo) | — | **SKIP** (launch) | A later content plan, if someone will maintain it |
| 26 | Closing CTA band (Book / Quick quote) | Contact band | **HAVE** | — |
| 27 | Top utility bar: phone, email, GBP link, availability line | Header call + WhatsApp | **ADAPT** | Phone + WhatsApp. Email and GBP only if the owner provides them. **No availability line** until hours are confirmed |
| 28 | Header Call / WhatsApp / Book buttons; hamburger + mega menu plugin | Header + menu | **HAVE** | No mega menu: 4 anchors don't need one |
| 29 | Floating back-to-top button | — | **SKIP** | The sticky action bar covers navigation. One fewer fixed element over the content |
| 30 | Sticky mobile bar: Call · Book Cab · WhatsApp | Call · WhatsApp | **ADOPT** | §5 D9. Add the middle "Get quote" button (scrolls to the form and focuses it) |
| 31 | Footer: services, quick links, route directory, social links, legal links, developer credit | Footer with disclaimer + privacy | **ADAPT** | Social links only if the owner has accounts. Legal links **must resolve** (theirs 404): §5 D15 |
| 32 | JSON-LD (Yoast-style): WebPage, WebSite + SearchAction, Organization, BreadcrumbList. No LocalBusiness | `TravelAgency` | **HAVE** (ours is better) | SearchAction is pointless without site search; skip it |
| 33 | Title and meta with price claims ("₹8 per KM", "lowest price") | No fares | **SKIP** | Conflicts with the confirmed no-fares policy |
| 34 | OG image 637×200 (logo crop) | 1200×630 once approved | **HAVE** (ours is better) | — |
| 35 | GSAP taxi that drives across a scene; Three.js WebGL hero (≥ 640 px) and booking-card background (≥ 480 px); reduced-motion respected | CSS/SVG route + vehicle animation | **ADAPT** | Same delight at about 0 KB of JS: CSS transforms on inline SVG. **No GSAP or Three.js** |
| 36 | `min` on date inputs + a jQuery UI datepicker stylesheet | Native date input | **HAVE** | No jQuery |

## 4. Performance and quality: where we win

These come from one unthrottled desktop load in the built-in browser. It is a snapshot, not a Lighthouse run.

| Measure | Royal Cabs | Pritam v1 budget |
|---|---|---|
| Transferred (home page) | **≈ 524 KB, 38 requests** | well under 150 KB |
| Scripts | **18 files, ≈ 271 KB** (jQuery + migrate, Bootstrap 3, jQuery UI, CF7, mega menu, GSAP + ScrollTrigger, Three.js r160, theme JS) | ≤ 12 KB own JS + lazy Turnstile |
| Stylesheets | 12 (Bootstrap 3, Font Awesome 4.7, dashicons, jQuery UI, …) | 1 Tailwind file, ≤ 25 KB gzip |
| DOM nodes | 2,647 | aim for < 1,000 |
| LCP element | H1 at ≈ 1.47 s (fast network) | < 2.0 s on mobile 4G (Lighthouse) |

Weaknesses to avoid (and to put in our tests):
- **Privacy, Terms and Blog links all 404**, on a site that collects phone numbers. That's a trust and compliance gap.
- A WordPress nonce in markup that may be cached: once the nonce expires, a cached page fails the email copy without anyone noticing.
- The phone check accepts any value with ≥ 10 digits (11-digit junk and landlines included). The pickup date is optional.
- Data drift: Kolhapur–Goa appears as 217 km in one table and 210 km in another; "Both ways" labels sit on one-way fares; the Tempo Traveller is listed with 18 seats in one place and "17 + driver" in another; a package page uses another city's hero image as its OG image; a post title has a typo; alt text doesn't match the images. **This is the lesson behind our single-source `catalog.json`.**

## 5. Delta to MASTER_PROMPT v1 (apply as an edit)

- **D1 · Handoff (replaces "Never `window.open()`").** In the submit handler, **synchronously** (no `await` or timer beforehand): `const w = window.open(waUrl, '_blank'); if (w) { try { w.opener = null } catch {} } else { location.href = waUrl; }`. Do **not** pass `'noopener'` in the features string, because then `window.open` always returns `null` and a blocked popup can't be detected. The rule becomes: *never call `window.open` after an `await`, a timer or a promise callback.* Playwright must cover both the popup path and the blocked → `location.href` path. Test real iOS Safari and Android Chrome plus the Instagram/Facebook in-app browsers (UNVERIFIED until run).
- **D2 · Immediate fallback.** As soon as the user submits, show the status text "Opening WhatsApp…", a **"Tap here if WhatsApp didn't open"** `<a href=waUrl target=_blank rel=noopener>`, tap-to-call and the Ref. Re-enable the button after 2.5 s (with a fresh `clientUuid`).
- **D3 · Compact customer-voice message** (replaces the §7.3 layout):
  ```
  Hello Pritam Tours and Travels, I'd like a quote for this trip.
  Ref: PT-1A2B3C4D
  Trip: Round Trip
  Name: <name>
  Mobile: <10 digits>
  Pickup: <text>
  Drop: <destination>            ← or "Places: …" for sightseeing
  Date: 05 Dec 2026, 7:30 AM
  Return: 07 Dec 2026            ← round trip only
  Passengers: 4
  Vehicle: 7-seater car/SUV      ← only if not "suggest"
  Packages: <names>              ← only if any
  Notes: <notes>                 ← only if non-empty
  ```
  Use "quote", never "book" or "confirm". Update the golden fixtures and the URL-length tests.
- **D4 · Placement-tagged direct links.** Every non-form WhatsApp link carries a short prefill, `Hello Pritam Tours and Travels, I'd like a trip quote. (via website · <placement>)`, where placement ∈ `header` · `hero` · `vehicle-<id>` · `package-<id>` · `faq` · `footer` · `mobile-bar`. Form submissions store `cta` (the last CTA clicked before the form, from that whitelist) in the `enquiries` table (new `VARCHAR(32) NULL` column, migration `002`).
- **D5 · Vehicle category cards.** Five cards from `catalog.vehicles` (seats + approved category label, "Quote on request"). The CTA "Enquire for this vehicle" preselects `vehicle`, scrolls to the form and focuses Name. A secondary CTA is a placement-tagged WhatsApp link. No models, luggage, AC or amenity claims.
- **D6 · Package CTA.** Each package card (while the list is non-empty) has "Add to my enquiry", which ticks that package in the form and scrolls to it.
- **D7 · FAQ section.** `<details name="faq">` items (the exclusive accordion where supported, independent elsewhere), 6–8 questions answerable from confirmed facts only: Is this a booking? · How do I get a fare? · Which vehicle sizes can I ask for? · Can I plan sightseeing with several stops? · How soon will you reply? (**owner answer required**) · How do I change or cancel an enquiry? · Do you store my details? (link to /privacy/). Put an "Ask on WhatsApp" placement link at the end. Add FAQPage JSON-LD only if the owner wants it: Google no longer shows FAQ rich results for most sites, so it's optional.
- **D8 · Mobile form-first.** Below 640 px the hero is compacted (H1 + one line + no art band), so the trip tabs and the first field sit within the first 812 px viewport. Playwright asserts this at 375×812.
- **D9 · Sticky mobile bar = 3 actions:** Call · **Get quote** (scrolls to the form and focuses the first empty field) · WhatsApp (placement `mobile-bar`). It hides while the form is in view.
- **D10 · Trust strip with verifiable claims only.** Default items: "Personal quote on WhatsApp" · "Vehicles from 5 to 50 seats" · "One-way, round trip & sightseeing". Placeholder slots for owner-confirmed claims ("24/7", "verified drivers", "clean vehicles"), not rendered until confirmed.
- **D11 · Google Business Profile block.** Rendered only when `catalog.business.gbpUrl` is set: "See us on Google" + "Get directions". No hardcoded rating or review count.
- **D12 · Routes without fares (unlocked by the owner's pickup-city list).** (a) A "Popular routes" chip list where tapping fills Pickup + Drop. (b) A route page template `/routes/<from>-to-<to>/`: H1 "<From> to <To> cab enquiry", route facts (approximate distance and drive time **from the owner or a cited source**, stored in the catalog), vehicle category cards, 4–6 route FAQs, 4 related-route links, the form prefilled with the route, ≥ 300 words unique to that route. No fare tables and no "starting ₹/km". Built only for routes with `page: true`.
- **D13 · Explicit non-goals added:** timed or exit-intent popups, duplicated form instances, GSAP/Three.js/jQuery/Bootstrap, hardcoded ratings, fare tables, mega menu, back-to-top button.
- **D14 · `/terms/` page.** Short and owner-approved: the site takes enquiries only, a quote is not a booking, details are confirmed directly with the owner. Linked from the footer.
- **D15 · Link integrity gate.** `check-dist.mjs` crawls every internal `href` in `dist/` and fails on any target missing from the build. `smoke.sh` also checks the footer's legal links for HTTP 200 on staging and prod.

## 6. New owner questions raised by this teardown

1. Which services do you actually offer beyond one-way / round trip / sightseeing: outstation, airport transfer, local hourly rental, corporate?
2. Is any of these true and safe to publish: 24/7 availability, verified drivers, AC vehicles, a typical reply time?
3. Luggage capacity per vehicle category (only if you want it shown)?
4. Google Business Profile URL, social accounts and a public email address?
5. Pickup cities and popular routes, with approximate distances you're comfortable publishing (unlocks D12)?
6. Do you want a Terms page in addition to Privacy (D14)?
