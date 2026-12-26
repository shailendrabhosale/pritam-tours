// Placement tags (§7.3a), CTA tags, gated pages (§6.1), FAQ (D7), SEO files (§10) and axe (§1).
import AxeBuilder from '@axe-core/playwright';
import { FIXTURE, FIXTURE_PAGES, PLACEMENTS, REAL_PAGES, WA_TEXT, expect, test } from './fixtures';

const ALL_PAGES = [...REAL_PAGES, ...FIXTURE_PAGES];

for (const path of ALL_PAGES) {
  test(`axe: no serious or critical issues on ${path}`, async ({ page }) => {
    await page.goto(path);
    // Measure the resting design: wait for the one-off intro animations (fades would lower measured
    // contrast mid-flight). Infinite loops and scroll-linked animations never "finish", so skip them.
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.timeline instanceof DocumentTimeline && a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      ),
    );
    const { violations } = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    const bad = violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(bad.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
  });

  test(`every wa.me link and CTA on ${path} carries an allowed placement`, async ({ page }) => {
    await page.goto(path);
    const hrefs = await page.locator('a[href*="wa.me"]').evaluateAll((as) => as.map((a) => a.getAttribute('href')!));
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      const url = new URL(href);
      expect(`${url.origin}${url.pathname}`).toBe('https://wa.me/917083184709');
      const placement = url.searchParams.get('text')!.match(WA_TEXT)?.[1];
      expect(placement && PLACEMENTS.has(placement), `placement of ${href}`).toBe(true);
    }
    const ctas = await page.locator('[data-cta]').evaluateAll((els) => els.map((e) => e.getAttribute('data-cta')!));
    for (const cta of ctas) expect(PLACEMENTS.has(cta), cta).toBe(true);
  });
}

test('a direct WhatsApp link opens a new tab (routed to the stub, never wa.me)', async ({ page, context, isMobile }) => {
  test.skip(isMobile, 'popups are covered on desktop; real phones are checked by hand (§13)');
  await page.goto('/');
  const [popup] = await Promise.all([
    context.waitForEvent('page'),
    page.getByRole('banner').getByRole('link', { name: /WhatsApp/ }).click(),
  ]);
  await popup.waitForLoadState();
  expect(new URL(popup.url()).searchParams.get('text')).toMatch(/\(via website · header\)$/);
  await expect(popup).toHaveTitle('wa.me stub');
});

test('the real build hides owner-pending sections and builds no gated pages', async ({ page }) => {
  await page.goto('/');
  for (const id of ['faq', 'packages', 'routes']) await expect(page.locator(`#${id}`)).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Find us on Google' })).toHaveCount(0);
  await expect(page.locator('#site-nav a[href="/#faq"]')).toHaveCount(0);
  await expect(page.getByText('Verified drivers')).toHaveCount(0);
  await expect(page.locator('#enquiry')).toHaveCount(1);
  for (const p of ['/destinations/mahabaleshwar/', '/routes/fc-to-mahabaleshwar/']) {
    expect((await page.request.get(p)).status()).toBe(404);
  }
});

test('the fixture build renders the gated sections', async ({ page }) => {
  await page.goto(`${FIXTURE}/`);
  await expect(page.getByRole('heading', { name: 'Questions' })).toBeVisible();
  await expect(page.locator('details[data-faq="reply-time"]')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Packages' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Popular routes' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'See us on Google' })).toHaveAttribute('href', 'https://g.example.com/fixture-profile');
  // The collapsed mobile menu hides its links from the accessibility tree, so check the markup.
  await expect(page.locator('#site-nav a[href="/#faq"]')).toHaveCount(1);
});

test('FAQ items toggle with the keyboard (D7)', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not Tab-focus <summary> by default; checked in Chromium');
  await page.goto(`${FIXTURE}/`);
  const first = page.locator('details[data-faq="is-booking"]');
  const summary = first.locator('summary');
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(first).toHaveAttribute('open', '');
  await page.keyboard.press('Space');
  await expect(first).not.toHaveAttribute('open', '');
});

test('route page: template, facts, prefill and breadcrumb (D12)', async ({ page }) => {
  await page.goto(`${FIXTURE}/routes/fc-to-mahabaleshwar/`);
  await expect(page).toHaveTitle('Fixture City to Mahabaleshwar Cab Enquiry | Pritam Tours and Travels');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Fixture City to Mahabaleshwar cab enquiry');
  await expect(page.locator('[data-route-facts]')).toContainText('approx. 100 km');
  await expect(page.locator('[data-route-facts]')).toContainText('Source:');
  await expect(page.getByLabel('Pickup location')).toHaveValue('Fixture City');
  await expect(page.getByLabel('Destination')).toHaveValue('mahabaleshwar');
  await expect(page.locator('#trip-one_way')).toBeChecked();
  await expect(page.locator('#enquiry')).toHaveAttribute('data-cta-default', 'route-fc-to-mahabaleshwar');
  await expect(page.getByRole('navigation', { name: 'Related routes' }).getByRole('link')).toHaveCount(4);
  const ld = await page.locator('script[type="application/ld+json"]').textContent();
  expect(ld).toContain('"BreadcrumbList"');
});

test('route page with a drop outside the catalog prefills "Somewhere else"', async ({ page }) => {
  await page.goto(`${FIXTURE}/routes/fc-to-fixture-hills/`);
  await expect(page.getByLabel('Destination')).toHaveValue('other');
  await expect(page.getByLabel('Where to?')).toHaveValue('Fixture Hills');
  await expect(page.getByLabel('Where to?')).toBeVisible();
});

test('trip type shows the matching fields without JS help (CSS :has)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByLabel('Return date')).toBeVisible();
  await expect(page.getByLabel('Places to visit')).toBeHidden();
  const form = page.locator('#enquiry');
  await form.getByText('Sightseeing', { exact: true }).click();
  await expect(page.getByLabel('Places to visit')).toBeVisible();
  await expect(page.getByLabel('Destination')).toBeHidden();
  await expect(page.getByLabel('Return date')).toBeHidden();
  await form.getByText('One Way', { exact: true }).click();
  await expect(page.getByLabel('Destination')).toBeVisible();
  await expect(page.getByLabel('Return date')).toBeHidden();
  await expect(page.getByLabel('Where to?')).toBeHidden();
  await page.getByLabel('Destination').selectOption('other');
  await expect(page.getByLabel('Where to?')).toBeVisible();
});

test('SEO files: robots, sitemap, canonical and JSON-LD', async ({ page, request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Sitemap: https://pritamtours.in/sitemap-index.xml');
  expect((await request.get('/sitemap-index.xml')).status()).toBe(200);
  const sitemap = await (await request.get('/sitemap-0.xml')).text();
  expect(sitemap).toContain('<loc>https://pritamtours.in/privacy/</loc>');
  expect(sitemap).not.toContain('404');
  await page.goto('/');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', 'https://pritamtours.in/');
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(ld['@graph'][0]).toEqual({
    '@type': 'TravelAgency',
    name: 'Pritam Tours and Travels',
    alternateName: ['Pritam Tours & Travels', 'Pritam Tours', 'Pritam Cabs'],
    url: 'https://pritamtours.in/',
    telephone: '+91-9022009191',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Kolhapur Central Bus Stand (KBS), Station Road, Shahupuri',
      addressLocality: 'Kolhapur',
      postalCode: '416003',
      addressCountry: 'IN',
    },
    employee: { '@type': 'Person', name: 'Pritam Nikam', jobTitle: 'Owner' },
  });
});

test('home page gives Google the site name and the other names people search for (P27)', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Pritam Tours and Travels | Pritam Cabs, Kolhapur');
  await expect(page.locator('#contact')).toContainText('Owner: Pritam Nikam');
  const ld = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent())!);
  expect(ld['@graph'][1]).toEqual({
    '@type': 'WebSite',
    name: 'Pritam Tours and Travels',
    alternateName: ['Pritam Tours & Travels', 'Pritam Tours', 'Pritam Cabs'],
    url: 'https://pritamtours.in/',
  });
});
