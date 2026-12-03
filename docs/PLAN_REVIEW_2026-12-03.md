# Plan review: flaws found by 2026-12-03 (staging bring-up)

Scope: the plan and the work so far, judged from this session's evidence (git history, STATE.md, the code, the live staging behaviour). It lists what is wrong or risky, why, and the cheapest fix. Nothing here changes code. Facts that were not observed are marked **(unverified)**. No secrets appear in this file.

Revised the same day after a fresh-context check of these claims against the code: added hypotheses 1 and 6, the F6 spec reference (§9.3), the placeholder and test-site-key gaps in F2, and better fields for the F3 config check.

## 1. Current blocker (unresolved)

Staging cannot accept an enquiry. Every real submit is rejected by our Turnstile check.

| Observation | Source |
|---|---|
| `POST /api/enquiry.php` → `403 {"ok":false,"errors":{"turnstile":"failed"}}`, `server: hcdn` | Owner's DevTools, 2026-12-03 |
| `api.log`: `turnstile_failed`, `code: rejected:cf:invalid-input-secret` at 11:18:10Z and again 13:28:50Z (after the owner edited `config.php`) | Owner's log paste |
| `health.php` → 200 | Owner's browser. The config loads and passes the prod guard |
| Site key in the deployed HTML is the real widget key | Hostinger file API, earlier this session |
| The owner says the secret is 35 characters and that the value "resets" to Cloudflare's always-pass test secret (`1x…AA`) | Owner's message. The length doesn't tell real from test: the test secret and real `0x…` secrets are both 35 characters |

What the evidence says: Cloudflare is receiving a string it does not recognise as a secret key, from a non-empty `turnstile.secret`. I believe the test secret would produce a `host:` reason instead (it passes `success` and fails on hostname `example.com`), so the file on the host probably holds something else than what the owner sees **(unverified)**. RUNBOOK §5 states the `example.com` behaviour as observed, but it was written in c41c3fd, before c0731f5 logged reasons, so it comes from Cloudflare's docs, not our log.

Hypotheses, most likely first:
1. The template placeholder is still in `turnstile.secret`. `config.example.php:14` ships `'secret' => 'TURNSTILE_SECRET'`. It is non-empty, so it passes the prod guard (`health.php` 200), and Cloudflare answers `invalid-input-secret`. It fits every observation if the owner's edit landed in another file, another key or a duplicate.
2. A second `'secret'` key later in the array overrides the edited one (PHP uses the last duplicate).
3. The hPanel editor saved a stale buffer or edited another file (the same editor served a stale `api.log` today).
4. The dashboard value copied is not the secret of the widget whose site key is deployed (widget created in testing mode, rotated, or two widgets).
5. Stray character (space, newline, smart quote) around the value.
6. A stale OPcache copy. `Config::load` reads the file with `require`, and OPcache is installed (E24 lists it for the CLI; the web SAPI is likely the same). An edit then takes effect only after `opcache.revalidate_freq`, or never if timestamp checks are off **(unverified, least likely)**. The cron check (F3) reads the file fresh from the CLI, so a good CLI result while the website still fails points here.

Fastest discriminator (no secret leaves the owner's PC): call Cloudflare's siteverify directly with the dashboard secret and a junk response. `invalid-input-response` means the secret is valid and the file is the problem (hypotheses 1, 2, 3, 5 or 6: the F3 config check tells which); `invalid-input-secret` means the dashboard value is wrong (hypothesis 4). Sent to the owner, answer pending.

## 2. Flaws, by severity

### High

**F1. A broken `config.php` fails silently.** `App::config()` catches any `Throwable` from `Config::load` and only calls `error_log` (`public/api/_lib/App.php:14-19`). Hostinger writes no `error_log` beside the endpoint (checked via the file API), so a syntax error or missing key produces a bare 503 and nothing in `api.log`. This cost a full diagnostic round today (the owner's "no change" was first read as a config break). Fix: log `config_error` with the exception class to `<config dir>/logs/api.log`, whitelisted key only (no message text).

**F2. No guard against Cloudflare's published test keys or the template placeholder on the server.** `check-dist` refuses the test *site* key only when `SITE_ENV=production`, and only the one literal `1x00000000000000000000AA` (`scripts/check-dist.mjs:103`); Cloudflare's testing docs list several more (`2x…AB`, `1x…BB`, `2x…BB`, `3x…FF`). `Config::prodProblems` accepts any non-empty `turnstile.secret`, including `1x0…0AA`, `2x0…0AA`, `3x0…0AA` and the template's `TURNSTILE_SECRET`. Neither can verify a real token, and nothing says so. Fix: add a `turnstile_test_secret` problem (pattern `^[123]x0{28,}[A-Za-z]{2}$`) and a `turnstile_placeholder` problem (the template value), covered by `ConfigTest`; each surfaces as a `prod_guard` log line and a 503 instead of a mystery 403. In check-dist, match test site keys by pattern (`^[123]x0{20}[A-Z]{2}$`), not by one literal.

**F3. The agent cannot observe the host, so every check is an owner round-trip.** The Hostinger file API reads the docroot only (it refused `../pt-private-staging`, correctly not bypassed). `api.log` and `config.php` live outside it. Result today: about six owner round-trips on one fault, two of them wasted on a stale editor view and a mis-edited file. The user's top priority is minimal operator work and error tracking. Option already proven in Phase 0 (STATE log, 2026-12-02): a temporary cron job created through the API runs one command and its **last output line** is readable through the API (255-character command cap). A one-line `tail -n 1 …/logs/api.log` or a `cron/config-check.php` that prints only coded results (no values) would let the agent read the log and verify the config with no owner action. Useful fields: whether `turnstile.secret` is present, its prefix class (real `0x`, test `1x`/`2x`/`3x`, or other), whether it is the template placeholder, whether it has whitespace, and how many `'secret'` keys the file has. Length alone says nothing (see section 1). The same check can count the leads in the staging DB, which saves the owner a phpMyAdmin visit. Needs the owner's OK each time (Phase 0 precedent); delete the job after use.

**F4. Shared rate-limit bucket behind the CDN (launch blocker if confirmed, unverified).** If `REMOTE_ADDR` is the CDN's address, every visitor shares one bucket (5 per 10 minutes site-wide). Still open since Phase 3 (E31); no check has been run on staging.

**F5. A CDN-level 403 drops the lead.** Any 403 without `errors.turnstile` in a JSON body is treated as final and removed from the outbox (P18c). `Server: hcdn` returned an HTML 403 on the parked production apex. Still unchecked what the CDN/WAF does to a real POST (Open risk 2). WhatsApp still opens, so the customer is served, but the owner never sees the lead.

### Medium

**F6. Client may submit before it has a token.** `enquiry-form.ts:318` sends `takeToken()`, which returns `''` if the interaction-only widget has not finished. The server then logs `turnstile_failed: missing` (403 with `errors.turnstile`, so the outbox keeps it). The retry happens only when the visitor next loads `/` (`enquiry-form.ts:343-347`), so a fast autofill or a slow challenge means a lead sits in `localStorage` until a later visit and the owner gets nothing now. This is the behaviour the spec prescribes, not a bug: §9.3 (master prompt line 419) says that if the token isn't ready at tap time, skip the wait, send the lead without a token, and let the outbox keep it. `nextToken()` already exists and waits for the callback; using it (with a timeout) in the *send* path would not touch the synchronous `window.open` (D1). But that is a spec change, so it needs the owner's decision and a DECISIONS entry. Trade-off **(unverified)**: the `keepalive` POST leaves at once, while a send that waits may never run if the page unloads (the same-tab `location.href` fallback) or is frozen while WhatsApp is in front. Also every reload of `/` replays the pending lead, which explains extra log lines during tests.

**F7. Observability was added after the failure, not before.** The only external call that can fail for six different reasons logged just `rejected` until commit c0731f5. Three owner tests (08:53, 10:20, 10:30) produced no usable information. Lesson for the plan: every external dependency gets a coded failure reason in its first version.

**F8. Phase gating is out of order.** Phases 2 and 4 are "at gate (awaiting sign-off)" while Phase 3 is signed off and Phase 5 is in progress. Hard rule 1 says stop at the gate; rule 8 requires a fresh-context review before each gate and none exists for Phase 5. The sign-offs depend on device and staging checks that have not been done.

**F9. External prerequisites were found late.** Cloudflare account and Turnstile keys (Q17), Gmail SMTP credentials, basic-auth credentials and the staging config file are all owner-held and were needed only at the first end-to-end test. The always-pass test secret was assumed usable on staging; the verifier's hostname and action checks make that impossible (P4 deferred the question). A dummy-token workflow was then built, run, and deleted (commits 58f0fcc, c41c3fd): two commits and a CI run for nothing. Fix for the plan: a "prerequisites ready" checklist before the first end-to-end phase, with the owner's pasted values checked for shape.

**F10. Email, the owner's primary notification, is unproven and deprioritised.** PHPMailer has only run through `RecordingNotifier`; SMTP from Hostinger (E28), the cron retry and purge jobs on staging are not created. With email deprioritised, the only record of a lead is a DB row readable via phpMyAdmin. Business risk: leads exist and nobody is told. Decide before Phase 6 who reads leads and how.

**F11. Lighthouse can block deploys.** CI runs `npm run lhci` and Deploy runs only after CI succeeds. A shared-runner flake (TBT 841 ms vs budget 200 on one run; a 74 on `/terms/` in an earlier run) failed CI and delayed a staging deploy until a re-run. Consider keeping the perf assertion advisory on `main` (blocking only on a release/dispatch path) or using a median of runs.

**F12. Information in a public repo.** 22 occurrences in 7 files of the hosting username, database names, DB host and FTPS host (no passwords). A stray `public_html/staging/public_html/.htpasswd` is hidden only by the dot-path rule (smoke checks it). Low exploitability, real reconnaissance value; owner to decide on redaction (open choice already in STATE.md).

### Low

**F13. STATE.md has drifted.** The Phase 5 row still says "nothing pushed or deployed"; the UNVERIFIED line "no lftp upload has succeeded, and smoke.sh hasn't run against staging" is stale (first deploy and smoke are green); the handoff section has grown "Update" paragraphs and step 6 now carries two stories. Hard rule 3 depends on this file being trustworthy.

**F14. Env-scope trap.** `TURNSTILE_SITEKEY_STAGING` must be a repo-level variable because the CI job declares no `environment:`; setting it in the environment scope silently builds with an empty key. Documented in STATE only; add a line in RUNBOOK §5 and fail the staging build if the variable is empty (check-dist already refuses the test key in production; do the same for staging).

**F15. Re-run semantics.** Re-running an old Deploy run replays that run's old workflow file; always re-run the newest. Recorded in STATE, not in RUNBOOK.

**F16. Test attempts consume the rate limit.** Rate limiting runs before the Turnstile check, so repeated failing attempts can turn into `429` and hide the real error. Not hit yet; keep tests spaced out (5 per 10 minutes).

## 3. Process mistakes in this session (mine)

These are in the user's own words in memory and CLAUDE.md. Recorded here so the next session does not repeat them.
- Edited five repo files to a host filename, then suggested renaming the host file, then reverted. Cost: one deploy cycle and the owner's patience. Rule: the docs are the spec; fix the cheaper side once. (Memory: `fix-host-side-first`.)
- Asked the owner to read and paste logs repeatedly instead of designing an agent-readable path (F3) at the first opaque failure.
- Gave long multi-option replies where the owner wanted one step. Rule: one recommended action, one question.
- Built and pushed a workflow (dummy-token enquiry) before confirming that Cloudflare's test secret could pass our verifier. A 30-second direct siteverify call would have shown it cannot.

## 4. Recommended order of work

1. Close the blocker (section 1) with the siteverify check. If it says the secret is valid, run the F3 config check (owner's OK) to see which file hypothesis holds, then correct `config.php` once: fix the file, reopen it fresh, confirm with one submit and a log tail.
2. Ship F1 + F2 together (small, covered by PHPUnit): `config_error` log event, the test-secret and placeholder guards, and the check-dist site-key pattern. Needs the owner's push authorisation.
3. Give the agent a read path to the log and config check (F3), with the owner's OK for a temporary cron job. Delete it afterwards.
4. Prove the staging end to end: a `stored` log line, a DB row, `REMOTE_ADDR` value behind the CDN (F4), what the CDN returns to a real POST (F5), then email (F10, owner's call on timing).
5. Put F6 to the owner as a spec change (§9.3), with its trade-off. Change the code only if they agree, with a DECISIONS entry.
6. Clean up STATE.md (F13), add the F14/F15 lines to RUNBOOK, decide F8 sign-offs and F12 redaction with the owner.

Acceptance for "staging works": a fake enquiry on `https://staging.pritamtours.in` returns 201 and logs `stored`; the lead is in the staging DB; `health.php` 200; `smoke.sh` green; STATE.md records each result with its command and output.
