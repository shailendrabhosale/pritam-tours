// Enquiry island (§9, §13): trip switching, validation, prefill from every CTA, both WhatsApp handoff paths
// (D1), the immediate fallback (D2) and the outbox. wa.me, Turnstile and the endpoint are stubbed (fixtures.ts).
import type { Locator, Page, Request } from '@playwright/test';
import { addDays, istNow } from '../../src/lib/dates';
import { test, expect, FIXTURE } from './fixtures';

const WA = /^https:\/\/wa\.me\/917083184709\?text=/;
const inDays = (n: number) => addDays(istNow(new Date()).date, n);
const field = (page: Page, id: string) => page.locator(`#${id}`);
const submit = (page: Page) => page.locator('#enquiry button[type="submit"]');
const tab = (page: Page, trip: string) => page.locator(`#enquiry label:has(#trip-${trip})`);

async function fillOneWay(page: Page) {
  await tab(page, 'one_way').click();
  await field(page, 'pickupLocation').fill('Test pickup');
  await field(page, 'destinationId').selectOption('alibaug');
  await field(page, 'pickupDate').fill(inDays(3));
  await field(page, 'pickupTime').fill('10:00');
  await field(page, 'passengers').fill('2');
  await field(page, 'customerName').fill('Test Person');
  await field(page, 'mobile').fill('+91 98765 43210');
}
/** Brings a card's button to the middle of the screen first, as a visitor would. A bare click() may leave it at the
    bottom edge, where the sticky bar slides in over it between press and release. */
async function press(cta: Locator) {
  await cta.scrollIntoViewIfNeeded();
  await cta.click();
}
/** Resolves with the JSON body of the next enquiry POST. */
const nextLead = (page: Page) =>
  page.waitForRequest((r: Request) => r.url().endsWith('/api/enquiry.php') && r.method() === 'POST').then((r) => r.postDataJSON());

test.describe('handoff (D1, D2)', () => {
  test('popup allowed: wa.me opens in a new tab, the lead is posted, the status panel stays', async ({ page }) => {
    await page.goto('/');
    await fillOneWay(page);
    const lead = nextLead(page);
    const [popup] = await Promise.all([page.context().waitForEvent('page'), submit(page).click()]);
    await popup.waitForLoadState();
    expect(popup.url()).toMatch(WA);
    const text = new URL(popup.url()).searchParams.get('text')!;
    const body = await lead;

    const ref = `PT-${body.clientUuid.replace(/-/g, '').slice(0, 8).toUpperCase()}`;
    expect(text.split('\n')).toEqual([
      "Hello Pritam Tours and Travels, I'd like a quote for this trip.",
      `Ref: ${ref}`,
      'Trip: One Way',
      'Name: Test Person',
      'Mobile: 9876543210',
      'Pickup: Test pickup',
      'Drop: Alibaug',
      expect.stringMatching(/^Date: \d{2} [A-Z][a-z]{2} \d{4}, 10:00 AM$/),
      'Passengers: 2',
    ]);
    expect(body).toMatchObject({
      tripType: 'one_way', destinationId: 'alibaug', returnDate: null, mobile: '9876543210', cta: 'hero-form',
      website: '', pagePath: '/', 'cf-turnstile-response': expect.stringMatching(/^test-token-/),
    });
    expect(body.fillMs).toBeGreaterThan(0);

    const status = page.locator('#enquiry-status');
    await expect(status).toContainText('Opening WhatsApp…');
    await expect(status).toContainText(`Your ref: ${ref}`);
    const tapHere = status.getByRole('link', { name: "Tap here if WhatsApp didn't open" });
    // The popup's URL is browser-normalised (' left unescaped), so compare the decoded text.
    expect(new URL((await tapHere.getAttribute('href'))!).searchParams.get('text')).toBe(text);
    await expect(tapHere).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(status.getByRole('link', { name: /Or call us on/ })).toHaveAttribute('href', 'tel:+919022009191');
  });

  test('popup blocked: falls back to the same tab', async ({ page }) => {
    await page.addInitScript(() => {
      window.open = () => null;
    });
    await page.goto('/');
    await fillOneWay(page);
    await submit(page).click();
    await page.waitForURL(WA);
  });

  test('Turnstile blocked: the handoff still happens at once, posting without a token', async ({ page }) => {
    await page.route('https://challenges.cloudflare.com/**', (r) => r.abort());
    await page.goto('/');
    await fillOneWay(page);
    const lead = nextLead(page);
    const [popup] = await Promise.all([page.context().waitForEvent('page'), submit(page).click()]);
    expect(popup.url()).toMatch(WA);
    expect((await lead)['cf-turnstile-response']).toBe('');
  });

  test('the fallback is there synchronously; the button re-enables after 2.5 s with a fresh ref', async ({ page }) => {
    await page.goto('/');
    await fillOneWay(page);
    const sync = await page.evaluate(() => {
      window.open = () => ({}) as Window; // count the open without leaving the page
      const btn = document.querySelector<HTMLButtonElement>('#enquiry button[type="submit"]')!;
      btn.focus();
      (document.getElementById('enquiry') as HTMLFormElement).requestSubmit(btn);
      return {
        link: !!document.querySelector('#enquiry-status a[target="_blank"]'),
        disabled: btn.getAttribute('aria-disabled') === 'true',
        ref: document.getElementById('enquiry-status')!.textContent!.match(/PT-[0-9A-F]{8}/)?.[0],
      };
    });
    expect(sync).toMatchObject({ link: true, disabled: true, ref: expect.stringMatching(/^PT-/) });
    await expect(submit(page)).toHaveAttribute('aria-disabled', 'true');
    await expect(submit(page)).toBeFocused(); // aria-disabled, not disabled: focus stays put
    await expect(submit(page)).not.toHaveAttribute('aria-disabled', { timeout: 4000 });
    await page.evaluate(() => (document.getElementById('enquiry') as HTMLFormElement).requestSubmit());
    await expect(page.locator('#enquiry-status')).not.toContainText(sync.ref!);
  });

  test('bfcache return re-enables the button and keeps the panel', async ({ page }) => {
    await page.goto('/');
    await fillOneWay(page);
    await page.evaluate(() => {
      window.open = () => ({}) as Window;
      (document.getElementById('enquiry') as HTMLFormElement).requestSubmit();
      dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    await expect(submit(page)).not.toHaveAttribute('aria-disabled');
    await expect(page.locator('#enquiry-status')).toContainText("Tap here if WhatsApp didn't open");
  });
});

test.describe('form behaviour (§9.1)', () => {
  test('errors: a focused summary, linked to marked fields; nothing is sent', async ({ page }) => {
    await page.goto('/');
    let posted = false;
    page.on('request', (r) => r.url().endsWith('/api/enquiry.php') && (posted = true));
    await submit(page).click();
    const summary = page.locator('#enquiry-errors');
    await expect(summary).toBeVisible();
    await expect(summary).toBeFocused();
    await expect(summary).toContainText('Please check 8 fields');
    await expect(field(page, 'mobile')).toHaveAttribute('aria-invalid', 'true');
    await expect(field(page, 'mobile')).toHaveAttribute('aria-describedby', 'mobile-hint mobile-error');
    await summary.getByRole('link', { name: 'Enter your name' }).click();
    await expect(field(page, 'customerName')).toBeFocused();
    expect(posted).toBe(false);
  });

  test('a rejected field shows the error border, not the "filled in" one', async ({ page }) => {
    await page.goto('/');
    await field(page, 'pickupLocation').fill('Kolhapur');
    await field(page, 'mobile').fill('123');
    await submit(page).click();
    await expect(field(page, 'mobile')).toHaveAttribute('aria-invalid', 'true');
    await expect(field(page, 'mobile')).toHaveCSS('border-color', 'rgb(194, 24, 91)');
    await expect(field(page, 'pickupLocation')).toHaveCSS('border-color', 'rgb(142, 42, 158)');
    // Optional and untouched: neither border.
    const plain = await field(page, 'notes').evaluate((e) => getComputedStyle(e).borderColor);
    expect(['rgb(194, 24, 91)', 'rgb(142, 42, 158)']).not.toContain(plain);
  });

  test('trip switching shows the right fields and clears hidden ones', async ({ page }) => {
    await page.goto('/');
    await tab(page, 'round_trip').click();
    await field(page, 'returnDate').fill(inDays(5));
    await tab(page, 'one_way').click();
    await expect(field(page, 'returnDate')).toBeHidden();
    await tab(page, 'round_trip').click();
    await expect(field(page, 'returnDate')).toHaveValue('');
    await tab(page, 'sightseeing').click();
    await expect(field(page, 'placesToVisit')).toBeVisible();
    await expect(field(page, 'destinationId')).toBeHidden();
    await expect(field(page, 'placesToVisit')).toHaveAttribute('required', '');
  });

  test('dates follow IST today; mobile normalises on blur', async ({ page }) => {
    await page.goto('/');
    await expect(field(page, 'pickupDate')).toHaveAttribute('min', inDays(0));
    await expect(field(page, 'pickupDate')).toHaveAttribute('max', inDays(365));
    await field(page, 'pickupDate').fill(inDays(4));
    await field(page, 'pickupDate').dispatchEvent('change');
    await expect(field(page, 'returnDate')).toHaveAttribute('min', inDays(4));
    await field(page, 'mobile').fill('098765-43210');
    await field(page, 'mobile').blur();
    await expect(field(page, 'mobile')).toHaveValue('9876543210');
  });

  test('a page left open past IST midnight refreshes the date min when it comes back (§9.5)', async ({ page }) => {
    await page.clock.install({ time: new Date('2026-12-02T18:29:00Z') }); // 23:59 IST
    await page.goto('/');
    await expect(field(page, 'pickupDate')).toHaveAttribute('min', '2026-12-02');
    await page.clock.setSystemTime(new Date('2026-12-02T18:31:00Z')); // 00:01 IST, 3 Dec
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(field(page, 'pickupDate')).toHaveAttribute('min', '2026-12-03');
  });
});

test.describe('prefill (§9.1)', () => {
  test('destination card: One Way, destination, focus pickup, warns of the trip change, records cta', async ({ page }) => {
    await page.goto('/');
    await press(page.getByRole('link', { name: 'Plan this trip to Alibaug' }));
    await expect(page.locator('#trip-one_way')).toBeChecked();
    await expect(field(page, 'destinationId')).toHaveValue('alibaug');
    await expect(field(page, 'pickupLocation')).toBeFocused();
    await expect(page.locator('#trip-note')).toHaveText('Trip type changed to One Way.');
    await fillOneWay(page);
    const lead = nextLead(page);
    await page.evaluate(() => {
      window.open = () => ({}) as Window;
    });
    await submit(page).click();
    expect((await lead).cta).toBe('destination-alibaug');
  });

  test('a CTA never overwrites a field outside its own target', async ({ page }) => {
    await page.goto('/');
    await field(page, 'pickupLocation').fill('My own pickup');
    await press(page.getByRole('link', { name: 'Plan this trip to Lonavala' }));
    await expect(field(page, 'pickupLocation')).toHaveValue('My own pickup');
    await expect(field(page, 'destinationId')).toHaveValue('lonavala');
  });

  test('service CTA sets the trip and focuses pickup', async ({ page }) => {
    await page.goto('/');
    await press(page.locator('[data-cta="service-sightseeing"]'));
    await expect(page.locator('#trip-sightseeing')).toBeChecked();
    await expect(field(page, 'pickupLocation')).toBeFocused();
  });

  test('vehicle card sets the vehicle and focuses the name', async ({ page }) => {
    await page.goto('/');
    await press(page.locator('[data-cta="vehicle-tt_12"]'));
    await expect(field(page, 'vehicle')).toHaveValue('tt_12');
    await expect(field(page, 'customerName')).toBeFocused();
    await field(page, 'passengers').fill('20');
    await expect(page.locator('#vehicle-hint')).toBeVisible();
  });

  test('sticky "Plan trip" focuses the first empty required field', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the bar is mobile only');
    await page.goto('/');
    await page.locator('#destinations').scrollIntoViewIfNeeded();
    const bar = page.locator('[data-action-bar] [data-get-quote]');
    await expect(bar).toBeVisible();
    await bar.click();
    await expect(field(page, 'pickupLocation')).toBeFocused();
  });

  test('route chip (fixture): One Way, pickup and drop, focus the date', async ({ page }) => {
    await page.goto(`${FIXTURE}/`);
    await press(page.locator('[data-cta="route-fc-to-fixture-hills"]'));
    await expect(page.locator('#trip-one_way')).toBeChecked();
    await expect(field(page, 'pickupLocation')).toHaveValue('Fixture City');
    await expect(field(page, 'destinationId')).toHaveValue('other');
    await expect(field(page, 'destinationOther')).toHaveValue('Fixture Hills');
    await expect(field(page, 'pickupDate')).toBeFocused();
  });

  test('package card (fixture) ticks the package', async ({ page }) => {
    await page.goto(`${FIXTURE}/`);
    await press(page.locator('[data-cta="package-fixture-pkg-b"]'));
    await expect(page.locator('#pkg-fixture-pkg-b')).toBeChecked();
    await expect(page.locator('#pkg-fixture-pkg-b')).toBeFocused();
  });
});

test('outbox: a 503 keeps the lead; the next home visit resends it with the same uuid', async ({ page }) => {
  await page.route('**/api/enquiry.php', (r) => r.fulfill({ status: 503 }));
  await page.goto('/');
  await fillOneWay(page);
  await page.evaluate(() => {
    window.open = () => ({}) as Window;
  });
  const first = await Promise.all([nextLead(page), submit(page).click()]).then(([b]) => b);
  await expect
    .poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('pt_outbox_v1') ?? '[]').length))
    .toBe(1);

  await page.unroute('**/api/enquiry.php');
  const retry = nextLead(page);
  await page.reload();
  const again = await retry;
  expect(again.clientUuid).toBe(first.clientUuid);
  expect(again['cf-turnstile-response']).toMatch(/^test-token-/);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('pt_outbox_v1'))).toBeNull();
});

test.describe('every CTA records its placement as cta (§7.1, §13)', () => {
  const cases: [string, string, string][] = [
    ['service', '/', 'service-one_way'],
    ['vehicle', '/', 'vehicle-tt_12'],
    ['route chip', `${FIXTURE}/`, 'route-fc-to-alibaug'],
    ['package', `${FIXTURE}/`, 'package-fixture-pkg-a'],
  ];
  for (const [what, url, cta] of cases) {
    test(what, async ({ page }) => {
      await page.goto(url);
      await press(page.locator(`[data-cta="${cta}"]`));
      await fillOneWay(page);
      await page.evaluate(() => {
        window.open = () => ({}) as Window;
      });
      const lead = nextLead(page);
      await submit(page).click();
      expect((await lead).cta).toBe(cta);
    });
  }
  test('sticky bar', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'the bar is mobile only');
    await page.goto('/');
    await page.locator('#destinations').scrollIntoViewIfNeeded();
    await page.locator('[data-action-bar] [data-get-quote]').click();
    await fillOneWay(page);
    await page.evaluate(() => {
      window.open = () => ({}) as Window;
    });
    const lead = nextLead(page);
    await submit(page).click();
    expect((await lead).cta).toBe('mobile-bar');
  });
});
