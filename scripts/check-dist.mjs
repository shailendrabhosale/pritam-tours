// Build gate for dist/ (master prompt §11, D13, D15). Fails the build on any finding; external links are
// listed, never fetched. Reads PT_OUT_DIR / PT_CATALOG like astro.config.mjs (set by build-fixture.mjs).
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, relative, sep, posix } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = process.env.PT_OUT_DIR || 'dist';
const catalog = JSON.parse(readFileSync(process.env.PT_CATALOG || 'src/data/catalog.json', 'utf8'));
const SITE = new URL(process.env.SITE_URL || catalog.business.origin);
const BUDGET = { jsGzip: 12 * 1024, cssGzip: 25 * 1024, fontPreloads: 2, fontBytes: 60 * 1024 };
const WA_NUMBER = catalog.business.whatsapp;

const errors = [];
const external = new Map(); // url -> pages
const fail = (msg) => errors.push(msg);

// ---------- helpers ----------
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = join(dir, d.name);
    return d.isDirectory() ? walk(p) : [p];
  });
const rel = (p) => relative(DIST, p).split(sep).join('/');
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', middot: '·', mdash: '—', ndash: '–', copy: '©', hellip: '…', rarr: '→' };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENTITIES[e.toLowerCase()] ?? m;
  });
const stripBlocks = (html) =>
  html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b([^>]*)>[\s\S]*?<\/\1>/gi, '<$1$2>'); // keep the tag so src is checked
function tags(html) {
  const out = [];
  for (const m of stripBlocks(html).matchAll(/<([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
    const attrs = {};
    for (const a of m[2].matchAll(/([\w:@.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) {
      attrs[a[1].toLowerCase()] = decode(a[2] ?? a[3] ?? a[4] ?? '');
    }
    out.push({ name: m[1].toLowerCase(), attrs });
  }
  return out;
}
const visibleText = (html) =>
  decode(stripBlocks(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');
const gz = (buf) => gzipSync(buf, { level: 9 }).length;
const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

/** URL path → file in dist, following trailing-slash + index.html rules (trailingSlash: 'always'). */
function resolveTarget(pathname) {
  const clean = decodeURIComponent(pathname);
  if (clean.endsWith('/')) return join(DIST, clean, 'index.html');
  const direct = join(DIST, clean);
  if (existsSync(direct) && statSync(direct).isFile()) return direct;
  if (existsSync(join(direct, 'index.html'))) return { missingSlash: true };
  return null;
}

// ---------- 1. files that must never ship ----------
const files = walk(DIST);
for (const f of files) {
  const r = rel(f);
  const base = r.split('/').pop();
  if (r.endsWith('.map')) fail(`source map shipped: ${r}`);
  // Case-sensitive: the secrets file is config.php; api/_lib/Config.php is the planned Config class (§8.1).
  if (base === 'config.php') fail(`config.php inside dist: ${r}`);
  if (/^\.env/i.test(base)) fail(`.env file inside dist: ${r}`);
  if (/^diag-.*\.php$/i.test(base)) fail(`diagnostics file inside dist: ${r}`);
  // PHPMailer's OAuth helper is a runnable script with no PT_APP guard; CI deletes it after composer install.
  if (base === 'get_oauth_token.php') fail(`runnable vendor script inside dist: ${r}`);
  if (/^api\/_lib\/vendor\/(phpunit|phpstan|sebastian|theseer|phar-io|myclabs|nikic)\//.test(r)) fail(`dev package in vendor: ${r}`);
}
const installed = join(DIST, 'api/_lib/vendor/composer/installed.json');
if (existsSync(installed)) {
  const devNames = JSON.parse(readFileSync(installed, 'utf8'))['dev-package-names'] ?? [];
  if (devNames.length) fail(`vendor has dev packages: ${devNames.join(', ')}`);
}

// ---------- 1b. server rules that must ship (§8.1, §10); verified with curl -I on staging ----------
const SERVER_RULES = {
  '.htaccess': [
    'Options -Indexes', 'ErrorDocument 404 /404.html', 'RedirectMatch 404', 'Strict-Transport-Security', 'X-Content-Type-Options "nosniff"',
    'Referrer-Policy "strict-origin-when-cross-origin"', 'Permissions-Policy', `frame-ancestors 'none'`,
    'X-Frame-Options "DENY"', 'Cross-Origin-Opener-Policy "same-origin-allow-popups"', 'unset X-Powered-By',
  ],
  '_astro/.htaccess': ['max-age=31536000, immutable'],
  'api/.htaccess': ['Options -Indexes', 'Require all denied', '^(enquiry|health)\\.php$'],
  'api/_lib/.htaccess': ['<FilesMatch ".">', 'Require all denied'],
};
for (const [file, needles] of Object.entries(SERVER_RULES)) {
  if (file.startsWith('api/') && !existsSync(join(DIST, 'api'))) continue; // crafted test dists without PHP
  const p = join(DIST, file);
  if (!existsSync(p)) { fail(`missing ${file}`); continue; }
  const text = readFileSync(p, 'utf8');
  for (const n of needles) if (!text.includes(n)) fail(`${file} lacks ${n}`);
}
if (existsSync(join(DIST, '.htaccess')) && /Cross-Origin-Opener-Policy "same-origin"/.test(readFileSync(join(DIST, '.htaccess'), 'utf8'))) {
  fail('.htaccess sets COOP same-origin, which breaks the wa.me popup (§9.3)');
}

// A staging or production build must carry a real Turnstile site key, never one of Cloudflare's test keys
// (P18d): they can't pass our verifier. EnquiryForm falls back to the test key when PUBLIC_TURNSTILE_SITEKEY
// is empty, so this also catches a missing variable (e.g. one set in the wrong scope).
const TEST_SITEKEY = /\b[123]x0{20}[A-Z]{2}\b/;
if (process.env.SITE_ENV === 'production' || process.env.SITE_ENV === 'staging') {
  for (const f of files.filter((f) => f.endsWith('.html'))) {
    if (TEST_SITEKEY.test(readFileSync(f, 'utf8'))) fail(`Turnstile test site key in a ${process.env.SITE_ENV} build: ${rel(f)}`);
  }
}

// ---------- 2. text-wide scans (hosts, http://, localhost, WhatsApp numbers) ----------
const NAMESPACES = new Set([
  'http://www.w3.org/2000/svg', 'http://www.w3.org/1999/xlink', 'http://www.w3.org/1999/xhtml',
  'http://www.sitemaps.org/schemas/sitemap/0.9', 'http://www.google.com/schemas/sitemap-image/1.1',
  'http://www.google.com/schemas/sitemap-news/0.9', 'http://www.google.com/schemas/sitemap-video/1.1',
]);
const allowedHosts = new Set([SITE.host, 'challenges.cloudflare.com', 'wa.me', 'schema.org']);
for (const u of [catalog.business.gbpUrl, catalog.business.mapsUrl, ...catalog.business.social.map((s) => s.url)]) {
  if (u) allowedHosts.add(new URL(u).host);
}
// api/_lib/catalog.json is the PHP side's copy of src/data/catalog.json: never served (deny-all .htaccess) and
// byte-identical by test, so its brand origin isn't a reference from the built site. Likewise api/_lib/vendor/
// (Composer metadata names GitHub and Packagist): it sits under the same deny-all and is never served.
const notServed = (r) => r === 'api/_lib/catalog.json' || r.startsWith('api/_lib/vendor/');
for (const f of files.filter((f) => /\.(html|css|js|mjs|xml|txt|json|svg|webmanifest)$/.test(f) && !notServed(rel(f)))) {
  const r = rel(f);
  // CSS comments (e.g. Tailwind's license banner) are not references.
  const raw = readFileSync(f, 'utf8');
  const text = f.endsWith('.css') ? raw.replace(/\/\*[\s\S]*?\*\//g, '') : raw;
  for (const [m] of text.matchAll(/https?:\/\/[^\s"'<>()\\`;]+/g)) {
    const url = m.replace(/[.,;]+$/, '');
    if (url.startsWith('http://')) {
      if (!NAMESPACES.has(url)) fail(`http:// reference in ${r}: ${url}`);
      continue;
    }
    let host;
    try { host = new URL(url).host; } catch { fail(`unparseable URL in ${r}: ${url}`); continue; }
    if (!allowedHosts.has(host)) fail(`external host "${host}" in ${r}: ${url}`);
  }
  if (/\blocalhost\b|127\.0\.0\.1/.test(text)) fail(`localhost reference in ${r}`);
  for (const [, num] of text.matchAll(/wa\.me\/(\d+)/g)) if (num !== WA_NUMBER) fail(`wrong WhatsApp number ${num} in ${r}`);
  if (/api\.whatsapp\.com|whatsapp:\/\//i.test(text)) fail(`non-wa.me WhatsApp link in ${r}`);
}

// ---------- 3. per-page checks ----------
const placements = new Set(catalog.placements);
const waText = (p) => `Hello ${catalog.business.name}, I'd like a trip quote. (via website · ${p})`;
const waExpected = new Map([...placements].map((p) => [`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(waText(p))}`, p]));

const hiddenTrust = catalog.trustClaims.filter((c) => !c.confirmed).map((c) => c.text);
const hiddenFaqs = catalog.faqs.filter((f) => !f.ownerApproved).map((f) => f.q);
const approvedCopy = [
  ...catalog.trustClaims.filter((c) => c.confirmed).map((c) => c.text),
  ...catalog.faqs.filter((f) => f.ownerApproved).flatMap((f) => [f.q, f.a]),
].join(' \n ');
const BANNED = [/₹/, /\/km\b/i, /\blowest price/i, /\bcheapest\b/i, /\b24\/7\b/, /\b24\*7\b/, /\bverified drivers?\b/i, /\bratings?\b/i];

const CSP_REQUIRED = ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", 'script-src', 'style-src'];
const LD_BANNED = ['aggregateRating', 'review', 'reviews', 'openingHours', 'openingHoursSpecification', 'areaServed'];
if (!catalog.business.address) LD_BANNED.push('address');

// Own JS = the entry file plus every chunk it statically imports (Phase 2's island will split).
const IMPORT_RE = /(?:\bimport|\bfrom)\s*\(?\s*["']([^"']+\.js)["']/g;
function jsWithImports(path, seen = new Set()) {
  if (seen.has(path)) return 0;
  seen.add(path);
  const buf = readFileSync(join(DIST, path));
  let n = gz(buf);
  for (const [, p] of buf.toString('utf8').matchAll(IMPORT_RE)) n += jsWithImports(posix.join(posix.dirname(path), p), seen);
  return n;
}

const pages = files.filter((f) => f.endsWith('.html'));
const htmlCache = new Map();
const pageHtml = (f) => htmlCache.get(f) ?? htmlCache.set(f, readFileSync(f, 'utf8')).get(f);
const idsOf = (f) => new Set(tags(pageHtml(f)).flatMap((t) => [t.attrs.id, t.name === 'a' ? t.attrs.name : undefined]).filter(Boolean));

for (const f of pages) {
  const r = rel(f);
  const html = pageHtml(f);
  const t = tags(html);
  const pageUrl = new URL(r.endsWith('index.html') ? r.slice(0, -'index.html'.length) : r, SITE);

  // metadata
  const title = html.match(/<title>([^<]*)<\/title>/)?.[1].trim();
  if (!title) fail(`${r}: missing <title>`);
  const meta = (pred) => t.find((x) => x.name === 'meta' && pred(x.attrs));
  if (!meta((a) => a.name === 'description' && a.content?.trim())) fail(`${r}: missing meta description`);
  const canonical = t.find((x) => x.name === 'link' && x.attrs.rel === 'canonical')?.attrs.href;
  if (!canonical || !canonical.startsWith(SITE.origin)) fail(`${r}: missing or foreign canonical (${canonical})`);
  const csp = meta((a) => a['http-equiv']?.toLowerCase() === 'content-security-policy' && a.content)?.attrs.content;
  if (!csp) fail(`${r}: missing CSP meta`);
  else for (const d of CSP_REQUIRED) if (!csp.includes(d)) fail(`${r}: CSP lacks "${d}"`);

  // JSON-LD: never ratings or reviews; address/hours/area only once confirmed in the catalog (§10)
  for (const [, ld] of html.matchAll(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    for (const key of LD_BANNED) if (ld.includes(`"${key}"`)) fail(`${r}: JSON-LD contains "${key}"`);
  }

  // one enquiry form per page (D13)
  const forms = (html.match(/<form\b[\s\S]*?<\/form>/gi) ?? []).filter((x) => /name="pickupLocation"/.test(x));
  if (forms.length > 1) fail(`${r}: ${forms.length} enquiry forms (max 1)`);

  // placement-tagged wa.me links (§7.3a)
  for (const x of t) {
    const href = x.attrs.href;
    if (!href) continue;
    let host;
    try { host = new URL(href, pageUrl).host; } catch { continue; }
    if (host === 'wa.me' && !waExpected.has(href)) fail(`${r}: wa.me link without an allowed placement tag: ${href}`);
  }

  // copy rules: unconfirmed claims, unapproved FAQs, banned words (unless an approved entry contains them)
  const attrCopy = t.flatMap((x) => [x.attrs.alt, x.attrs.title, x.attrs['aria-label'], x.attrs.placeholder,
    x.name === 'meta' && (x.attrs.name === 'description' || x.attrs.property?.startsWith('og:')) ? x.attrs.content : undefined]);
  const copy = `${visibleText(html)} ${attrCopy.filter(Boolean).join(' ')}`;
  const lc = copy.toLowerCase();
  for (const c of hiddenTrust) if (lc.includes(c.toLowerCase())) fail(`${r}: unconfirmed trust claim rendered: "${c}"`);
  for (const q of hiddenFaqs) if (lc.includes(q.toLowerCase())) fail(`${r}: unapproved FAQ rendered: "${q}"`);
  if (/TODO\(owner\)/.test(copy)) fail(`${r}: TODO(owner) placeholder rendered`);
  for (const re of BANNED) if (re.test(copy) && !re.test(approvedCopy)) fail(`${r}: banned word ${re} in rendered copy`);

  // budgets: JS, CSS, fonts (§1)
  let js = 0;
  for (const s of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/application\/ld\+json/.test(s[1])) continue;
    const src = s[1].match(/\bsrc="([^"]+)"/)?.[1];
    if (src && new URL(src, pageUrl).origin !== SITE.origin) continue; // Turnstile is outside the own-JS budget
    js += src ? jsWithImports(new URL(src, pageUrl).pathname) : gz(Buffer.from(s[2]));
    if (!src) for (const [, p] of s[2].matchAll(IMPORT_RE)) js += jsWithImports(new URL(p, pageUrl).pathname);
  }
  const cssTexts = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  let css = cssTexts.reduce((n, s) => n + gz(Buffer.from(s)), 0);
  for (const x of t) {
    if (x.name === 'link' && x.attrs.rel === 'stylesheet') {
      const buf = readFileSync(join(DIST, new URL(x.attrs.href, pageUrl).pathname));
      css += gz(buf);
      cssTexts.push(buf.toString('utf8'));
    }
  }
  const fontUrls = new Set();
  for (const s of cssTexts) for (const m of s.matchAll(/url\(["']?([^"')]+\.(?:woff2?|ttf|otf))["']?\)/g)) fontUrls.add(new URL(m[1], pageUrl).pathname);
  const fontBytes = [...fontUrls].reduce((n, p) => n + statSync(join(DIST, p)).size, 0);
  const preloads = t.filter((x) => x.name === 'link' && x.attrs.rel === 'preload' && x.attrs.as === 'font').length;
  if (js > BUDGET.jsGzip) fail(`${r}: JS ${kb(js)} gzip > ${kb(BUDGET.jsGzip)}`);
  if (css > BUDGET.cssGzip) fail(`${r}: CSS ${kb(css)} gzip > ${kb(BUDGET.cssGzip)}`);
  if (preloads > BUDGET.fontPreloads) fail(`${r}: ${preloads} font preloads > ${BUDGET.fontPreloads}`);
  if (fontBytes > BUDGET.fontBytes) fail(`${r}: fonts ${kb(fontBytes)} > ${kb(BUDGET.fontBytes)}`);
  if (r === 'index.html') console.log(`check-dist: home JS ${kb(js)} gzip · CSS ${kb(css)} gzip · fonts ${kb(fontBytes)} (${fontUrls.size} files, ${preloads} preloaded)`);

  // link integrity (D15)
  const refs = t.flatMap((x) => [
    x.attrs.href,
    x.attrs.src,
    ...(x.attrs.srcset ? x.attrs.srcset.split(',').map((s) => s.trim().split(/\s+/)[0]) : []),
  ]).filter((v) => v !== undefined);
  for (const ref of refs) {
    if (ref === '' || ref === '#') { fail(`${r}: empty or bare "#" href/src`); continue; }
    if (/^(tel:|mailto:|data:)/i.test(ref)) continue;
    if (/^javascript:/i.test(ref)) { fail(`${r}: javascript: URL`); continue; }
    const url = new URL(ref, pageUrl);
    if (url.origin !== SITE.origin) {
      // Catches protocol-relative (//host/…) references that the https?:// text scan can't see.
      if (url.protocol !== 'https:' || !allowedHosts.has(url.host)) fail(`${r}: reference to disallowed origin ${url.origin} (${ref})`);
      const key = waExpected.has(ref) ? ref : url.href;
      if (!external.has(key)) external.set(key, new Set());
      external.get(key).add(r);
      continue;
    }
    const target = url.pathname === pageUrl.pathname ? f : resolveTarget(url.pathname);
    if (target === null) { fail(`${r}: broken link ${ref}`); continue; }
    if (typeof target === 'object') { fail(`${r}: ${ref} needs a trailing slash`); continue; }
    if (!existsSync(target)) { fail(`${r}: broken link ${ref}`); continue; }
    const frag = decodeURIComponent(url.hash.slice(1));
    if (frag && target.endsWith('.html') && !idsOf(target).has(frag)) fail(`${r}: missing #${frag} in ${rel(target)} (${ref})`);
  }
}

// ---------- report ----------
console.log(`check-dist: ${pages.length} pages, ${files.length} files in ${DIST}/`);
if (external.size) {
  console.log('check-dist: external links (not fetched):');
  for (const [u, ps] of [...external].sort()) {
    const label = waExpected.has(u) ? `wa.me · ${waExpected.get(u)}` : u;
    console.log(`  ${label}  ← ${[...ps].join(', ')}`);
  }
}
if (errors.length) {
  console.error(`\ncheck-dist: ${errors.length} problem(s):`);
  for (const e of errors) console.error(`  ✗ ${e}`);
  process.exit(1);
}
console.log('check-dist: OK');
