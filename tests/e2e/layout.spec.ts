// Phase 1 gate: no overflow at 4 widths, mobile form-first (D8), sticky bar (D9), keyboard menu, no-JS fallback.
import { FIXTURE_PAGES, REAL_PAGES, expect, test } from './fixtures';

const WIDTHS = [360, 390, 768, 1280];

test.describe('no horizontal overflow', () => {
  test.skip(({ isMobile }) => isMobile, 'widths are set explicitly in the desktop projects');
  for (const width of WIDTHS) {
    for (const path of [...REAL_PAGES, ...FIXTURE_PAGES]) {
      test(`${path} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
      });
    }
  }
});

test('mobile form-first: trip tabs and first field inside the first 375×812 viewport (D8)', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  for (const el of [page.getByRole('group', { name: 'Trip type' }), page.getByLabel('Pickup location')]) {
    const box = await el.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(812);
  }
});

test.describe('sticky mobile bar (D9)', () => {
  test.skip(({ isMobile }) => !isMobile, 'mobile projects only');

  test('hidden over the hero and form, shown after them', async ({ page }) => {
    await page.goto('/');
    const bar = page.getByRole('navigation', { name: 'Quick actions' });
    await expect(bar).toBeHidden();
    await page.evaluate(() => window.scrollTo({ top: document.getElementById('services')!.offsetTop, behavior: 'instant' }));
    await expect(bar).toBeVisible();
    await expect(bar.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+917083184709');
    await expect(bar.getByRole('link', { name: 'Plan trip' })).toHaveAttribute('href', '#enquiry');
    await page.evaluate(() => document.getElementById('enquiry')!.scrollIntoView({ behavior: 'instant' }));
    await expect(bar).toBeHidden();
  });

  test('never covers the footer', async ({ page }) => {
    await page.goto('/terms/');
    const bar = page.getByRole('navigation', { name: 'Quick actions' });
    await expect(bar).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }));
    const copyright = await page.getByText(/^© \d{4} Pritam Tours and Travels$/).boundingBox();
    const barBox = await bar.boundingBox();
    expect(copyright!.y + copyright!.height).toBeLessThanOrEqual(barBox!.y);
  });
});

test('desktop never shows the sticky bar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'desktop only');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/terms/');
  await expect(page.getByRole('navigation', { name: 'Quick actions' })).toBeHidden();
});

test('mobile menu: button toggles, Escape closes and returns focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/privacy/');
  const button = page.getByRole('button', { name: 'Menu' });
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(nav).toBeHidden();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(nav.getByRole('link', { name: 'Destinations' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(nav).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAttribute('aria-expanded', 'false');
});

test('skip link moves focus to main content', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari does not Tab to links by default');
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

// Playwright's javaScriptEnabled: false doesn't switch the HTML parser's scripting flag in Chromium, so
// <noscript> isn't rendered there. Check the served markup and render it as normal HTML instead.
test('the <noscript> block offers call and a tagged WhatsApp link', async ({ page, request }) => {
  const html = await (await request.get('/')).text();
  const block = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1];
  expect(block).toBeTruthy();
  await page.setContent(`<main>${block}</main>`);
  await expect(page.getByText('This form needs JavaScript. You can call us on +91 7083184709 or message us on WhatsApp.')).toBeVisible();
  await expect(page.getByRole('link', { name: '+91 7083184709' })).toHaveAttribute('href', 'tel:+917083184709');
  await expect(page.getByRole('link', { name: 'message us on WhatsApp' })).toHaveAttribute('href', /noscript\)$/);
});
