# Open questions (owner inputs)

From master prompt §16 and the teardown §6. Each has a **launch default** in brackets: the build uses the default until the owner answers, and never renders a placeholder as if it were real. When answered, record the answer and date here and the decision in `DECISIONS.md`.

Status key: `open` · `answered` · `n/a`

| # | Question | Launch default | Needed by | Status / answer |
|---|---|---|---|---|
| Q1 | Owner notification email address for lead emails | None → email disabled; DB + WhatsApp only | Phase 3 | open |
| Q2 | Does the purchased plan include a mailbox (`enquiries@pritamtours.in`)? | §8.5 fallback: owner's Gmail SMTP + app password, then PHP `mail()` | Phase 3 | **answered 2026-12-02:** no. The Business Email trial (ends 2027-01-01) won't be paid for → Gmail SMTP with an app password. Still open: which Gmail account sends the lead emails (it's also the From address). |
| Q3 | Service area and pickup-city list | Free-text pickup only; no `pickupCity`, no `areaServed`, no route pages | — | open |
| Q4 | Confirm the 17 destinations and their descriptions; approved long copy (≥ 150 words) unlocks destination pages. Also covers the hero lead and home meta description, which name hill stations, Konkan beaches, temple towns and Goa (P17) | Cards with neutral one-line copy; no pages | Phase 6 copy approval | partly answered 2026-12-05: the visible copy (cards' one-line copy, hero lead, meta description) was approved with Q16 and is live; the long destination copy (≥ 150 words) is still open, so there are no destination pages |
| Q5 | Package list (id, name, optional summary and duration, **no prices**) | Section hidden | — | open |
| Q6 | Logo and photos with usage permission; a 1200×630 OG image (destination photo prompts: [IMAGE_PROMPTS.md](IMAGE_PROMPTS.md)) | SVG placeholder logo/favicon and SVG/CSS art; no `og:image` | — | partly answered 2026-12-26: all 17 destination photos supplied, usage permission confirmed by Shailu; the logo and the OG image are still open |
| Q7 | Privacy text, retention period, and the DPDP Act 2023 consent-checkbox decision | Draft text, 365 days, notice by the submit button (no checkbox) | Phase 6 gate | partly answered 2026-12-05: the privacy text was approved with Q16 and is live, with the defaults it states (365 days, notice by the submit button, no checkbox); a separate DPDP consent-checkbox decision hasn't been asked for |
| Q8 | Keep the optional vehicle-preference field? | Yes, default "Suggest a vehicle for me" | Phase 2 | open |
| Q9 | Office address, hours and Google Business Profile | Not shown | — | partly answered 2026-12-26: the address is given and shown (P26); hours and the profile are open |
| Q10 | Where `pritamtours.in` is registered and where its DNS is managed | Phase 0 finds out (ENVIRONMENT E34) | Phase 0 | **answered 2026-12-02:** registered at Hostinger (expires 2027-12-01), DNS on Hostinger nameservers |
| Q11 | Services offered beyond one-way / round trip / sightseeing: outstation, airport transfer, local hourly rental, corporate? | Only the 3 confirmed trip types | — | open |
| Q12 | Which are true and safe to publish: 24/7 availability, verified drivers, clean or AC vehicles, a typical reply time? | None shown; "How soon will you reply?" FAQ hidden | — | open |
| Q13 | Luggage capacity per vehicle category (only if it should be shown) | Not shown | — | open |
| Q14 | GBP URL, Maps directions link, social accounts, public email address | GBP block, social icons and email hidden | — | open |
| Q15 | Pickup cities and popular routes, with approximate distances/drive times to publish (or a source to cite) — unlocks D12 | No route chips, no route pages | — | open |
| Q16 | Approve `/privacy/`, `/terms/` (D14) and each FAQ answer (D7) | Privacy and Terms ship as drafts on staging; FAQ items render only once approved | **Phase 6 gate** | answered for Privacy, Terms and the page copy: approved by the owner on 2026-12-05 ("Done") and live. FAQ answers were never shown (none approved), so the FAQ section stays hidden until each answer is approved |
| Q17 | Cloudflare account for Turnstile (widget hostnames: `pritamtours.in`, `staging.pritamtours.in`) | Dummy test keys in dev/CI | Phase 5 | answered 2026-12-05: `pritamtours.in` was added to the staging widget, so both builds use the same site key; production's secret passes Cloudflare (config check `cf=secret_ok`) |
| Q18 | Who approves production deploys (GitHub Environment `production` required reviewer)? | Shailu | Phase 5 | open: the owner created the `production` environment on 2026-12-04 with **no** required reviewer and no branch policy, so a dispatch deploys straight away. Add Shailu as reviewer if a click per production deploy is wanted |
| Q19 | Who does the real-device checks (Android Chrome, iPhone Safari, Instagram/Facebook/Gmail in-app browsers) and the owner's real test enquiry? | Shailu + owner | Phase 5–6 | open |
| Q20 | Usage permission for the vehicle pictures on the vehicle cards and the hero road (P25), or pictures of the owner's own vehicles | Drawn vehicles | Before the pictures are pushed | **answered 2026-12-26:** Shailu confirmed they may be used. All five cards and the hero car use pictures; the first 12 and 17-seater ones carried another company's watermark and were replaced the same day |
| Q21 | A photo of the owner for the hero (P25), and the OK to show it on the site (the repository is public too) | `TODO(owner): photo`: the frame doesn't render without `src/assets/owner.*` | — | open for the photo. **Name answered 2026-12-26:** Shailu gave Pritam Nikam, owner, to be shown on the page (P29) |
| Q22 | Is `+91 7083184709` the business WhatsApp that should receive the form's messages, now that calls go to `+91 9022009191` (P26)? | Yes: WhatsApp links are unchanged | Before the next production deploy | **answered 2026-12-26:** yes; `9022009191` is a personal number, fine to publish |

Teardown §6 Q6 ("Do you want a Terms page?") is settled by master prompt v1.1 (D14): `/terms/` ships as a draft and needs approval under Q16.
