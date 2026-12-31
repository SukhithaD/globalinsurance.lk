const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const ids = ['motor', 'property', 'engineering', 'personal', 'group', 'liability'];

test.beforeEach(async ({ page }) => { await page.goto('/services.html', { waitUntil: 'networkidle' }); });

test('each service opens on its own, with its picture and a quote button', async ({ page, isMobile }) => {
  await expect(page.locator('.cover-item')).toHaveCount(6);
  for (const id of [...ids.slice(1), ids[0]]) {
    await page.locator(`#${id} summary`).click();
    await expect(page.locator('.cover-item[open]')).toHaveCount(1);
    const picture = isMobile ? page.locator(`#${id} .shot`) : page.locator(`.cover-stage img[data-for="${id}"]`);
    await expect(picture).toBeVisible();
    await expect.poll(() => picture.evaluate((img) => img.complete && img.naturalWidth > 0)).toBe(true);
    if (!isMobile) await expect(page.locator('.cover-stage img:visible')).toHaveCount(1);
    await expect(page.locator(`#${id} .btn`)).toHaveAttribute('href', 'contact.html#contact-form');
  }
});

test('a link to one service opens it, clear of the header', async ({ page }) => {
  for (const id of ids) {
    await page.goto('about:blank'); await page.goto(`/services.html#${id}`);
    await expect(page.locator(`#${id}`)).toHaveAttribute('open', '');
    await expect.poll(() => page.locator(`#${id} summary`).evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= 60 && r.bottom <= innerHeight; }), { message: id }).toBe(true);
  }
});

test('no errors, nothing missing, nothing wider than the screen, and 20 years throughout', async ({ page }) => {
  const problems = []; page.on('pageerror', (e) => problems.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) problems.push(r.url()); });
  await page.reload({ waitUntil: 'networkidle' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('body')).toContainText('spanning 20 years'); await expect(page.locator('body')).toContainText('2027');
  expect(problems).toEqual([]);
});

test('accessibility', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.setAttribute('data-seen', '')));
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
});
