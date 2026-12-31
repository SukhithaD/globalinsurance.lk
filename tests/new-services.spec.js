const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const ids = ['motor', 'property', 'engineering', 'personal', 'group', 'liability'];
// at rest: the view has arrived, and nothing slides any more (the rain never ends, so it does not count)
const settled = (page) => expect.poll(() => page.evaluate(() => { const d = document.querySelector('.closeup'); return d.hasAttribute('data-moving') || d.getAnimations({ subtree: true }).some((a) => a.playState === 'running' && a.effect.getComputedTiming().iterations !== Infinity); }), { timeout: 15000 }).toBe(false);
const current = (page) => page.locator('.closeup article[data-current]').getAttribute('data-service');
const onScreen = (page, id) => page.evaluate((id) => { const a = document.querySelector(`.place-area[data-open="${id}"]`).getBoundingClientRect(); return a.top < innerHeight && a.bottom > 0 && a.left < innerWidth && a.right > 0; }, id);

test.beforeEach(async ({ page }) => { await page.goto('/services.html', { waitUntil: 'networkidle' }); });

test('every place on the road opens its details, and closing returns to it', async ({ page, isMobile }) => {
  await expect(page.locator('.stop')).toHaveCount(6);
  for (const id of ids) {
    // on phones the name of the passing place stands on the plate; elsewhere the names are written on the road
    await page.locator(`.place-area[data-open="${id}"]`).evaluate((el) => { const r = el.getBoundingClientRect(); scrollTo({ top: scrollY + r.top + r.height / 2 - innerHeight * 0.53, behavior: 'instant' }); });
    const link = page.locator(isMobile ? `.plate a[data-open="${id}"]` : `.stop[data-open="${id}"]`);
    if (isMobile) await expect(page.locator('.plate a:visible')).toHaveCount(1);
    await link.click(); await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); expect(await current(page)).toBe(id);
    await expect(page.locator(`[data-service="${id}"] h2`)).toBeInViewport(); await expect(page.locator(`[data-service="${id}"] li`).first()).toBeInViewport(); await expect(page.locator(`[data-service="${id}"] .btn`)).toHaveAttribute('href', `contact.html?service=${id}#contact-form`);
    await expect(page).toHaveURL(new RegExp(`#${id}$`)); await settled(page);
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(page.locator('.closeup')).toBeHidden(); await expect(page).toHaveURL(/services\.html$/);
    expect(await onScreen(page, id), id).toBe(true);
  }
});

/** A real swipe of one finger over the picture, from one height to another. */
const swiper = async (page, isMobile) => {
  const cdp = isMobile && await page.context().newCDPSession(page);
  return async (from, to, wait = 16, x = 200) => { for (const [type, y] of [['touchStart', from], ...Array.from({ length: 10 }, (_, i) => ['touchMove', from + ((to - from) * (i + 1)) / 10]), ['touchEnd']]) { await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x, y }] : [] }); await page.waitForTimeout(wait); } };
};

test('one push is one service, however hard, and the view glides there in one straight line', async ({ page, isMobile }) => {
  await page.locator('.stop[data-open="property"]').evaluate((el) => el.click()); await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); await settled(page);
  await page.evaluate(() => { // the way of the view, frame by frame
    window.way = []; const e = document.querySelector('.closeup-picture'), look = () => { const m = new DOMMatrix(e.style.transform); way.push([m.e, m.f, m.a]); requestAnimationFrame(look); }; look();
  });
  const swipe = await swiper(page, isMobile);
  if (isMobile) await swipe(300, 20, 4); // as far and as fast as a thumb goes
  else await page.evaluate(async () => { // a hard flick on a trackpad: it runs out over more than a second
    const d = document.querySelector('.view'); for (let i = 0, v = 130; i < 70; i++, v *= 0.94) { d.dispatchEvent(new WheelEvent('wheel', { deltaY: v, bubbles: true, cancelable: true })); await new Promise((r) => setTimeout(r, 16)); }
  });
  await settled(page); expect(await current(page)).toBe('engineering');
  const turns = await page.evaluate(() => [0, 1, 2].map((k) => { const v = way.map((w) => w[k]), go = Math.sign(v.at(-1) - v[0]); return Math.max(...v.map((x, i) => (Math.max(...v.slice(0, i + 1).map((y) => y * go)) - x * go) / (k === 2 ? 0.001 : 1))); }));
  for (const back of turns) expect(back).toBeLessThan(isMobile ? 3 : 1); // it never turns round on the way
  if (isMobile) { await swipe(200, 178, 60); await settled(page); expect(await current(page)).toBe('engineering'); await swipe(60, 280, 8); await settled(page); expect(await current(page)).toBe('property'); } // half-hearted: it returns
  else { for (let i = 0; i < 2; i++) { await page.mouse.move(400, 300); await page.mouse.wheel(0, 100); await page.waitForTimeout(700); } await settled(page); expect(await current(page)).toBe('group'); } // two pushes, two services
});

test('long words are read to their end first, and only then does the next swipe move on', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'on a wide screen the words always fit'); await page.setViewportSize({ width: 360, height: 640 });
  await page.locator('.stop[data-open="personal"]').evaluate((el) => el.click()); await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); await settled(page);
  const words = page.locator('[data-service="personal"]'), left = () => words.evaluate((a) => a.scrollHeight - a.clientHeight - a.scrollTop), swipe = await swiper(page, isMobile); expect(await left()).toBeGreaterThan(40);
  await swipe(600, 420); await page.waitForTimeout(500); expect(await current(page)).toBe('personal'); expect(await words.evaluate((a) => a.scrollTop)).toBeGreaterThan(40);
  await words.evaluate((a) => a.scrollTo(0, a.scrollHeight)); await expect(words.locator('.onward')).toBeInViewport(); await swipe(600, 420); await settled(page); expect(await current(page)).toBe('group');
});

test('scrolling goes from one service to the next, also in the storm, and closing stays at the last one', async ({ page, isMobile }) => {
  await page.locator('.stop[data-open="property"]').evaluate((el) => el.click()); await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); await settled(page);
  const view = () => page.locator('.closeup-picture').evaluate((e) => e.style.transform), storm = page.getByRole('button', { name: 'When it happens' });
  await storm.click(); await settled(page); const before = await view();
  const swipe = await swiper(page, isMobile), scroll = async (by) => { if (isMobile) await swipe(by > 0 ? 270 : 90, by > 0 ? 90 : 270); else { await page.mouse.move(400, 300); await page.mouse.wheel(0, by); } };
  await scroll(120); await expect.poll(() => current(page), { timeout: 9000 }).toBe('engineering'); await settled(page); expect(await view()).not.toBe(before);
  await expect(page.locator('[data-service="engineering"] h2')).toBeInViewport(); await expect(page).toHaveURL(/#engineering$/); await expect(storm).toHaveAttribute('aria-pressed', 'true'); await expect(page.locator('.front')).toBeVisible();
  await scroll(-120); await expect.poll(() => current(page), { timeout: 9000 }).toBe('property'); await settled(page); expect(await view()).toBe(before);
  const next = page.getByRole('button', { name: 'Next service' }); for (const id of ids.slice(2)) { await next.click(); await expect.poll(() => current(page), { timeout: 9000 }).toBe(id); } await settled(page); await expect(next).toBeDisabled();
  await page.getByRole('button', { name: 'Close' }).click(); await expect(page.locator('.closeup')).toBeHidden(); await page.waitForTimeout(400);
  expect(await onScreen(page, 'liability')).toBe(true); expect(await onScreen(page, 'property')).toBe(false); await expect(page).toHaveURL(/services\.html$/);
});

test('pointing at a place keeps it in daylight while the rest dims', async ({ page, isMobile }) => {
  test.skip(isMobile, 'there is nothing to point with on a phone');
  const stop = page.locator('.stop[data-open="property"]'), lit = page.locator('.dusk img[data-on]'); await stop.evaluate((el) => scrollTo({ top: scrollY + el.getBoundingClientRect().top - 300, behavior: 'instant' }));
  await stop.locator('h3').hover(); await expect(lit).toHaveCount(1); await expect(lit).toHaveAttribute('data-lit-for', 'property'); await expect(lit).toHaveCSS('opacity', '1'); await expect(stop).toHaveCSS('color', 'rgb(255, 255, 255)');
  await page.mouse.move(700, 20); await expect(lit).toHaveCount(0);
});

test('the place that was chosen is what the close-up shows', async ({ page }) => {
  for (const id of ids) {
    await page.goto('about:blank'); await page.goto(`/services.html#${id}`);
    await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); await settled(page);
    const seen = await page.evaluate(async (id) => {
      const area = document.querySelector(`.place-area[data-open="${id}"]`).style, w = document.querySelector('.closeup-picture').getBoundingClientRect(), panel = document.querySelector('.panel').getBoundingClientRect(), view = document.querySelector('.view').getBoundingClientRect();
      const box = (k, size, start) => start + parseFloat(area[k]) / 100 * size;
      const l = box('left', w.width, w.left), t = box('top', w.height, w.top), r = l + parseFloat(area.width) / 100 * w.width, b = t + parseFloat(area.height) / 100 * w.height;
      const side = panel.left > 10; const right = side ? panel.left : innerWidth, bottom = view.bottom;
      return l > -20 && t > -20 && r < right + 20 && b < bottom + 20;
    }, id);
    expect(seen, id).toBe(true);
  }
});

test('next, previous, arrow keys, Escape and the back button', async ({ page }) => {
  await page.goto('about:blank'); await page.goto('/services.html');
  const at = (id) => expect.poll(() => current(page), { timeout: 9000 }).toBe(id), openAt = async (id) => { await page.locator(`.stop[data-open="${id}"]`).evaluate((el) => el.click()); await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); await settled(page); await at(id); };
  await openAt('motor'); await expect(page.getByRole('button', { name: 'Previous service' })).toBeDisabled();
  await page.getByRole('button', { name: 'Next service' }).click(); await at('property'); await settled(page);
  await page.keyboard.press('ArrowRight'); await at('engineering'); await settled(page);
  await page.getByRole('button', { name: 'Previous service' }).click(); await at('property');
  await page.locator('[data-service="property"] .onward').click(); await at('engineering');
  await page.keyboard.press('Escape'); await expect(page.locator('.closeup')).toBeHidden();
  await openAt('group'); await page.goBack(); await expect(page.locator('.closeup')).toBeHidden(); await expect(page).toHaveURL(/services\.html$/);
});

test('the storm switch, once its picture is there', async ({ page }) => {
  await page.locator('.stop[data-open="motor"]').evaluate((el) => el.click()); await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); await settled(page);
  const storm = page.locator('.closeup-storm'); test.skip(!(await storm.count()), 'no storm picture yet');
  await page.getByRole('button', { name: 'When it happens' }).click(); await settled(page);
  // the storm covers everything that is on screen, and lies exactly over the calm picture
  expect(await page.evaluate(() => { const f = document.querySelector('.front').getBoundingClientRect(), s = document.querySelector('.closeup-storm').getBoundingClientRect(), c = document.querySelector('.closeup-calm').getBoundingClientRect(), p = document.querySelector('.panel').getBoundingClientRect(); return f.right >= (p.left > 10 ? p.left : Math.min(innerWidth, c.right)) - 1 && Math.abs(s.left - c.left) < 0.6 && Math.abs(s.top - c.top) < 0.6; })).toBe(true);
  await expect.poll(() => storm.evaluate((el) => el.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('button', { name: 'A normal day' }).click(); await settled(page); await expect(page.locator('.front')).toBeHidden(); await expect(page.locator('.rain')).toHaveCSS('opacity', '0');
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
  await page.locator('.stop[data-open="personal"]').evaluate((el) => el.click()); await expect(page.locator('.closeup')).toHaveAttribute('data-in', ''); await settled(page); expect(await issues()).toEqual([]);
});
