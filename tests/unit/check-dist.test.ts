// The build gate must catch each defect class it promises (§11, D13, D15): run it on tiny crafted dist folders.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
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

function run(files: Record<string, string>) {
  const dir = mkdtempSync(join(tmpdir(), 'pt-check-dist-'));
  dirs.push(dir);
  for (const [p, content] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), content);
  }
  const { PT_CATALOG: _c, SITE_URL: _s, ...env } = process.env;
  const r = spawnSync(process.execPath, ['scripts/check-dist.mjs'], {
    env: { ...env, PT_OUT_DIR: dir },
    encoding: 'utf8',
  });
  return { ok: r.status === 0, out: `${r.stdout}${r.stderr}` };
}

const good = {
  'index.html': page('/', `<main id="top"><a href="#top">top</a> <a href="/privacy/">P</a> <a href="${directLink('header')}">WA</a></main>`),
  'privacy/index.html': page('/privacy/', '<a href="/#top">home</a>'),
};

describe('check-dist', () => {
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
    ['a missing CSP meta', { 'index.html': '<title>T</title><meta name="description" content="d"><link rel="canonical" href="https://pritamtours.in/">' }, 'missing CSP meta'],
  ])('fails on %s', (_name, files, message) => {
    const r = run(files as Record<string, string>);
    expect(r.ok).toBe(false);
    expect(r.out).toContain(message);
  });

  it('allows the planned Config.php class file', () => {
    expect(run({ ...good, 'api/_lib/Config.php': '<?php' }).out).toContain('check-dist: OK');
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
