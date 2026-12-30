const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const SERVICES = ['Motor Insurance', 'Property Insurance', 'Engineering Insurance', 'Personal Insurance', 'Group Insurance', 'Liability & Specialty Insurance'];
let problems;
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', (e) => problems.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await page.goto('/', { waitUntil: 'networkidle' });
});
test.afterEach(() => expect(problems).toEqual([]));

test('every link and logo works', async ({ page }) => {
  const urls = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]:not([href^="tel"]):not([href^="mailto"])')].filter((a) => a.origin === location.origin).map((a) => a.href.split('#')[0]).concat([...document.images].map((i) => i.src)))]);
  for (const url of urls) expect((await page.request.get(url)).status(), url).toBe(200);
  await expect(page.locator('.animate-marquee:not([aria-hidden="true"]) img')).toHaveCount(17);
});

test('each service tile links to the Services page and its icon plays once, then rests', async ({ page }) => {
  for (const name of SERVICES) {
    const tile = page.locator('.tile', { hasText: name });
    await expect(tile).toHaveAttribute('href', /^services\.html#/);
    await tile.scrollIntoViewIfNeeded();
    await expect(tile).not.toHaveAttribute('data-play', { timeout: 4000 });
    await tile.dispatchEvent('pointerenter');
    await expect(tile).toHaveAttribute('data-play', '');
    await expect(tile).not.toHaveAttribute('data-play', { timeout: 4000 });
  }
});

test('globe spins, zooms to the Colombo office and links to Google Maps', async ({ page, isMobile }) => {
  await expect(page.locator('.globe')).toHaveAttribute('data-ready', '', { timeout: 15000 });
  const pin = page.locator('.pin'), office = page.locator('.office'), spot = () => pin.evaluate((e) => e.style.transform);
  const box = await page.locator('.hero').boundingBox();
  const x = box.x + box.width * (isMobile ? 0.55 : 0.75), y = box.y + box.height * (isMobile ? 0.75 : 0.6);
  const xOf = (t) => Number(t.match(/translate\(([-\d.]+)/)[1]);
  const before = xOf(await spot());
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - 50, y, { steps: 6 }); await page.waitForTimeout(120); await page.mouse.up();
  await expect.poll(async () => xOf(await spot())).toBeLessThan(before - 15);
  await page.getByRole('button', { name: 'Zoom in to our office' }).click();
  await expect(office).toBeVisible({ timeout: 6000 });
  await expect(office.getByRole('link')).toHaveAttribute('href', /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=Global/);
  await expect(page.locator('.map-credit')).toBeVisible();
  expect(await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.includes('colombo')))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(office).toBeHidden();
  await expect(page.locator('.footer a[href*="google.com/maps"]')).toContainText('Cotta Road');
});

test('scrolling is the browser\'s own', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse wheel');
  await page.mouse.move(700, 400); await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(300);
});

test('menu works by keyboard', async ({ page, isMobile }) => {
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).press('Enter');
  const services = page.getByRole('button', { name: 'Services', exact: true });
  await services.press('Enter');
  await expect(page.locator('#services-menu').getByRole('link')).toHaveCount(6);
  await expect(page.locator('#services-menu').getByRole('link').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#services-menu')).toBeHidden();
  await expect(services).toBeFocused();
});

test('messages change by themselves and pause stops all movement', async ({ page }) => {
  await expect(page.getByText('Excellence!')).toBeVisible({ timeout: 12000 });
  await page.getByRole('button', { name: 'Pause animations' }).first().click();
  await page.locator('.partners').scrollIntoViewIfNeeded();
  await expect(page.getByRole('button', { name: 'Play animations' })).toHaveCount(2);
  const running = () => page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations === Infinity).length);
  await expect.poll(running).toBe(0);
});

for (const reducedMotion of ['no-preference', 'reduce']) test(`accessible and nothing overflows (motion: ${reducedMotion})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion });
  await page.reload({ waitUntil: 'networkidle' });
  for (const s of ['.services', '.tiles', '.partners', '.footer']) { await page.locator(s).scrollIntoViewIfNeeded(); await page.waitForTimeout(500); }
  await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.setAttribute('data-seen', '')));
  await page.waitForTimeout(1500);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([]);
});
