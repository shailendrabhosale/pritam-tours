# Pritam Tours and Travels — pritamtours.in

Static Astro 7 (DECISIONS P11) + Tailwind v4 site, one vanilla-TS enquiry island, one PHP endpoint + MySQL lead log, on Hostinger **Single** (no SSH, no Node on the server; everything builds in CI and only `dist/` is uploaded).

The spec lives in `docs/`. This file only points to it — don't copy spec text here (keep this file ≤ 60 lines).

## Read first
- Spec (v1.1): [docs/MASTER_PROMPT_ASTRO_LAUNCH.md](docs/MASTER_PROMPT_ASTRO_LAUNCH.md) — §0 rules · §2 facts · §15 phases and gates · §16 owner inputs
- Why some features exist: [docs/COMPETITOR_TEARDOWN_ROYALCABS.md](docs/COMPETITOR_TEARDOWN_ROYALCABS.md) — features only; never copy its text, images, claims, prices or routes
- [docs/STATE.md](docs/STATE.md) — current phase, evidence, UNVERIFIED list, suggested model/effort per phase
- [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md) — observed hosting facts
- [docs/DECISIONS.md](docs/DECISIONS.md) — architecture and project decisions
- [docs/OPEN_QUESTIONS.md](docs/OPEN_QUESTIONS.md) — owner inputs and their launch defaults

## Hard rules (master prompt §0)
1. Post a plan at the start of each phase (files, decisions, risks, tests); stop at the gate for review.
2. Facts come only from §2. A missing fact goes to OPEN_QUESTIONS.md with a `TODO(owner): …` placeholder that never renders as real. No fares, ratings, reviews, hours, address, service area, vehicle models or unconfirmed claims.
3. Evidence or it didn't happen: anything not run is `UNVERIFIED` in STATE.md.
4. Never send WhatsApp messages; tests route `https://wa.me/**` to a stub. Never submit a valid enquiry to production.
5. No secrets or real personal data in code, tests, fixtures, logs, docs, commits or CI output. Secrets live outside the web root (`pt-private/config.php`; locally `.local/config.php` via `PT_CONFIG`).
6. Dependencies only from §5; any addition needs a reason in DECISIONS.md.
7. Commit only when asked; Conventional Commits.
8. Before each gate, run a fresh-context review (subagent) against that phase's acceptance criteria.
9. Before each phase, suggest the model and effort to use (table in STATE.md).

## Local environment
Native Windows, not WSL (DECISIONS P1). LF line endings are enforced by `.gitattributes`. Node 24 (`.nvmrc`) lives in `C:\Program Files\nodejs`; add it to PATH in a fresh shell.

- `npm run dev` — Astro dev server (`predev` syncs the catalog copy for PHP)
- `npm run build` — sync catalog → `astro build` → `scripts/check-dist.mjs` (the build gate)
- `npm run build:fixture` — same against `tests/fixtures/catalog.fixture.json` → `dist-fixture/` (tests only, P14)
- `npm test` (Vitest) · `npm run check` (astro check)
- `npm run test:e2e` — Playwright on both builds; run both builds first. WhatsApp is always stubbed.
- `npm run lhci` — Lighthouse CI on `astro preview`; set `CHROME_PATH` to a Chrome/Chromium binary
- Content and owner slots live in `src/data/catalog.json`; never render an unconfirmed slot.
