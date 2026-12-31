const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');

const SERVICES = ['Motor Insurance', 'Property Insurance', 'Engineering Insurance', 'Personal Insurance', 'Group Insurance', 'Liability & Specialty Insurance'];
let problems;
test.beforeEach(async ({ page }) => {
  problems = [];
  // The browser itself reports an interrupted page transition as an error; nothing on the page is affected.
  page.on('pageerror', (e) => { if (!/Transition was aborted/.test(e.message)) problems.push(String(e)); });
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
    await tile.dispatchEvent('pointerover');
    await expect(tile).toHaveAttribute('data-play', '');
    await expect(tile).not.toHaveAttribute('data-play', { timeout: 4000 });
  }
});

test('each message has its artwork: the model links to services, the globe spins with the partners', async ({ page, isMobile }) => {
  await page.getByRole('button', { name: 'Pause animations' }).first().click();
  await expect(page.getByAltText(/scale model/)).toBeVisible();
  await expect(page.locator('.place')).toHaveCount(6);
  await page.locator('.place').first().focus();
  await page.getByRole('link', { name: 'Motor Insurance' }).first().hover();
  await expect(page.locator('.world')).toHaveAttribute('data-ready', 'true', { timeout: 15000 });
  await page.getByRole('button', { name: 'Show message 2' }).click();
  await expect(page.getByAltText(/scale model/)).toBeHidden();
  await expect.poll(() => page.locator('.orbit').evaluateAll((cards) => cards.filter((c) => c.style.visibility === 'visible' && c.style.opacity > 0.6).length)).toBe(isMobile ? 7 : 10);
  const card = page.locator('.orbit').first(), xOf = () => card.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).e), before = await xOf();
  const box = await page.locator('.world').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height * 0.45;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + 60, y, { steps: 6 }); await page.waitForTimeout(120); await page.mouse.up();
  await expect.poll(async () => Math.abs((await xOf()) - before)).toBeGreaterThan(15);
  await page.getByRole('button', { name: 'Show message 1' }).click();
  await expect(page.getByAltText(/scale model/)).toBeVisible();
  await expect(page.locator('.footer a[href*="google.com/maps"]')).toContainText('Cotta Road');
});

test('the artwork never covers the headline or button, on any screen', async ({ page }) => {
  for (const reducedMotion of ['no-preference', 'reduce']) for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [861, 700], [820, 1180], [360, 640], [844, 390]]) {
    await page.emulateMedia({ reducedMotion }); await page.setViewportSize({ width, height });
    for (const message of [1, 2]) {
      await page.getByRole('button', { name: `Show message ${message}` }).click();
      const clear = () => page.evaluate((message) => {
        // the model's own picture for the first message; the whole stage of the globe and its logos for the second
        const art = document.querySelector(message === 1 ? '.model' : '.scene.world').getBoundingClientRect();
        const apart = [...document.querySelectorAll('.hero-title[data-active="true"] .line, .hero-copy .btn')].every((el) => { const r = document.createRange(); r.selectNodeContents(el); const t = r.getBoundingClientRect(); return t.right <= art.left + 20 || t.bottom <= art.top || t.top >= art.bottom; });
        const whole = [...document.querySelectorAll('.scene .logo-card')].every((c) => { const o = c.getBoundingClientRect(), i = c.firstElementChild.getBoundingClientRect(); return i.left > o.left && i.right < o.right && i.top > o.top && i.bottom < o.bottom; });
        return apart && whole;
      }, message);
      await expect.poll(clear, { message: `message ${message}, ${width}x${height} ${reducedMotion}` }).toBe(true);
    }
  }
});

test('the model covers for the globe if it cannot load', async ({ page }) => {
  await page.route(/globe\.[^/]*\.js/, (route) => route.abort());
  await page.reload({ waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Show message 2' }).click();
  await expect(page.getByText('Excellence!')).toBeVisible();
  await expect(page.getByAltText(/scale model/)).toBeVisible();
  problems = problems.filter((p) => !/globe|ERR_FAILED/.test(p));
});

test('the first screen shows even with scripts blocked', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false }), page = await context.newPage();
  await page.goto(baseURL);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByAltText(/scale model/)).toBeVisible();
  await expect(page.locator('.tile').first()).toBeVisible();
  await context.close();
});

test('scrolling is the browser\'s own', async ({ page, isMobile }) => {
  test.skip(isMobile, 'mouse wheel');
  await page.mouse.move(700, 400); await page.mouse.wheel(0, 300);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(300);
});

test('Services in the menu goes to the Services page, and its arrow shows all six', async ({ page, isMobile }) => {
  if (isMobile) await page.getByRole('button', { name: 'Menu', exact: true }).click();
  const link = page.locator('#nav').getByRole('link', { name: 'Services', exact: true });
  if (isMobile) await page.getByRole('button', { name: 'Show all six services' }).click(); else await link.hover();
  await expect(page.locator('#services-menu').getByRole('link').last()).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/services\.html$/);
});

test('menu works by keyboard', async ({ page, isMobile }) => {
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).press('Enter');
  const services = page.getByRole('button', { name: 'Show all six services' });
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
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(300); // so that the menu bar does not happen to lie half over a button
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target)}`)).toEqual([]);
});
