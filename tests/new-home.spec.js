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
  const urls = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href]:not([href^="tel"]):not([href^="mailto"])')].map((a) => a.href.split('#')[0]).concat([...document.images].map((i) => i.src)))]);
  for (const url of urls) expect((await page.request.get(url)).status(), url).toBe(200);
  await expect(page.locator('.animate-marquee:not([aria-hidden="true"]) img')).toHaveCount(17);
});

test('each service opens its own details and hands focus back', async ({ page }) => {
  for (const name of SERVICES) {
    const card = page.locator('.tile', { hasText: name });
    await card.scrollIntoViewIfNeeded();
    await card.click();
    await expect(page.getByRole('dialog', { name })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Get a Quote' })).toHaveAttribute('href', 'contact.html');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(card).toBeFocused();
  }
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
