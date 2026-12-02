// Discovery (DECISIONS P17): mood chips filter with :has() and no JS; "Surprise me" is JS-only;
// under reduced motion every revealed element rests in its visible state.
import { test, expect } from './fixtures';

const visibleCards = (page: import('@playwright/test').Page) => page.locator('#destinations [data-mood]:visible');

test('mood chips filter the destination cards, by click and by arrow key', async ({ page }) => {
  await page.goto('/');
  const all = await page.locator('#destinations [data-mood]').count();
  await expect(visibleCards(page)).toHaveCount(all);

  await page.locator('label.mood-chip', { hasText: 'Beaches & coast' }).click();
  const beaches = await page.locator('#destinations [data-mood="beaches"]').count();
  expect(beaches).toBeGreaterThan(0);
  expect(beaches).toBeLessThan(all);
  await expect(visibleCards(page)).toHaveCount(beaches);

  await page.locator('label.mood-chip', { hasText: 'All getaways' }).click();
  await expect(visibleCards(page)).toHaveCount(all);
  await page.locator('input[name="mood"][value="all"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('input[name="mood"][value="hills"]')).toBeChecked();
  await expect(visibleCards(page)).toHaveCount(await page.locator('#destinations [data-mood="hills"]').count());
});

test('"Surprise me" picks a visible card, announces it and focuses its CTA', async ({ page }) => {
  await page.goto('/');
  const button = page.locator('[data-surprise]');
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator('[data-surprise-status]')).toHaveText(/^Picked for you: .+/);
  const focused = page.locator(':focus');
  await expect(focused).toHaveAttribute('data-cta', /.+/);
  await expect(focused).toBeVisible();
  await expect(page.locator('#destinations .is-picked')).toHaveCount(1);
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('"Surprise me" stays hidden and the chips still filter', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-surprise]')).toBeHidden();
    await page.locator('label.mood-chip', { hasText: 'Temples & heritage' }).click();
    await expect(visibleCards(page)).toHaveCount(await page.locator('#destinations [data-mood="temples"]').count());
  });
});

test('with reduced motion, revealed content rests fully visible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const hidden = await page.locator('.reveal, .reveal-title').evaluateAll((els) =>
    els
      .map((el) => ({ el, s: getComputedStyle(el) }))
      .filter(({ s }) => s.opacity !== '1' || (s.clipPath !== 'none' && s.clipPath !== ''))
      .map(({ el }) => el.className),
  );
  expect(hidden).toEqual([]);
});
