const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
let problems;
test.beforeEach(async ({ page }) => {
  problems = [];
  // The browser itself reports an interrupted page transition as an error; nothing on the page is affected.
  page.on('pageerror', (e) => { if (!/Transition was aborted|opt-in disabled/.test(e.message)) problems.push(String(e)); });
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await page.goto('/aboutus.html', { waitUntil: 'networkidle' });
});
test.afterEach(() => expect(problems).toEqual([]));
const rest = (page) => expect.poll(() => page.evaluate(() => document.querySelector('.ab-viewer').getAnimations({ subtree: true }).filter((a) => a.playState === 'running').length)).toBe(0);
/** Which photo hangs in front, nearest the middle of the screen. */
const front = (page) => page.evaluate(() => { const far = (p) => { const r = p.getBoundingClientRect(); return r.width ? Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2) : 1e9; }; return [...document.querySelectorAll('.ab-photo')].map((p, i) => [far(p), i]).sort((a, b) => a[0] - b[0])[0][1]; });
const pause = (page) => page.getByRole('button', { name: 'Pause animations' }).click();

test('everything said on the original page is still here, with all people and photos', async ({ page }) => {
  for (const text of ['incorporated as a limited liability company on 10th July 2007', 'serving the industry for over 20 years', 'With us, you are never alone!', 'Insurance Regulatory Commission of Sri Lanka', 'Sri Lanka Insurance Brokers Association', 'National Chamber of Commerce of Sri Lanka', '20 years of excellence',
    'driven by the integrity, teamwork, dedication and innovation of GIBS people', 'fulfill their wants and needs at the right price', 'We are there to safeguard your interest', 'Our leadership is composed of dedicated, experienced professionals', 'over 32 years of experience', 'President of the association from 2019 – 2021', 'Fellow Member of the Chartered Institute of Marketing', 'arranging re-insurance facilities',
    'Mr. Nalin Dharmasinghe', 'Chairman / Managing Director', 'Mr. Lalith Dharmasinghe', 'Mrs. Pavithra Colombage', 'Dr. Wasantha Warnasuriya', 'Chief Executive Officer', '© 2027']) await expect(page.locator('body')).toContainText(text);
  await expect(page.getByRole('heading', { level: 1, name: 'Your Trusted Partner in Protection' })).toBeVisible();
  await expect(page.locator('.ab-photo img')).toHaveCount(12); await expect(page.locator('.ab-team img')).toHaveCount(4);
  await page.evaluate(() => document.querySelectorAll('main img').forEach((i) => { i.loading = 'eager'; }));
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('main img')].filter((i) => !i.closest('dialog') && !i.naturalWidth).length)).toBe(0);
});

test('paragraphs all share one size, and titles of one rank share theirs', async ({ page }) => {
  const sizes = (q) => page.locator(q).evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).fontSize))]);
  expect(await sizes('.ab-text p, .ab-values p, .ab-team > p, .ab-credentials li, .ab-role, .ab-years')).toHaveLength(1);
  expect(await sizes('.ab-about h2, .ab-team > h2')).toHaveLength(1); expect(await sizes('.ab-row h3, .ab-team h3')).toHaveLength(1);
});

test('the wall turns by button, by hand and by keyboard, and never runs out', async ({ page }) => {
  await pause(page); await page.waitForTimeout(1200); await page.getByRole('button', { name: 'Turn to the next photo' }).click(); await page.waitForTimeout(900);
  const start = await front(page), next = page.getByRole('button', { name: 'Turn to the next photo' });
  await next.click(); await expect.poll(() => front(page)).toBe((start + 1) % 12);
  for (let i = 0; i < 12; i++) await next.click(); await expect.poll(() => front(page), { timeout: 8000 }).toBe((start + 1) % 12);
  await page.getByRole('button', { name: 'Turn to the previous photo' }).click(); await expect.poll(() => front(page)).toBe(start); await page.waitForTimeout(800);
  const box = await page.locator('.ab-room').boundingBox(), step = await page.locator('.ab-photo').first().evaluate((e) => e.offsetWidth * 0.832), x = page.viewportSize().width / 2 + 60, y = box.y + box.height / 2;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - step * 0.95, y, { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up();
  await expect.poll(() => front(page)).toBe((start + 1) % 12); await expect(page.locator('.ab-viewer')).toBeHidden(); // turning by hand never opens a photo
  await page.keyboard.press('Tab'); await page.locator('.ab-photo').nth(5).focus(); await expect.poll(() => front(page)).toBe(5);
});

test('the wall drifts by itself until it is paused', async ({ page }) => {
  const at = () => page.locator('.ab-wall').evaluate((e) => e.style.transform);
  await page.waitForTimeout(3000); const a = await at(); await page.waitForTimeout(700); expect(await at()).not.toBe(a);
  await pause(page); await page.waitForTimeout(4000); const b = await at(); await page.waitForTimeout(500); expect(await at()).toBe(b);
});

test('photos open, move on, and return to their place on the wall', async ({ page }) => {
  await pause(page); await page.waitForTimeout(1500);
  const viewer = page.locator('.ab-viewer'), photo = (i) => page.locator('.ab-photo').nth(i), size = page.viewportSize(), centre = page.locator('.ab-room');
  await centre.click(); await expect(viewer).toBeVisible(); await expect(viewer).toContainText('1 of 12'); await rest(page);
  await page.getByRole('button', { name: 'Next photo', exact: true }).click(); await expect(viewer).toContainText('2 of 12');
  await page.keyboard.press('ArrowLeft'); await page.keyboard.press('ArrowLeft'); await expect(viewer).toContainText('12 of 12'); await rest(page);
  const frame = await page.locator('.ab-frame').boundingBox();
  expect(frame.x).toBeGreaterThanOrEqual(0); expect(frame.x + frame.width).toBeLessThanOrEqual(size.width); expect(frame.y).toBeGreaterThanOrEqual(0); expect(frame.y + frame.height).toBeLessThanOrEqual(size.height);
  // dragging sideways, as a finger would
  await page.mouse.move(size.width / 2, size.height / 2); await page.mouse.down(); await page.mouse.move(size.width / 2 - 130, size.height / 2, { steps: 6 }); await page.mouse.up(); await expect(viewer).toContainText('1 of 12'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); await expect(viewer).toContainText('3 of 12'); await rest(page);
  await page.keyboard.press('Escape'); await expect(viewer).toBeHidden(); await expect(photo(2)).toBeFocused(); expect(await front(page)).toBe(2); await expect(page.locator('.ab-photo[data-out]')).toHaveCount(0);
  await centre.click(); await expect(viewer).toBeVisible(); await page.goBack(); await expect(viewer).toBeHidden(); await expect(page).toHaveURL(/aboutus\.html$/);
  await centre.click(); await rest(page); await page.getByRole('button', { name: 'Close' }).click(); await expect(viewer).toBeHidden();
});

test('headline, wall and buttons never overlap, and fit the first screen of a laptop', async ({ page }) => {
  for (const [width, height] of [[1920, 1080], [1440, 810], [1366, 768], [1280, 720], [1024, 768], [861, 700], [820, 1180], [390, 844], [360, 640]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(80);
    const at = await page.evaluate(() => {
      const b = (q) => document.querySelector(q).getBoundingClientRect(), wide = document.documentElement.clientWidth, text = b('.ab-open > p').bottom, controls = b('.ab-controls').top;
      const photoAt = (y) => Array.from({ length: 60 }, (_, i) => document.elementFromPoint((i + 0.5) * wide / 60, y)).some((e) => e?.closest('.ab-photo'));
      return { overText: photoAt(text - 2), overControls: photoAt(Math.min(controls + 2, innerHeight - 1)) && controls < innerHeight, end: b('.ab-controls').bottom, spill: document.documentElement.scrollWidth - innerWidth };
    });
    const size = `${width}x${height}`; expect(at.overText, size).toBe(false); expect(at.overControls, size).toBe(false); expect(at.spill, size).toBeLessThanOrEqual(0); if (width > 1000) expect(at.end, size).toBeLessThanOrEqual(height);
  }
});

test('everything is readable without scripts', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage(); await page.goto('/aboutus.html');
  for (const q of ['.ab-open h1', '.ab-text p', '.ab-credentials li', '.ab-values p', '.ab-leaders h3']) for (const el of await page.locator(q).all()) { await expect(el).toBeVisible(); await expect(el).toHaveCSS('opacity', '1'); }
  await expect(page.locator('.ab-photo').first()).toHaveAttribute('href', /\.webp$/);
  expect(await page.locator('.ab-photo').evaluateAll((els) => els.every((e) => getComputedStyle(e).transform === 'none'))).toBe(true);
});

for (const reducedMotion of ['no-preference', 'reduce']) test(`accessible, on the page and in the viewer (motion: ${reducedMotion})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion }); await page.reload({ waitUntil: 'networkidle' }); if (reducedMotion === 'no-preference') await pause(page);
  await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.setAttribute('data-seen', '')));
  // check the text as it is read, not halfway through easing in
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-reveal]')].every((e) => getComputedStyle(e).opacity === '1'))).toBe(true); await page.waitForTimeout(1200);
  const issues = async () => (await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`);
  expect(await issues()).toEqual([]);
  await page.locator('.ab-room').click(); await rest(page); expect(await issues()).toEqual([]);
});

test('the photos pour out of the word Gallery, and scrolling draws them back into it', async ({ page }) => {
  const room = page.locator('.ab-room'), poured = (yes) => (yes ? expect(room).toHaveAttribute('data-poured', '') : expect(room).not.toHaveAttribute('data-poured', ''));
  /** How much of the drawing holds photo rather than nothing. */
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const c = document.querySelector('.ab-genie'), t = document.createElement('canvas'); t.width = 64; t.height = 32; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 64, 32); const d = g.getImageData(0, 0, 64, 32).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 40; done(n / 2048); })));
  await page.waitForTimeout(3200); await poured(false); await expect(page.locator('.ab-photo').first()).toHaveCSS('opacity', '1');
  const scroll = async (to) => { await page.evaluate((top) => scrollTo({ top, behavior: 'instant' }), to); await page.waitForTimeout(700); };
  await scroll(200); await poured(true); const half = await drawn();
  await scroll(330); const most = await drawn(); expect(half).toBeGreaterThan(0.15); expect(most).toBeLessThan(half);
  await scroll(0); await poured(false); await expect(page.locator('.ab-photo').first()).toHaveCSS('opacity', '1');
  // still so after a photo was opened and closed by keyboard, and a photo reached by keyboard is never hidden
  await room.click(); await rest(page); await page.keyboard.press('Escape'); await expect(page.locator('.ab-viewer')).toBeHidden(); await scroll(260); await poured(true);
  await page.locator('.ab-text .btn').focus(); await scroll(500); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(1300);
  if (await page.evaluate(() => !!document.activeElement.closest('.ab-photo'))) await poured(false);
  await scroll(0); await page.reload({ waitUntil: 'networkidle' }); await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'networkidle' }); await scroll(200); await poured(false); // still for those who ask for less motion
});

test('the menu grows out of the spot that opened it', async ({ page, isMobile }) => {
  const origin = (q) => page.locator(q).evaluate((e) => [e.style.getPropertyValue('--ox'), e.style.getPropertyValue('--oy')].map(parseFloat).map((v, i) => v + (i ? e.offsetTop + e.offsetParent.getBoundingClientRect().top : e.offsetLeft + e.offsetParent.getBoundingClientRect().left)));
  const near = (a, b) => { expect(Math.abs(a[0] - b[0])).toBeLessThan(2); expect(Math.abs(a[1] - b[1])).toBeLessThan(2); };
  if (isMobile) {
    const button = page.locator('.menu-btn'), b = await button.boundingBox(); await button.tap(); await expect(page.getByRole('link', { name: 'Contact Us' }).first()).toBeVisible(); near(await origin('.nav'), [b.x + b.width / 2, b.y + b.height / 2]);
    await button.tap(); await expect(page.locator('.nav')).toBeHidden(); return;
  }
  const item = await page.locator('.nav-item').boundingBox(), menu = page.locator('#services-menu');
  for (const along of [0.15, 0.8]) {
    const spot = [Math.round(item.x + item.width * along), Math.round(item.y + item.height / 2)];
    await page.mouse.move(...spot); await expect(menu).toBeVisible(); near(await origin('#services-menu'), spot);
    await page.waitForTimeout(550); const box = await menu.boundingBox(); expect(Math.round(box.width)).toBe(580); await page.mouse.move(300, 700); await expect(menu).toBeHidden();
  }
  const arrow = page.getByRole('button', { name: 'Show all six services' }), a = await arrow.boundingBox(); await arrow.focus(); await page.keyboard.press('Enter'); await expect(menu).toBeVisible(); near(await origin('#services-menu'), [a.x + a.width / 2, a.y + a.height / 2]);
});
