const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

test.beforeEach(async ({ page }) => { await page.goto('/index.html'); });

test('menu opens and closes by keyboard', async ({ page, isMobile }) => {
  if (isMobile) {
    const menu = page.getByRole('button', { name: 'Menu' });
    await expect(page.locator('#navLinks')).toBeHidden();
    await menu.press('Enter');
    await expect(page.locator('#navLinks')).toBeVisible();
  }
  const services = page.getByRole('button', { name: 'Services' });
  await services.press('Enter');
  await expect(page.getByRole('link', { name: 'All Services' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('link', { name: 'All Services' })).toBeHidden();
  await expect(services).toBeFocused();
});

test('slideshow changes by itself, by dot, and stops when asked', async ({ page }) => {
  await expect(page.getByText('Celebrating')).toBeHidden();
  await expect(page.getByText('Celebrating')).toBeVisible({ timeout: 8000 });
  await page.getByRole('button', { name: 'Show message 1' }).click();
  await expect(page.getByText('Live Your Life')).toBeVisible();
  await page.waitForTimeout(6500);
  await expect(page.getByText('Live Your Life')).toBeVisible();
});

test('partner strip shows every logo and loops without a jump', async ({ page }) => {
  const result = await page.locator('.carousel-track').evaluate((track) => {
    const anim = track.getAnimations()[0], length = anim.effect.getComputedTiming().duration, seen = new Set();
    const box = track.parentElement.getBoundingClientRect(), tiles = [...track.children];
    anim.pause();
    for (let i = 0; i < 400; i++) {
      anim.currentTime = (length * i) / 400;
      for (const t of tiles) { const r = t.getBoundingClientRect(); if (r.left >= box.left && r.right <= box.right) seen.add(t.firstElementChild.getAttribute('src')); }
    }
    return { seen: seen.size, jump: Math.abs(track.offsetWidth / 2 - (tiles[17].offsetLeft - tiles[0].offsetLeft)) };
  });
  expect(result.seen).toBe(17);
  expect(result.jump).toBeLessThan(1);
});

test('layout and accessibility', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.evaluate(() => document.querySelectorAll('.animate-on-scroll').forEach((e) => e.classList.add('show')));
  await page.waitForTimeout(1200);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([]);
});
