#!/usr/bin/env bash
# Non-mutating smoke test for staging and production (master prompt §13). It never sends a valid enquiry:
# the only POSTs are a bad Origin, an oversized body and a honeypot payload, none of which is stored.
#   scripts/smoke.sh https://staging.pritamtours.in      (SMOKE_AUTH=user:pass for staging basic auth)
#   scripts/smoke.sh https://pritamtours.in
set -uo pipefail

BASE="${1:?usage: smoke.sh <base-url>}"
BASE="${BASE%/}"
ORIGIN="$(printf '%s' "$BASE" | sed -E 's#^(https?://[^/]+).*#\1#')"
AUTH=()
[ -n "${SMOKE_AUTH:-}" ] && AUTH=(-u "$SMOKE_AUTH")
STAGING=0
case "$ORIGIN" in *://staging.*) STAGING=1 ;; esac

fails=0
ok() { printf '  ok    %s\n' "$1"; }
bad() { printf '  FAIL  %s\n' "$1"; fails=$((fails + 1)); }
code() { curl -s -o /dev/null -w '%{http_code}' "${AUTH[@]}" --max-time 20 "$@"; }
expect() { # expect <label> <allowed codes, space-separated> <curl args...>
  local label="$1" want="$2"; shift 2
  local got; got="$(code "$@")"
  case " $want " in *" $got "*) ok "$label → $got" ;; *) bad "$label → $got (want $want)" ;; esac
}

echo "smoke: $BASE"

# 1. Pages and every internal link on the home page (D15: one level from /, same origin only).
for p in / /privacy/ /terms/ /sitemap-index.xml /robots.txt; do expect "GET $p" 200 "$BASE$p"; done
home="$(curl -s "${AUTH[@]}" --max-time 20 "$BASE/")"
links="$(printf '%s' "$home" | grep -oE 'href="[^"]*"' | sed -E 's/^href="|"$//g' \
  | sed -E "s#^$ORIGIN##" | grep -E '^/' | grep -vE '^//' | sed -E 's/#.*$//' | grep -v '^$' | sort -u)"
[ -n "$links" ] || bad "no internal links found on /"
for l in $links; do expect "link $l" 200 "$BASE$l"; done

# 2. 404 page.
missing="$(curl -s "${AUTH[@]}" --max-time 20 -w '\n%{http_code}' "$BASE/pt-smoke-missing-page/")"
[ "${missing##*$'\n'}" = 404 ] && printf '%s' "$missing" | grep -q 'Page not found' && ok "404 page" || bad "404 page (status or body)"

# 3. Security headers on HTML (§10).
headers="$(curl -sI "${AUTH[@]}" --max-time 20 "$BASE/" | tr -d '\r')"
for h in 'cross-origin-opener-policy: same-origin-allow-popups' 'x-content-type-options: nosniff' \
  'referrer-policy: strict-origin-when-cross-origin' 'permissions-policy: camera=()' \
  "content-security-policy: frame-ancestors 'none'" 'x-frame-options: deny' 'strict-transport-security: max-age=' \
  'cache-control: no-cache'; do
  printf '%s' "$headers" | grep -qiF "$h" && ok "header $h" || bad "header missing: $h"
done
printf '%s' "$headers" | grep -qi '^x-powered-by:' && bad "x-powered-by present" || ok "no x-powered-by"
if [ "$STAGING" = 1 ]; then
  printf '%s' "$headers" | grep -qi '^x-robots-tag:.*noindex' && ok "staging x-robots-tag noindex" || bad "staging lacks x-robots-tag noindex"
  curl -s "${AUTH[@]}" --max-time 20 "$BASE/robots.txt" | grep -q '^Disallow: /$' && ok "staging robots Disallow: /" || bad "staging robots.txt allows crawling"
  # Basic auth itself: every other request here sends credentials, so check that pages and the API refuse none.
  for p in / /api/health.php; do
    got="$(curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$BASE$p")"
    [ "$got" = 401 ] && ok "no auth $p → 401" || bad "no auth $p → $got (want 401)"
  done
else
  # Production must stay indexable: nothing from staging may leak into it.
  printf '%s' "$headers" | grep -qi '^x-robots-tag:' && bad "production sends x-robots-tag" || ok "no x-robots-tag"
  # No grep -q on $home: it exits at the first match, and under pipefail printf's SIGPIPE flips the result.
  printf '%s' "$home" | grep -iE '<meta[^>]*name="robots"[^>]*noindex' >/dev/null && bad "production / has a noindex meta" || ok "no noindex meta on /"
  curl -s --max-time 20 "$BASE/robots.txt" | grep -q '^Disallow: /$' && bad "production robots.txt disallows crawling" || ok "robots allows crawling"
  printf '%s' "$home" | grep -F "<link rel=\"canonical\" href=\"$ORIGIN/\">" >/dev/null && ok "canonical $ORIGIN/" || bad "canonical on / isn't $ORIGIN/"
fi

# 4. Hashed assets are cached for a year.
asset="$(printf '%s' "$home" | grep -oE '/_astro/[^"]+\.(css|js)' | head -1)"
if [ -n "$asset" ]; then
  curl -sI "${AUTH[@]}" --max-time 20 "$BASE$asset" | tr -d '\r' | grep -qiF 'max-age=31536000, immutable' \
    && ok "immutable $asset" || bad "$asset lacks immutable caching"
else
  bad "no /_astro/ asset found on /"
fi

# 4b. Compression (RUNBOOK §6): HTML, CSS and JS come back br or gzip.
css="$(printf '%s' "$home" | grep -oE '/_astro/[^"]+\.css' | head -1)"
js="$(printf '%s' "$home" | grep -oE '/_astro/[^"]+\.js' | head -1)"
for p in / "$css" "$js"; do
  [ -n "$p" ] || { bad "no CSS or JS asset found on / for the compression check"; continue; }
  enc="$(curl -s -o /dev/null -D - "${AUTH[@]}" --max-time 20 -H 'Accept-Encoding: br, gzip' "$BASE$p" \
    | tr -d '\r' | grep -i '^content-encoding:' | head -1 | cut -d' ' -f2)"
  case "$enc" in br|gzip) ok "compressed $p ($enc)" ;; *) bad "$p not compressed (content-encoding: ${enc:-none})" ;; esac
done

# 4c. www → apex keeps path and query (RUNBOOK §6; production only, staging has no www).
if [ "$STAGING" = 0 ]; then
  WWW="${ORIGIN/:\/\//://www.}"
  got="$(curl -s -o /dev/null -w '%{http_code} %{redirect_url}' --max-time 20 "$WWW/pt-smoke/?a=1")"
  [ "$got" = "301 $ORIGIN/pt-smoke/?a=1" ] && ok "www → apex 301" || bad "www → apex: $got (want 301 $ORIGIN/pt-smoke/?a=1)"
fi

# 5. API surface. Library files and dotfiles are never served.
expect "GET /api/_lib/bootstrap.php" "403 404" "$BASE/api/_lib/bootstrap.php"
expect "GET /api/_lib/catalog.json" "403 404" "$BASE/api/_lib/catalog.json"
expect "GET /api/.htaccess" "403 404" "$BASE/api/.htaccess"
expect "GET /.htaccess" "403 404" "$BASE/.htaccess"
expect "GET /api/_lib/config-path.txt" "403 404" "$BASE/api/_lib/config-path.txt"
expect "GET /api/_lib/cron/config-check.php" "403 404" "$BASE/api/_lib/cron/config-check.php"
expect "GET /public_html/.htpasswd (staging, E36)" "403 404" "$BASE/public_html/.htpasswd"
expect "GET /api/enquiry.php" 405 "$BASE/api/enquiry.php"
expect "health" 200 "$BASE/api/health.php"
# The 403 must be PHP's own JSON, not a CDN or WAF page (Open risk 2).
bo="$(curl -s "${AUTH[@]}" --max-time 20 -w '\n%{http_code}' -X POST -H 'Origin: https://smoke.invalid' \
  -H 'Content-Type: application/json' --data '{}' "$BASE/api/enquiry.php")"
[ "${bo##*$'\n'}" = 403 ] && printf '%s' "$bo" | grep -qF '"origin":"forbidden"' \
  && ok "bad Origin → 403 JSON" || bad "bad Origin → ${bo##*$'\n'} (want 403 with errors.origin)"
head -c 20480 /dev/zero | tr '\0' x > "${TMPDIR:-/tmp}/pt-smoke-20k"
expect "20 KB body" 413 -X POST -H "Origin: $ORIGIN" -H 'Content-Type: application/json' \
  --data-binary "@${TMPDIR:-/tmp}/pt-smoke-20k" "$BASE/api/enquiry.php"
rm -f "${TMPDIR:-/tmp}/pt-smoke-20k"
expect "honeypot" 204 -X POST -H "Origin: $ORIGIN" -H 'Content-Type: application/json' \
  --data '{"website":"smoke","fillMs":9000}' "$BASE/api/enquiry.php"

if [ "$fails" -gt 0 ]; then echo "smoke: $fails failure(s)"; exit 1; fi
echo "smoke: OK"
