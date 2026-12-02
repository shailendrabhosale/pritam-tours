// Shared e2e setup. Every test routes https://wa.me/** to a local stub, so no test can ever reach WhatsApp
// (§0 rule 4), stubs Turnstile and the enquiry endpoint, and fails on CSP violations or uncaught page errors.
import { test as base, expect } from '@playwright/test';
import catalog from '../../src/data/catalog.json' with { type: 'json' };
import fixtureCatalog from '../fixtures/catalog.fixture.json' with { type: 'json' };

export const FIXTURE = 'http://localhost:4322';
export const REAL_PAGES = ['/', '/privacy/', '/terms/', '/404.html'];
export const FIXTURE_PAGES = [
  `${FIXTURE}/`,
  `${FIXTURE}/destinations/mahabaleshwar/`,
  `${FIXTURE}/routes/fc-to-mahabaleshwar/`,
  `${FIXTURE}/routes/fc-to-fixture-hills/`,
];
export const PLACEMENTS = new Set([...catalog.placements, ...fixtureCatalog.placements]);
export const WA_TEXT = /^Hello Pritam Tours and Travels, I'd like a trip quote\. \(via website · (.+)\)$/;

const TURNSTILE_STUB = `(() => {
  let n = 0, opts;
  const issue = () => setTimeout(() => opts && opts.callback('test-token-' + ++n), 0);
  window.turnstile = { render(el, o) { opts = o; issue(); return 'stub'; }, reset() { issue(); } };
  const cb = new URL(document.currentScript.src).searchParams.get('onload');
  if (cb) window[cb]();
})();`;

export const test = base.extend<{ cspErrors: string[] }>({
  cspErrors: [
    async ({ context, page, browserName }, use) => {
      await context.route('https://wa.me/**', (route) =>
        route.fulfill({ status: 200, contentType: 'text/html', body: '<title>wa.me stub</title>stub' }),
      );
      // Turnstile is never fetched from Cloudflare in tests (§9.2): a stub api.js issues test tokens.
      await context.route('https://challenges.cloudflare.com/**', (route) =>
        route.fulfill({ status: 200, contentType: 'application/javascript', body: TURNSTILE_STUB }),
      );
      // No PHP behind astro preview (Phase 3): the endpoint answers 201 unless a test routes it itself.
      await context.route('**/api/enquiry.php', (route) =>
        route.fulfill({ status: 201, contentType: 'application/json', body: '{"ok":true}' }),
      );
      // The local previews are plain http. WebKit applies the CSP's upgrade-insecure-requests to
      // http://localhost too (Chromium exempts it), so its CSS requests go to https://localhost and fail.
      // Production is HTTPS-only, so the directive stays in the build; only these local responses drop it.
      if (browserName === 'webkit') {
        await context.route(/^http:\/\/localhost:432[12]\//, async (route) => {
          if (new URL(route.request().url()).pathname.startsWith('/api/')) return route.fallback();
          const res = await route.fetch();
          if (!(res.headers()['content-type'] ?? '').includes('text/html')) return route.fulfill({ response: res });
          const body = (await res.text()).replace(/upgrade-insecure-requests;?\s*/, '');
          return route.fulfill({ response: res, body });
        });
      }
      const errors: string[] = [];
      page.on('console', (m) => {
        if (m.type() === 'error' && /content security policy|refused to/i.test(m.text())) errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      await use(errors);
      expect(errors, 'CSP violations or page errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };
