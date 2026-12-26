// The build gate must catch each defect class it promises (§11, D13, D15): run it on tiny crafted dist folders.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { directLink } from '../../src/lib/whatsapp';

const dirs: string[] = [];
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'";
const head = (path: string, csp = CSP) =>
  `<title>T | Pritam Tours and Travels</title><meta name="description" content="d">` +
  `<link rel="canonical" href="https://pritamtours.in${path}">` +
  `<meta http-equiv="content-security-policy" content="${csp}">`;
const page = (path: string, body: string) => `<!doctype html><html lang="en"><head>${head(path)}</head><body>${body}</body></html>`;

function run(files: Record<string, string | undefined>, extraEnv: Record<string, string> = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'pt-check-dist-'));
  dirs.push(dir);
  for (const [p, content] of Object.entries(files)) {
    if (content === undefined) continue;
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), content);
  }
  const { PT_CATALOG: _c, SITE_URL: _s, SITE_ENV: _e, ...env } = process.env;
  const r = spawnSync(process.execPath, ['scripts/check-dist.mjs'], {
    env: { ...env, ...extraEnv, PT_OUT_DIR: dir },
    encoding: 'utf8',
  });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}

const htaccess = readFileSync('public/.htaccess', 'utf8');
const good = {
  '.htaccess': htaccess,
  '_astro/.htaccess': readFileSync('public/_astro/.htaccess', 'utf8'),
  'index.html': page('/', `<main id="top"><a href="#top">top</a> <a href="/privacy/">P</a> <a href="${directLink('header')}">WA</a></main>`),
  'privacy/index.html': page('/privacy/', '<a href="/#top">home</a>'),
};

describe('check-dist', () => {
  it('allows a JSON-LD address only when the catalog has one', () => {
    const files = { ...good, 'index.html': good['index.html'].replace('</body>', '<script type="application/ld+json">{"address":{}}</script></body>') };
    expect(run(files).out).toContain('check-dist: OK');
    const catalog = JSON.parse(readFileSync('src/data/catalog.json', 'utf8'));
    catalog.business.address = null;
    const dir = mkdtempSync(join(tmpdir(), 'pt-check-dist-'));
    dirs.push(dir);
    writeFileSync(join(dir, 'catalog.json'), JSON.stringify(catalog));
    expect(run(files, { PT_CATALOG: join(dir, 'catalog.json') }).out).toContain('JSON-LD contains "address"');
  });

  it('passes a clean dist', () => {
    const r = run(good);
    expect(r.out).toContain('check-dist: OK');
    expect(r.ok).toBe(true);
  });

  it.each([
    ['a broken internal link', { 'index.html': page('/', '<a href="/nope/">x</a>') }, 'broken link /nope/'],
    ['a missing fragment', { 'index.html': page('/', '<a href="#gone">x</a>') }, 'missing #gone'],
    ['a link without a trailing slash', { ...good, 'index.html': page('/', '<a href="/privacy">x</a>') }, 'needs a trailing slash'],
    ['an untagged wa.me link', { 'index.html': page('/', '<a href="https://wa.me/917083184709?text=hi">x</a>') }, 'without an allowed placement'],
    ['another WhatsApp number', { 'index.html': page('/', '<a href="https://wa.me/919999999999">x</a>') }, 'wrong WhatsApp number'],
    ['a fare word', { 'index.html': page('/', '<p>From ₹12/km</p>') }, 'banned word'],
    ['a rating', { 'index.html': page('/', '<p>Rated 4.9 by 200 customers, top rating</p>') }, 'banned word'],
    ['an unconfirmed trust claim', { 'index.html': page('/', '<p>Verified drivers</p>') }, 'unconfirmed trust claim'],
    ['an unapproved FAQ', { 'index.html': page('/', '<summary>Is this a booking?</summary>') }, 'unapproved FAQ'],
    ['a TODO(owner) placeholder', { 'index.html': page('/', '<p>TODO(owner): hours</p>') }, 'TODO(owner)'],
    ['two enquiry forms', { 'index.html': page('/', '<form><input name="pickupLocation"></form><form><input name="pickupLocation"></form>') }, '2 enquiry forms'],
    ['an external host', { 'index.html': page('/', '<img src="https://cdn.example.com/x.png" alt="">') }, 'external host "cdn.example.com"'],
    ['an http:// reference', { 'index.html': page('/', '<a href="http://pritamtours.in/">x</a>') }, 'http:// reference'],
    ['a localhost reference', { 'index.html': page('/', '<p>see localhost:4321</p>') }, 'localhost reference'],
    ['a source map', { ...good, '_astro/a.js.map': '{}' }, 'source map shipped'],
    ['a config.php', { ...good, 'config.php': '<?php' }, 'config.php inside dist'],
    ['a protocol-relative script', { 'index.html': page('/', '<script src="//evil.example/x.js"></script>') }, 'disallowed origin'],
    ['an untagged protocol-relative wa.me link', { 'index.html': page('/', '<a href="//wa.me/917083184709">x</a>') }, 'without an allowed placement'],
    ['a CSP missing object-src', { 'index.html': `<!doctype html><html><head>${head('/', "default-src 'self'")}</head><body></body></html>` }, 'CSP lacks "object-src'],
    ['JSON-LD with a rating', { 'index.html': page('/', '<script type="application/ld+json">{"@type":"TravelAgency","aggregateRating":{}}</script>') }, 'JSON-LD contains "aggregateRating"'],
    ['a bare # href', { 'index.html': page('/', '<a href="#">x</a>') }, 'bare "#"'],
    ['a missing root .htaccess', { ...good, '.htaccess': undefined }, 'missing .htaccess'],
    ['a root .htaccess without COOP', { ...good, '.htaccess': htaccess.replace('same-origin-allow-popups', 'unsafe-none') }, 'lacks Cross-Origin-Opener-Policy'],
    ['COOP same-origin', { ...good, '.htaccess': `${htaccess}
Header set Cross-Origin-Opener-Policy "same-origin"
` }, 'breaks the wa.me popup'],
    ['a non-immutable _astro cache', { ...good, '_astro/.htaccess': 'Header set Cache-Control "no-cache"' }, '_astro/.htaccess lacks'],
    ['an api/ without its deny rules', { ...good, 'api/enquiry.php': '<?php' }, 'missing api/.htaccess'],
    ["PHPMailer's runnable OAuth helper", { ...good, 'api/_lib/vendor/phpmailer/phpmailer/get_oauth_token.php': '<?php' }, 'runnable vendor script'],
    ['a missing CSP meta', { 'index.html': '<title>T</title><meta name="description" content="d"><link rel="canonical" href="https://pritamtours.in/">' }, 'missing CSP meta'],
  ])('fails on %s', (_name, files, message) => {
    const r = run(files as Record<string, string | undefined>);
    expect(r.ok).toBe(false);
    expect(r.out).toContain(message);
  });

  it('allows the planned Config.php class file', () => {
    const api = {
      'api/.htaccess': readFileSync('public/api/.htaccess', 'utf8'),
      'api/_lib/.htaccess': readFileSync('public/api/_lib/.htaccess', 'utf8'),
    };
    expect(run({ ...good, ...api, 'api/_lib/Config.php': '<?php' }).out).toContain('check-dist: OK');
  });

  it('ignores Composer metadata hosts inside api/_lib/vendor (never served)', () => {
    const api = {
      'api/.htaccess': readFileSync('public/api/.htaccess', 'utf8'),
      'api/_lib/.htaccess': readFileSync('public/api/_lib/.htaccess', 'utf8'),
      'api/_lib/vendor/phpmailer/phpmailer/composer.json': '{"homepage":"https://github.com/PHPMailer/PHPMailer"}',
    };
    expect(run({ ...good, ...api }).out).toContain('check-dist: OK');
    expect(run({ ...good, ...api, 'api/x.json': '{"u":"https://github.com/x"}' }).out).toContain('external host "github.com"');
  });

  it('fails a staging or production build that ships any Turnstile test site key, and only those builds', () => {
    const withKey = (key: string) => ({ ...good, 'index.html': page('/', `<main id="top"><form data-sitekey="${key}"></form></main>`) });
    const prod = run(withKey('1x00000000000000000000AA'), { SITE_ENV: 'production' });
    expect(prod.ok).toBe(false);
    expect(prod.out).toContain('Turnstile test site key in a production build');
    for (const key of ['2x00000000000000000000AB', '1x00000000000000000000BB', '3x00000000000000000000FF']) {
      expect(run(withKey(key), { SITE_ENV: 'staging' }).out).toContain('Turnstile test site key in a staging build');
    }
    expect(run(withKey('1x00000000000000000000AA')).ok).toBe(true); // dev and fixture builds keep the test key
    expect(run(withKey('0x4AAAAAAAAAAAAAAAAAAAAA'), { SITE_ENV: 'staging' }).ok).toBe(true);
  });

  it('allows SVG namespaces and the Turnstile host', () => {
    const r = run({
      ...good,
      'favicon.svg': '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      'x/index.html': page('/x/', '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>'),
    });
    expect(r.out).toContain('check-dist: OK');
  });
});
