// Phase 1 gate: no overflow at 4 widths, mobile form-first (D8), sticky bar (D9), keyboard menu, no-JS fallback.
import { FIXTURE, FIXTURE_PAGES, REAL_PAGES, expect, test } from './fixtures';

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
    await expect(bar.getByRole('link', { name: 'Call' })).toHaveAttribute('href', 'tel:+919022009191');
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

// The band's hill art (40 % plum) would darken the plum body text below 4.5:1, so the text must clear its
// crest, which sits a third of the way down the SVG (path min y ≈ 32 of 96).
test.describe('contact band text clears the hill art', () => {
  test.skip(({ isMobile }) => isMobile, 'widths are set explicitly in the desktop projects');
  for (const width of WIDTHS) {
    test(`at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const text = await page.locator('#contact address').boundingBox();
      const art = await page.locator('#contact .on-light > svg').boundingBox();
      expect(text!.y + text!.height).toBeLessThanOrEqual(art!.y + art!.height / 3);
    });
  }
});

// Below 640 px the hero scenery is a strip under the form (D8). The glass form's contrast assumes mango is the
// lightest thing behind it (contrast.test "glass"), so neither the strip nor the brighter sun may sit behind it.
test('phone hero shows the scenery strip below the form, not behind it', async ({ page }) => {
  // Resting layout: the form's entrance and the strip's rise only ever move things down, away from each other.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  const form = await page.locator('#enquiry').boundingBox();
  const strip = await page.locator('[data-hero] .hero-strip').boundingBox();
  const sun = await page.locator('[data-hero] .hero-orb').boundingBox();
  expect(strip!.height).toBeGreaterThan(0);
  expect(strip!.y).toBeGreaterThanOrEqual(form!.y + form!.height - 1);
  expect(sun!.y).toBeGreaterThanOrEqual(form!.y + form!.height);
});

// The owner's framed photo (P25) fills the space beside the headline; it must not cover any words.
test.describe('owner photo clears the headline and the lead', () => {
  test.skip(({ isMobile }) => isMobile, 'widths are set explicitly in the desktop projects');
  for (const width of [320, ...WIDTHS, 1024]) {
    test(`at ${width}px`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      test.skip((await page.locator('.owner-frame').count()) === 0, 'no owner photo yet');
      const hits = await page.evaluate(() => {
        const text = (el: Element) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getBoundingClientRect();
        };
        const parts = [...document.querySelectorAll('.owner-frame .bg-field, .owner-frame figcaption')].map((e) => e.getBoundingClientRect());
        const words = [...document.querySelectorAll('#hero-title .intro-rise'), document.querySelector('.owner-frame')!.parentElement!.nextElementSibling!];
        // Line boxes are taller than the letters: allow a sixth of the line at the top and bottom.
        return words.filter((el, i) => {
          const w = text(el);
          const pad = i < 3 ? w.height / 6 : 0;
          return parts.some((f) => f.left < w.right && f.right > w.left && f.top < w.bottom - pad && f.bottom > w.top + pad);
        }).map((el) => el.textContent!.trim().slice(0, 20));
      });
      expect(hits).toEqual([]);
    });
  }
});

// Scroll-linked motion (P16). Two ways it silently stopped: the CSS minifier folded animation-timeline into the
// `animation` shorthand, which browsers reject; and view() follows the nearest scroll container, which any
// overflow: hidden box is, so timelines inside the hero, the ribbon and the card frames never moved.
test('scroll-linked animations run and follow the page scroll', async ({ page, isMobile }) => {
  await page.goto('/');
  test.skip(!(await page.evaluate(() => CSS.supports('animation-timeline: scroll()'))), 'no scroll-driven animations here');
  // Only drawn card art pans; a destination with a photo has none, and currently all 17 do.
  const art = (await page.locator('.media > svg').count()) ? ['.media > svg'] : [];
  const names = await page.evaluate(
    (selectors) => selectors.map((s) => getComputedStyle(document.querySelector(s)!).animationName),
    ['.scroll-progress', '.scroll-1', '.ribbon-left', ...art],
  );
  expect(names).not.toContain('none');
  // The hero sun moves as the scenery scrolls in, at every width. The hills do so on phones only: on wider
  // screens they wait until the strip is on its way out.
  for (const selector of ['.ribbon-left', '.scroll-sun', ...art, ...(isMobile ? ['.hero-strip .scroll-1'] : [])]) {
    const progressWhenTopAt = (share: number) =>
      page.evaluate(
        async ([sel, at]) => {
          const el = document.querySelector(sel)!;
          scrollTo({ top: el.getBoundingClientRect().top + scrollY - innerHeight * at, behavior: 'instant' });
          await new Promise((r) => setTimeout(r, 100));
          await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
          return el.getAnimations()[0].effect!.getComputedTiming().progress;
        },
        [selector, share] as const,
      );
    expect(await progressWhenTopAt(0.95), selector).not.toBe(await progressWhenTopAt(0.3));
  }
});

// Section rhythm: from the destinations down, neighbouring sections' content sits 40–120 px apart, so none
// leaves a wide empty band and none starts flush against the one before (fixture: optional sections on).
test.describe('section spacing below the destinations', () => {
  test.skip(({ isMobile }) => isMobile, 'widths are set explicitly in the desktop projects');
  for (const width of WIDTHS) {
    for (const path of ['/', `${FIXTURE}/`]) {
      test(`${path} at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto(path);
        const gaps = await page.evaluate(() => {
          const all = [...document.querySelectorAll('main section')];
          const boxes = all.slice(all.findIndex((s) => s.id === 'destinations')).map((s) => ({
            name: s.id || s.getAttribute('aria-labelledby'),
            box: s.querySelector('.wrap')!.getBoundingClientRect(),
          }));
          return boxes.slice(1).map((b, i) => ({ pair: `${boxes[i].name} → ${b.name}`, gap: b.box.top - boxes[i].box.bottom }));
        });
        expect(gaps.length).toBeGreaterThan(0);
        for (const { pair, gap } of gaps) {
          expect.soft(gap, pair).toBeGreaterThanOrEqual(40);
          expect.soft(gap, pair).toBeLessThanOrEqual(120);
        }
      });
    }
  }
});

// Five vehicle cards: the last grid row has no hole, so the last card ends at the grid's right edge.
test.describe('vehicle grid fills its last row', () => {
  test.skip(({ isMobile }) => isMobile, 'widths are set explicitly in the desktop projects');
  for (const width of WIDTHS) {
    test(`at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const grid = await page.locator('#vehicles ul').boundingBox();
      const last = await page.locator('#vehicles ul > li').last().boundingBox();
      expect(Math.abs(last!.x + last!.width - (grid!.x + grid!.width))).toBeLessThan(1);
    });
  }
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
  await expect(page.getByText('This form needs JavaScript. You can call us on +91 9022009191 or message us on WhatsApp.')).toBeVisible();
  await expect(page.getByRole('link', { name: '+91 9022009191' })).toHaveAttribute('href', 'tel:+919022009191');
  await expect(page.getByRole('link', { name: 'message us on WhatsApp' })).toHaveAttribute('href', /noscript\)$/);
});
