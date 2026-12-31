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
/** Scrolls to the gallery: `part` is how far down the screen its top stands. */
const gallery = async (page, part = 0.05, wait = 1500) => { await page.evaluate((f) => scrollTo({ top: document.querySelector('.ab-gallery').getBoundingClientRect().top + scrollY - innerHeight * f, behavior: 'instant' }), part); await page.waitForTimeout(wait); };
/** Which column of photos stands in front, nearest the middle of the screen. */
const front = (page) => page.evaluate(() => { const far = (p) => { const r = p.getBoundingClientRect(); return r.width ? Math.abs(r.left + r.width / 2 - document.documentElement.clientWidth / 2) : 1e9; }; return [...document.querySelectorAll('.ab-col')].map((p, i) => [far(p), i]).sort((a, b) => a[0] - b[0])[0][1]; });
const pause = (page) => page.getByRole('button', { name: 'Pause animations' }).click();
const poured = (page, yes) => (yes ? expect(page.locator('.ab-room')).toHaveAttribute('data-poured', '') : expect(page.locator('.ab-room')).not.toHaveAttribute('data-poured', ''));

test('everything said on the original page is still here, in the original order, with all people, photos and logos', async ({ page }) => {
  for (const text of ['incorporated as a limited liability company on 10th July 2007', 'serving the industry for over 20 years', 'With us, you are never alone!', 'Insurance Regulatory Commission of Sri Lanka', 'Sri Lanka Insurance Brokers Association', 'National Chamber of Commerce of Sri Lanka', '20 years of excellence',
    'driven by the integrity, teamwork, dedication and innovation of GIBS people', 'fulfill their wants and needs at the right price', 'We are there to safeguard your interest', 'Our leadership is composed of dedicated, experienced professionals', 'over 32 years of experience', 'President of the association from 2019 – 2021', 'Fellow Member of the Chartered Institute of Marketing', 'arranging re-insurance facilities',
    'Mr. Nalin Dharmasinghe', 'Chairman / Managing Director', 'Mr. Lalith Dharmasinghe', 'Mrs. Pavithra Colombage', 'Dr. Wasantha Warnasuriya', 'Chief Executive Officer', '© 2027']) await expect(page.locator('body')).toContainText(text);
  await expect(page.getByRole('heading', { level: 1, name: 'Your Trusted Partner in Protection' })).toBeVisible();
  expect(await page.locator('main h2, .ab-facts h3').allTextContents()).toEqual(['About GIBS', 'Our Credentials', 'Our Vision', 'Our Mission', 'Our Commitment', 'Meet the Team', 'Gallery']);
  await expect(page.locator('main > section').last()).toHaveClass(/ab-gallery/); // the gallery comes last
  await expect(page.locator('.ab-col img[data-photo]')).toHaveCount(12); await expect(page.locator('.ab-team .ab-portrait img')).toHaveCount(4); await expect(page.locator('.ab-facts li img')).toHaveCount(3);
  await page.evaluate(() => document.querySelectorAll('main img').forEach((i) => { i.loading = 'eager'; }));
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('main img')].filter((i) => !i.naturalWidth).length)).toBe(0);
});

test('the gallery photos are the originals, pixel for pixel, and no larger on screen than on the original page', async ({ page }) => {
  await gallery(page); const sharp = require('sharp'), fs = require('fs');
  const sent = await page.locator('.ab-col img[data-photo]').evaluateAll((els) => els.map((e) => ({ src: e.src, w: e.naturalWidth, h: e.naturalHeight, shown: e.offsetWidth })));
  const originals = await Promise.all(fs.readdirSync('Assets').filter((f) => /^gallery_\d+\.png$/.test(f)).map((f) => sharp(`Assets/${f}`).removeAlpha().raw().toBuffer()));
  for (const photo of sent) {
    const pixels = await sharp(await (await page.request.get(photo.src)).body()).removeAlpha().raw().toBuffer();
    expect(originals.some((o) => o.equals(pixels)), photo.src).toBe(true); expect(photo.shown).toBeLessThanOrEqual(300);
  }
  expect(new Set(sent.map((p) => p.src)).size).toBe(12);
});

test('paragraphs all share one size, and titles of one rank share theirs', async ({ page }) => {
  const sizes = (q) => page.locator(q).evaluateAll((els) => [...new Set(els.map((e) => getComputedStyle(e).fontSize))]);
  expect(await sizes('.ab-story p, .ab-facts p:not(.ab-years), .ab-facts li, .ab-values p, .ab-sub, .ab-bio p, .ab-role')).toHaveLength(1);
  expect(await sizes('.ab-story h2, .ab-years, .ab-team > h2, .ab-gallery > h2')).toHaveLength(1); expect(await sizes('.ab-values h2, .ab-facts h3, .ab-team h3')).toHaveLength(1);
});

test('the wall turns by button and by hand, and never runs out', async ({ page }) => {
  await gallery(page); await pause(page); const next = page.getByRole('button', { name: 'Turn to the next photos' });
  await next.click(); await page.waitForTimeout(900); const start = await front(page);
  await next.click(); await expect.poll(() => front(page)).toBe((start + 1) % 12);
  for (let i = 0; i < 12; i++) { await next.click(); await page.waitForTimeout(60); } await expect.poll(() => front(page), { timeout: 8000 }).toBe((start + 1) % 12);
  await page.getByRole('button', { name: 'Turn to the previous photos' }).click(); await expect.poll(() => front(page)).toBe(start); await page.waitForTimeout(800);
  const box = await page.locator('.ab-room').boundingBox(), step = await page.evaluate(() => document.querySelector('.ab-col:not([data-away])').offsetWidth * 1.058), x = page.viewportSize().width / 2 + 60, y = box.y + box.height * 0.3;
  await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x - step * 0.95, y, { steps: 8 }); await page.waitForTimeout(150); await page.mouse.up();
  await expect.poll(() => front(page)).toBe((start + 1) % 12); await page.waitForTimeout(800);
  await page.mouse.click(page.viewportSize().width / 2 + step * 0.75, y); await expect.poll(() => front(page)).toBe((start + 2) % 12); // a photo that is pressed comes to the front
  // whichever way it stands, the wall fills the screen from edge to edge
  const width = page.viewportSize().width; expect(await page.evaluate(({ y, width }) => [0.04, 0.96].map((f) => !!document.elementFromPoint(width * f, y)?.closest('.ab-gallery')), { y, width })).toEqual([true, true]);
  expect(await page.locator('.ab-col:not([data-away])').evaluateAll((els) => { const r = els.map((e) => e.getBoundingClientRect()); return Math.min(...r.map((b) => b.left)) <= 0 && Math.max(...r.map((b) => b.right)) >= document.documentElement.clientWidth; })).toBe(true);
});

test('the wall drifts by itself until it is paused', async ({ page }) => {
  const at = () => page.locator('.ab-wall').evaluate((e) => e.style.transform);
  await gallery(page, 0.05, 4300); const a = await at(); await page.waitForTimeout(700); expect(await at()).not.toBe(a);
  await pause(page); await page.mouse.move(5, 5); await page.waitForTimeout(3500); const b = await at(); await page.waitForTimeout(500); expect(await at()).toBe(b);
});

test('the page opens at the GIBS desk, and its words are there at once, dark on a light wall', async ({ page }) => {
  const seen = await page.evaluate(() => { const b = (q) => document.querySelector(q).getBoundingClientRect(); return { sign: b('.ab-sign').bottom, title: b('.ab-hero h1').bottom, top: b('.ab-sign').top, middle: b('.ab-sign').left + b('.ab-sign').width / 2 - b('.ab-hero').left - b('.ab-hero').width / 2 }; });
  expect(seen.sign).toBeLessThan(page.viewportSize().height); expect(seen.top).toBeGreaterThan(seen.title); expect(Math.abs(seen.middle)).toBeLessThan(2);
  // nothing that is to be read waits for an animation, however fast the visitor scrolls
  const words = await page.locator('.ab-story > *, .ab-facts > *, .ab-facts li, .ab-values article, .ab-team h2, .ab-sub, .ab-bio, .ab-leaders li > div:last-child, #gallery').evaluateAll((els) => els.map((e) => { const s = getComputedStyle(e); return `${s.opacity} ${s.transform}`; }));
  expect(words.length).toBeGreaterThan(15); expect(new Set(words)).toEqual(new Set(['1 none']));
});

test('the sun comes into each room as it is reached', async ({ page }) => {
  const now = (q) => page.locator(q).evaluateAll((els) => els.map((e) => { const s = getComputedStyle(e); return `${s.opacity} ${s.transform}`; })), done = '1 none';
  expect((await now('.ab-team .ab-shade')).map((s) => s[0])).toEqual(['1']);
  for (const q of ['.ab-hero .ab-scene', '.ab-chairman', '.ab-leaders li', '.ab-team .ab-scene', '.ab-gallery .ab-scene']) for (const el of await page.locator(q).all()) { await el.evaluate((e) => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(700); }
  await expect.poll(async () => [...new Set(await now('.ab-portrait'))], { timeout: 6000 }).toEqual([done]); await expect.poll(async () => (await now('.ab-shade:visible')).filter((s) => s[0] !== '0')).toEqual([]);
});

test('the rooms have depth: they answer the pointer and the scroll', async ({ page, isMobile }) => {
  // the test machine has no graphics chip, so time is told to it as a chip would keep it; otherwise the page rightly falls back to plain pictures
  await page.addInitScript(() => { const next = requestAnimationFrame.bind(window); let t = performance.now(); window.requestAnimationFrame = (f) => next(() => f((t += 16.6))); });
  await page.reload({ waitUntil: 'networkidle' }); const hero = page.locator('.ab-hero .ab-scene'), sign = () => page.locator('.ab-sign').evaluate((e) => (e.style.translate || '0px 0px').split(' ').map(parseFloat));
  await expect(hero).toHaveAttribute('data-deep', '', { timeout: 12000 }); await expect(hero.locator('canvas')).toBeVisible(); await expect(hero.locator('> img').first()).toBeHidden();
  if (isMobile) { const before = (await sign())[1]; await page.evaluate(() => scrollBy({ top: 200, behavior: 'instant' })); await expect.poll(async () => Math.abs((await sign())[1] - before)).toBeGreaterThan(0.05); return; }
  await page.mouse.move(5, 500); await expect.poll(async () => (await sign())[0]).toBeGreaterThan(0.4); await page.mouse.move(1275, 500); await expect.poll(async () => (await sign())[0]).toBeLessThan(-0.4);
});

test('vision, mission and commitment each have their own part of the coast', async ({ page, isMobile }) => {
  const words = page.locator('.ab-trio article'), coast = page.locator('.ab-coast'), chosen = () => words.evaluateAll((all) => all.map((w) => w.hasAttribute('data-on')).indexOf(true));
  await page.evaluate(() => { window.live = 0; new MutationObserver((all) => all.forEach((m) => { live += m.addedNodes.length; })).observe(document.querySelector('.ab-coast'), { childList: true }); });
  if (isMobile) {
    const seen = [];
    for (const i of [0, 1, 2]) {
      await words.nth(i).evaluate((w) => { const r = w.getBoundingClientRect(); scrollTo({ top: r.top + r.height / 2 + scrollY - document.querySelector('.ab-coast').offsetHeight - 62 - innerHeight * 0.2, behavior: 'instant' }); });
      await expect.poll(chosen).toBe(i); const box = await coast.boundingBox(); expect(box.x).toBe(0); expect(box.width).toBe(page.viewportSize().width); if (i) expect(Math.abs(box.y - 62)).toBeLessThan(2); // it stays right under the menu
      expect((await words.nth(i).locator('h2').boundingBox()).y).toBeGreaterThan(box.y + box.height); // and never covers the title that is being read
      seen.push(parseFloat(await coast.locator('img').evaluate((img) => getComputedStyle(img).objectPosition)));
    }
    expect(seen[0]).toBeLessThan(15); expect(seen[1]).toBeGreaterThan(40); expect(seen[1]).toBeLessThan(65); expect(seen[2]).toBeGreaterThan(90);
  } else {
    await coast.evaluate((c) => scrollTo({ top: c.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' })); const box = await coast.boundingBox();
    for (const [i, at] of [[0, 0.187], [1, 0.54], [2, 0.79]]) { // the lighthouse, the mast and the blue sail each stand above their own words
      const w = await words.nth(i).boundingBox(), x = box.x + box.width * at; expect(x).toBeGreaterThan(w.x); expect(x).toBeLessThan(w.x + w.width); expect(w.y).toBeGreaterThan(box.y + box.height - 1);
      await words.nth(i).hover(); await expect.poll(chosen).toBe(i); await page.mouse.move(box.x + box.width / 2, box.y - 6); await expect.poll(chosen).toBe(-1); await page.mouse.move(x, box.y + box.height / 2, { steps: 2 }); await expect.poll(chosen).toBe(i);
    }
  }
  await expect.poll(() => page.evaluate(() => window.live), { timeout: 12000 }).toBeGreaterThan(0); // and it came alive
});

test('the rooms are plain pictures for those who ask for less motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'networkidle' }); await page.waitForTimeout(1200);
  await page.locator('.ab-coast').scrollIntoViewIfNeeded(); await page.waitForTimeout(600); await expect(page.locator('.ab-depth, .ab-live')).toHaveCount(0); await expect(page.locator('.ab-hero .ab-scene > img').first()).toBeVisible();
});

test('every page speaks in the same sizes: titles, section titles, headings and text', async ({ page, isMobile }) => {
  const roles = { title: 'h1 .line, .street h1, .ab-hero h1, .ct-words h1', section: 'form h2, .ct-office h2, .services-intro h2, .partners h2, .statement h2, .ab-floor > .wrap > h2, .ab-story h2, .ab-gallery > h2, .stop h3, .panel h2' + (isMobile ? ', .plate-title' : ''), sub: '.kicker, .trust h2, .ab-floor h3, .ab-values h2', text: '.ct-words > p, .ct-office address, .lede, .street p, .statement p, .ab-hero p, .ab-story p, .ab-values p, .ab-bio p' };
  const sizes = {}, colours = {};
  for (const name of ['index', 'services', 'aboutus', 'contact']) {
    await page.goto(`/${name}.html`); const seen = await page.evaluate((r) => Object.entries(r).map(([role, q]) => [role, [...document.querySelectorAll(q)].map((e) => [getComputedStyle(e).fontSize, getComputedStyle(e).color, e.className])]), roles);
    for (const [role, list] of seen) { expect(list.length, `${role} on ${name}`).toBeGreaterThan(role === 'sub' && /services|contact/.test(name) ? -1 : 0); for (const [size, colour, kind] of list) { (sizes[role] ??= new Set()).add(size); if (role !== 'sub' && kind !== 'ab-role') (colours[role] ??= new Set()).add(colour); } }
  }
  for (const role of Object.keys(roles)) expect([...sizes[role]], role).toHaveLength(1);
  for (const role of Object.keys(colours)) expect([...colours[role]], role).toHaveLength(1);
});

test('the photos pour out of the word Gallery as it is reached, and go back into it on the way up', async ({ page }) => {
  /** How much of the drawing holds photo rather than nothing. */
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => { const c = document.querySelector('.ab-genie'), t = document.createElement('canvas'); t.width = 64; t.height = 32; const g = t.getContext('2d'); g.drawImage(c, 0, 0, 64, 32); const d = g.getImageData(0, 0, 64, 32).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 40; done(n / 2048); })));
  await gallery(page, 0.72); await poured(page, true); const little = await drawn();
  await gallery(page, 0.5, 800); await poured(page, true); const more = await drawn(); expect(more).toBeGreaterThan(little + 0.05);
  await gallery(page, 0.05); await poured(page, false); await expect(page.locator('.ab-col img').first()).toHaveCSS('opacity', '1');
  await page.evaluate(() => scrollBy({ top: document.querySelector('.ab-room').getBoundingClientRect().bottom - innerHeight + 2, behavior: 'instant' })); await poured(page, false); // whole as soon as the whole wall can be seen
  await gallery(page, 0.5, 800); await poured(page, true); await page.evaluate(() => scrollTo({ top: 1e6, behavior: 'instant' })); await page.waitForTimeout(900); await poured(page, false); // complete at the end of the page
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'networkidle' }); await gallery(page, 0.5); await poured(page, false); await expect(page.locator('.ab-room')).toHaveCSS('opacity', '1'); // still for those who ask for less motion
});

test('on every screen the photos are whole when the wall stands in the middle, and nothing spills or overlaps', async ({ page }) => {
  for (const [width, height] of [[2560, 1440], [1920, 1080], [1366, 768], [1024, 768], [861, 700], [820, 1180], [390, 844], [360, 640]]) {
    await page.setViewportSize({ width, height }); await gallery(page, 0.02, 900); const size = `${width}x${height}`;
    await expect(page.locator('.ab-room'), size).not.toHaveAttribute('data-poured', '');
    const at = await page.evaluate(() => {
      const b = (q) => document.querySelector(q).getBoundingClientRect(), wide = document.documentElement.clientWidth;
      const photo = (y) => Array.from({ length: 41 }, (_, i) => 1 + (wide - 2) * i / 40).some((x) => document.elementFromPoint(x, y)?.closest('.ab-col')); // anywhere along this line
      return { title: photo(b('#gallery').bottom + 1), wall: photo((b('.ab-room').top + b('.ab-room').bottom) / 2 - 40), controls: photo(b('.ab-controls').top - 1), spill: document.documentElement.scrollWidth - innerWidth, clear: b('.ab-sign').top - b('.ab-hero p').bottom };
    });
    expect([at.title, at.wall, at.controls], size).toEqual([false, true, false]); expect(at.spill, size).toBeLessThanOrEqual(0); expect(at.clear, size).toBeGreaterThan(20);
  }
});

test('everything is readable without scripts', async ({ browser, baseURL }) => {
  const page = await (await browser.newContext({ javaScriptEnabled: false, baseURL })).newPage(); await page.goto('/aboutus.html');
  for (const q of ['.ab-hero h1', '.ab-story p', '.ab-facts li', '.ab-portrait', '.ab-values article', '.ab-chairman', '.ab-leaders li', '.ab-room']) for (const el of await page.locator(q).all()) { await expect(el).toBeVisible(); await expect(el).toHaveCSS('opacity', '1'); }
  expect(await page.locator('.ab-col').evaluateAll((els) => els.every((e) => getComputedStyle(e).transform === 'none'))).toBe(true);
});

for (const reducedMotion of ['no-preference', 'reduce']) test(`accessible (motion: ${reducedMotion})`, async ({ page }) => {
  await page.emulateMedia({ reducedMotion }); await page.reload({ waitUntil: 'networkidle' }); await gallery(page); if (reducedMotion === 'no-preference') await pause(page);
  await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((e) => e.setAttribute('data-seen', '')));
  // check the text as it is read, not halfway through easing in
  await expect.poll(() => page.evaluate(() => [...document.querySelectorAll('[data-reveal]')].every((e) => getComputedStyle(e).opacity === '1'))).toBe(true); await page.waitForTimeout(1200);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' | ')}`)).toEqual([]);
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
