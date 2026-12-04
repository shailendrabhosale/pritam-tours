#!/usr/bin/env bash
# FTPS upload of dist/ (master prompt §14), run by deploy.yml with FTP_HOST, FTP_USER, FTP_PASSWORD and
# REMOTE_ROOT from the environment's secrets. Order: hashed assets and PHP first, HTML last, so no page ever
# points at a missing asset. Then stale cleanup: delete remote _astro/ files referenced by neither this
# release nor the previous one (one release of overlap for cached HTML). Nothing outside _astro/ is deleted.
set -euo pipefail
: "${FTP_HOST:?}" "${FTP_USER:?}" "${FTP_PASSWORD:?}" "${REMOTE_ROOT:?}"
DIST="${DIST:-dist}"
MANIFEST=.pt-assets # in the web root; dotfiles are never served (public/.htaccess)
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

lf() { # lf <commands>: one lftp session; the password goes through the environment, never argv
  LFTP_PASSWORD="$FTP_PASSWORD" lftp --env-password -u "$FTP_USER" "$FTP_HOST" -e "
    set ftp:ssl-force true; set ftp:ssl-protect-data true; set ssl:verify-certificate yes;
    set net:max-retries 3; set net:timeout 20; set cmd:fail-exit true;
    $1
    quit"
}

(cd "$DIST" && find _astro -type f | sort) > "$WORK/current"
# The previous release's manifest must be there. If it isn't, the host, the FTP account's root or REMOTE_ROOT is
# wrong, and uploading would scatter the site where it isn't served. A brand-new root needs an empty .pt-assets
# created there first (hPanel File Manager).
lf "get -O '$WORK' '$REMOTE_ROOT/$MANIFEST' -o previous" \
  || { echo "deploy: can't read $REMOTE_ROOT/$MANIFEST; check FTP_HOST, the account's root and REMOTE_ROOT"; exit 1; }

# 1) everything but HTML (new hashed assets, PHP, .htaccess), 2) then HTML, 3) then the manifest: written
# only once the HTML is live, so a failed HTML upload never records a release that visitors didn't get.
lf "mirror -R --parallel=4 --exclude-glob '*.html' '$DIST/' '$REMOTE_ROOT/'"
lf "mirror -R --parallel=4 --include-glob '*.html' '$DIST/' '$REMOTE_ROOT/'"
lf "put '$WORK/current' -o '$REMOTE_ROOT/$MANIFEST'"

# 3) stale cleanup inside _astro/ only.
lf "cd '$REMOTE_ROOT' && find _astro" | grep -v '/$' | sed 's#^\./##' | sort > "$WORK/remote" || : > "$WORK/remote"
sort -u "$WORK/current" "$WORK/previous" > "$WORK/keep"
comm -23 "$WORK/remote" "$WORK/keep" | grep '^_astro/' | grep -v '/\.htaccess$' > "$WORK/stale" || true
if [ -s "$WORK/stale" ]; then
  echo "deploy: removing $(wc -l < "$WORK/stale") stale asset(s)"
  lf "cd '$REMOTE_ROOT'; $(sed "s#.*#rm -f '&';#" "$WORK/stale" | tr '\n' ' ')"
fi
echo "deploy: uploaded $(wc -l < "$WORK/current") asset(s) and the site to $REMOTE_ROOT"
