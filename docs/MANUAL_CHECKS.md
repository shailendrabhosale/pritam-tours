# Manual checks (real devices)

What automated tests can't cover: the real WhatsApp app, in-app browsers, phone date pickers, the iPhone home indicator, how motion looks. Run the checks that match a change (table below), or all of them before a launch. Record each run in the log at the end. Spec §13 lists the minimum before launch.

## Rules for every run

- **Where:** staging, https://staging.pritamtours.in (the browser asks for the staging password; never paste it into chat or a doc). After launch, production for the checks staging can't do (an in-app browser stuck on the password prompt), still with fake data and still never sending.
- **Fake data, same every time:** name `Test Device`, a made-up 10-digit mobile starting with 9, pickup location `Test area`. Each send saves a test row on staging; staging email is off.
- **Never tap Send inside WhatsApp.** Read the message, go back.
- **Wait about 10 seconds** between first touching the form and **Send trip enquiry** (the Turnstile check loads in the background; a form filled in under 2.5 s counts as a bot).
- **5 sends per 10 minutes per network.** More still opens WhatsApp, but the server log shows `rate_limited` for the extra ones. That's expected.
- **Write down each `Your ref: PT-…`** and, after the run, the last lines of `pt-private-staging/logs/api.log` (event names, refs and codes only). Each ref should have a `stored` line.

## Checks

| ID | Where | Steps | Expected |
|---|---|---|---|
| M1 | Phone browser | Open the site, sign in | Home page loads |
| M2 | Phone browser | Scroll top to bottom slowly | Hero vehicle moves; sections fade in; frosted-glass panels look blurred, not solid or broken; nothing overlaps or sticks out to the right |
| M3 | Phone browser | Tap each mood chip (Beaches & coast, Hills & ghats, Temples & heritage, Cities & vineyards), then All getaways, then **Surprise me** | Cards filter per chip; All getaways restores them; Surprise me scrolls to one card and highlights it |
| M4 | Phone browser | Scroll past the hero, then to the very bottom, then to the form; tap **Plan trip** | Bar **Call · Plan trip · Chat** appears; on iPhone its buttons sit above the home indicator; the footer isn't hidden behind it; it hides while the form is on screen; Plan trip jumps to the form |
| M5 | Phone browser | Round trips tab: tap Pickup date, Pickup time, Return date | The phone's own pickers open and fill the fields |
| M6 | Phone browser | Fill the form, wait ~10 s, **Send trip enquiry** | The WhatsApp app opens with a message to Pritam Tours listing the trip, date, passengers and `Ref:`; text readable. Go back without sending |
| M7 | Phone browser | Come back from WhatsApp (Android back, or iPhone's **◀ Safari**) | Panel under the form: **Opening WhatsApp…**, **Tap here if WhatsApp didn't open**, **Your ref: PT-…**; the Send button works again within ~3 s |
| M8 | Phone browser | Tap **Tap here if WhatsApp didn't open** | WhatsApp opens again with the same message |
| M9 | Phone browser | Reload, fill the form, leave it 6 minutes, then send | WhatsApp opens as in M6, and the log shows `stored` for that ref (not `turnstile_failed`) |
| M10 | Gmail app | Email yourself the link, open it in the Gmail app, send the form | WhatsApp opens directly, after the page changes, or from **Tap here**. If the password prompt blocks the app, mark it "production" |
| M11 | Facebook app | Post the link with audience **Only me**, open it in the app, send the form | As M10 |
| M12 | Instagram app | DM the link to a second account (or a friend), open it in the app, send the form | As M10 |
| M13 | Desktop Chrome, Edge, Firefox | Open the site, sign in, send the form | A **new tab** opens WhatsApp Web (or WhatsApp's open-the-app page); the original tab keeps **Opening WhatsApp…** and the ref. Close the WhatsApp tab without sending |

Phones: Android Chrome and iPhone Safari each do M1–M9.

## When you change a component, run

| You changed | Run |
|---|---|
| `EnquiryForm.astro`, `src/scripts/enquiry-form.ts`, `src/scripts/outbox.ts`, `src/lib/whatsapp.ts`, `src/lib/wa-message.ts`, `src/lib/enquiry-rules.ts`, `src/lib/dates.ts`, `src/lib/form-config.ts` | M5–M13 |
| `TripTabs.astro` | M5, M6 |
| `MobileActionBar.astro`, `src/scripts/action-bar.ts` | M4 (iPhone and Android) |
| `Hero.astro`, `VehicleArt.astro`, `src/scripts/motion.ts`, `src/scripts/reveal.ts` | M2 |
| `DestinationRibbon.astro`, `DestinationCard.astro`, `src/scripts/discover.ts`, `src/pages/index.astro` (getaways section) | M3 |
| `public/.htaccess` (CSP or other headers), the Turnstile loading code | M6, M9, M13 |
| `public/api/**` (the enquiry endpoint) | M6, M9, and check the log for `stored` |
| Fonts, theme, glass or colour CSS | M2 on iPhone and Android |

## Open issues found by these checks

| ID | Found | Issue | Status |
|---|---|---|---|
| I1 | 2026-12-04, Android | After sending, the ref didn't show below the form. Likely causes: Chrome opened wa.me in a new tab, and coming back from WhatsApp lands on that tab instead of ours; or the popup was blocked, the same-tab fallback navigated away, and the page came back without bfcache. The customer still has the ref: it's the last line of the WhatsApp message. | Open: recheck with M7 and M8, noting which tab you land on |

## Log

| Date | Who | Device · browser | Checks | Result | Refs | Notes |
|---|---|---|---|---|---|---|
| 2026-12-04 | Shailu | PC browser | M13 (one browser) | ok | PT-7ECC8A44 | — |
| 2026-12-04 | Shailu | Android | M6, M7 | M6 ok; M7 ref not shown (I1) | — | — |
| 2026-12-04 | Shailu | — | the rest, quick pass | "everything is okay for now" (not itemised) | — | The itemised run stays pending; owner deferred it to put deployment first |
