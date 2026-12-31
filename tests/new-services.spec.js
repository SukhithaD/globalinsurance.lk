const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const ids = ['motor', 'property', 'engineering', 'personal', 'group', 'liability'];
const settled = (page) => expect.poll(() => page.evaluate(() => document.querySelector('.closeup').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
const onScreen = (page, id) => page.evaluate((id) => { const a = document.querySelector(`.stop[data-open="${id}"]`).getBoundingClientRect(); return a.top < innerHeight && a.bottom > 0 && a.left < innerWidth && a.right > 0; }, id);

test.beforeEach(async ({ page }) => { await page.goto('/services.html', { waitUntil: 'networkidle' }); });

test('every place on the road opens its details, and closing returns to it', async ({ page }) => {
  await expect(page.locator('.stop')).toHaveCount(6);
  for (const id of ids) {
    const stop = page.locator(`.stop[data-open="${id}"]`);
    await stop.evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - innerHeight * 0.72, behavior: 'instant' }));
    await expect.poll(() => stop.evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    await stop.click();
    await expect(page.locator(`#${id}`)).toBeVisible(); await expect(page.locator('.closeup article:visible')).toHaveCount(1);
    await expect(page.locator(`#${id} li`).first()).toBeVisible(); await expect(page.locator(`#${id} .btn`)).toHaveAttribute('href', 'contact.html#contact-form');
    await expect(page).toHaveURL(new RegExp(`#${id}$`)); await settled(page);
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('.closeup')).toBeHidden(); await expect(page).toHaveURL(/services\.html$/);
    expect(await onScreen(page, id), id).toBe(true);
  }
});

test('the place that was chosen is what the close-up shows', async ({ page }) => {
  for (const id of ids) {
    await page.goto('about:blank'); await page.goto(`/services.html#${id}`);
    await expect(page.locator(`#${id}`)).toBeVisible(); await settled(page);
    const seen = await page.evaluate(async (id) => {
      const area = document.querySelector(`.place-area[data-open="${id}"]`).style, w = document.querySelector('.closeup-picture').getBoundingClientRect(), panel = document.querySelector('.panel').getBoundingClientRect();
      const box = (k, size, start) => start + parseFloat(area[k]) / 100 * size;
      const l = box('left', w.width, w.left), t = box('top', w.height, w.top), r = l + parseFloat(area.width) / 100 * w.width, b = t + parseFloat(area.height) / 100 * w.height;
      const side = panel.left > 10; const right = side ? panel.left : innerWidth, bottom = side ? innerHeight : panel.top;
      return l > -20 && t > -20 && r < right + 20 && b < bottom + 20;
    }, id);
    expect(seen, id).toBe(true);
  }
});

test('next, previous, arrow keys, Escape and the back button', async ({ page }) => {
  await page.goto('about:blank'); await page.goto('/services.html');
  await page.locator('.stop[data-open="motor"]').evaluate((el) => el.click()); await expect(page.locator('#motor')).toBeVisible();
  await page.getByRole('button', { name: 'Next service' }).click(); await expect(page.locator('#property')).toBeVisible();
  await page.keyboard.press('ArrowRight'); await expect(page.locator('#engineering')).toBeVisible();
  await page.getByRole('button', { name: 'Previous service' }).click(); await expect(page.locator('#property')).toBeVisible();
  await page.keyboard.press('Escape'); await expect(page.locator('.closeup')).toBeHidden();
  await page.locator('.stop[data-open="group"]').evaluate((el) => el.click()); await expect(page.locator('#group')).toBeVisible();
  await page.goBack(); await expect(page.locator('.closeup')).toBeHidden(); await expect(page).toHaveURL(/services\.html$/);
});

test('the storm switch, once its picture is there', async ({ page }) => {
  await page.locator('.stop[data-open="motor"]').evaluate((el) => el.click()); await settled(page);
  const storm = page.locator('.closeup-storm'); test.skip(!(await storm.count()), 'no storm picture yet');
  await page.getByRole('button', { name: 'When it happens' }).click(); await settled(page);
  // the storm covers everything that is on screen, and lies exactly over the calm picture
  expect(await page.evaluate(() => { const f = document.querySelector('.front').getBoundingClientRect(), s = document.querySelector('.closeup-storm').getBoundingClientRect(), c = document.querySelector('.closeup-calm').getBoundingClientRect(), p = document.querySelector('.panel').getBoundingClientRect(); return f.right >= (p.left > 10 ? p.left : Math.min(innerWidth, c.right)) - 1 && Math.abs(s.left - c.left) < 0.6 && Math.abs(s.top - c.top) < 0.6; })).toBe(true);
  await expect.poll(() => storm.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Next service' }).click(); await expect(page.locator('.front')).toBeHidden();
  await expect(page.getByRole('button', { name: 'A normal day' })).toHaveAttribute('aria-pressed', 'true');
});

test('everything is readable without scripts', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage(); await page.goto('/services.html');
  for (const id of ids) await expect(page.locator(`#${id}`)).toBeVisible();
});

test('no errors, nothing missing, nothing wider than the screen, and 20 years throughout', async ({ page }) => {
  // The browser itself reports an interrupted page transition as an error; nothing on the page is affected.
  const problems = []; page.on('pageerror', (e) => { if (!e.message.startsWith('Transition was aborted') && !e.message.includes('ViewTransition opt-in disabled')) problems.push(e.message); });
  page.on('response', (r) => { if (r.status() >= 400) problems.push(r.url()); });
  await page.reload({ waitUntil: 'networkidle' });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator('body')).toContainText('spanning 20 years'); await expect(page.locator('body')).toContainText('2027');
  expect(problems).toEqual([]);
});

test('accessibility, on the road and in the close-up', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.setAttribute('data-seen', '')));
  // check the text as it is read, not halfway through easing in
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-reveal]')].every((e) => getComputedStyle(e).opacity === '1'))).toBe(true);
  const issues = async () => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);
  expect(await issues()).toEqual([]);
  await page.locator('.stop[data-open="personal"]').evaluate((el) => el.click()); await settled(page); expect(await issues()).toEqual([]);
});
