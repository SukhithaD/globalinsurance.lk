const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
let problems, asked;
test.beforeEach(async ({ page }) => {
  problems = []; asked = []; page.on('pageerror', (e) => { if (!/Transition was aborted|opt-in disabled/.test(e.message)) problems.push(String(e)); });
  await page.route('https://api.web3forms.com/**', (r) => r.abort()); // nothing is ever really sent from here
  await page.route('https://www.google.com/**', (r) => { asked.push(r.request().url()); r.fulfill({ contentType: 'text/html', body: '<title>map</title><body style="margin:0;background:#cfe3d0"><h1>Google</h1></body>' }); });
  await page.goto('/contact.html', { waitUntil: 'networkidle' });
});
test.afterEach(() => expect(problems).toEqual([]));
const fill = async (page) => { await page.getByLabel('Name', { exact: true }).fill('Nimal Perera'); await page.getByLabel('Email', { exact: true }).fill('nimal@example.com'); await page.getByLabel('Phone Number').fill('+94 71 234 5678'); await page.getByLabel('Message').fill('I need cover for two vans.'); };
const submit = (page) => page.getByRole('button', { name: 'Submit' }).click();
const withKey = (page) => page.locator('.ct-card form').evaluate((f) => { f.dataset.key = 'test-key'; });

test('everything from the original page is here, and every way to reach the office works', async ({ page }) => {
  for (const text of ['Feel free to reach out to us in case of queries or doubts. We would be more than happy to help you.', 'We are here to help you.', '+94 77 731 5844', 'nalin@globalinsurance.lk', '89 1/1, Cotta Road, Colombo 08,', '© 2027']) await expect(page.locator('body')).toContainText(text);
  await expect(page.getByRole('heading', { level: 1, name: 'Reach Out to Us' })).toBeVisible(); await expect(page.getByRole('heading', { name: 'Registered Office' })).toBeVisible();
  const ways = page.locator('.ct-ways a'); expect(await ways.evaluateAll((a) => a.map((x) => x.getAttribute('href')))).toEqual(['tel:+94777315844', 'https://wa.me/94777315844', 'mailto:nalin@globalinsurance.lk', '#office']);
  await expect(page.getByRole('link', { name: 'Open in Google Maps' })).toHaveAttribute('href', /google\.com\/maps/);
  await ways.last().click(); await expect(page.getByRole('link', { name: 'Open in Google Maps' })).toBeInViewport({ ratio: 1 }); await expect(page.locator('.ct-place')).toHaveAttribute('data-here', '', { timeout: 15000 });
});

test('an enquiry is sent with everything in it, and the visitor is told so', async ({ page }) => {
  let sent; await page.route('https://api.web3forms.com/submit', (r) => { sent = r.request().postDataJSON(); r.fulfill({ json: { success: true, message: 'Email sent successfully!' } }); }); await withKey(page);
  await fill(page); await page.getByRole('radio', { name: 'Motor' }).check({ force: true }); await submit(page);
  await expect(page.getByRole('heading', { name: 'Thank you, Nimal' })).toBeVisible(); await expect(page.locator('.ct-done')).toContainText('nimal@example.com'); await expect(page.locator('.ct-done')).toBeInViewport();
  expect(sent).toEqual({ access_key: 'test-key', from_name: 'GIBS website', subject: 'Enquiry from Nimal Perera: Motor Insurance', replyto: 'nimal@example.com', name: 'Nimal Perera', email: 'nimal@example.com', phone: '+94 71 234 5678', message: 'I need cover for two vans.', service: 'Motor Insurance' });
  await page.getByRole('button', { name: 'Write another message' }).click(); await expect(page.getByLabel('Name', { exact: true })).toBeFocused(); await expect(page.getByLabel('Message')).toHaveValue('');
});

test('the page carries its own key, so enquiries really go out, also without scripts', async ({ page }) => {
  let sent; await page.route('https://api.web3forms.com/submit', (r) => { sent = r.request().postDataJSON(); r.fulfill({ json: { success: true } }); });
  const form = page.locator('.ct-card form'); await expect(form).toHaveAttribute('action', 'https://api.web3forms.com/submit'); const key = await form.locator('[name="access_key"]').getAttribute('value'); expect(key).toMatch(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
  await fill(page); await submit(page); await expect(page.getByRole('heading', { name: 'Thank you, Nimal' })).toBeVisible(); expect(sent.access_key).toBe(key);
});

test('when sending fails nothing is lost, there are two other ways, and trying again works', async ({ page }) => {
  let tries = 0; await page.route('https://api.web3forms.com/submit', (r) => (tries++ ? r.fulfill({ json: { success: true } }) : r.fulfill({ status: 500, json: { success: false } }))); await withKey(page); await fill(page); await submit(page);
  const alert = page.getByRole('alert'); await expect(alert).toContainText('could not be sent'); await expect(page.getByLabel('Message')).toHaveValue('I need cover for two vans.');
  expect(decodeURIComponent(await alert.getByRole('link', { name: 'by email' }).getAttribute('href'))).toContain('I need cover for two vans.'); expect(decodeURIComponent(await alert.getByRole('link', { name: 'on WhatsApp' }).getAttribute('href'))).toMatch(/^https:\/\/wa\.me\/94777315844\?text=I need cover/);
  await submit(page); await expect(page.getByRole('heading', { name: 'Thank you, Nimal' })).toBeVisible();
});

test('mistakes are explained next to the field, and nothing is sent until they are put right', async ({ page }) => {
  let sent = 0; await page.route('https://api.web3forms.com/submit', (r) => { sent++; r.fulfill({ json: { success: true } }); }); await withKey(page);
  await submit(page); await expect(page.getByLabel('Name', { exact: true })).toBeFocused(); for (const text of ['Please enter your name.', 'Please enter your email.', 'Please enter your phone number.', 'Please write your message.']) await expect(page.getByText(text)).toBeVisible();
  await fill(page); await expect(page.locator('[data-wrong]')).toHaveCount(0); await page.getByLabel('Email', { exact: true }).fill('nimal@'); await page.getByLabel('Phone Number').fill('123'); await submit(page);
  await expect(page.getByText('Please check this email address.')).toBeVisible(); await expect(page.getByText('Please check this phone number.')).toBeVisible(); await expect(page.getByLabel('Email', { exact: true })).toBeFocused(); expect(sent).toBe(0);
  await page.locator('.ct-trap').evaluate((x) => { x.checked = true; }); await fill(page); await submit(page); await page.waitForTimeout(300); expect(sent).toBe(0); // a robot
});

test('the service comes along from "Get a Quote", and a half-written enquiry survives a reload', async ({ page }) => {
  await page.goto('/services.html#engineering'); await expect(page.locator('.closeup')).toHaveAttribute('data-landed', ''); await page.locator('[data-service="engineering"] .btn').click();
  await expect(page).toHaveURL(/contact\.html\?service=engineering#contact-form$/); await expect(page.getByRole('radio', { name: 'Engineering' })).toBeChecked(); await expect(page.getByLabel('Name', { exact: true })).toBeInViewport();
  await page.locator('.ct-about label', { hasText: 'Engineering' }).click(); await expect(page.getByRole('radio', { checked: true })).toHaveCount(0); // chosen by mistake: press again
  await fill(page); await page.reload(); await expect(page.getByLabel('Message')).toHaveValue('I need cover for two vans.');
});

test('the office as a model, as a map and from the air, and Google is asked only when someone wants it', async ({ page }) => {
  await page.locator('.ct-place').scrollIntoViewIfNeeded(); const views = page.getByRole('group', { name: 'See the office on' }), on = page.locator('.ct-live iframe[data-on]'); await expect(views.getByRole('button', { name: 'Model' })).toHaveAttribute('aria-pressed', 'true'); expect(asked).toEqual([]);
  await views.getByRole('button', { name: 'Map' }).click(); await expect(on).toHaveCSS('opacity', '1'); await expect(on).toHaveAttribute('title', 'Google Maps: our office, Map'); expect(asked[0]).toMatch(/maps\/embed\?pb=.*0xbae7315ea98bd5df.*!5e0/);
  await views.getByRole('button', { name: 'Satellite' }).click(); await expect(on).toHaveAttribute('title', 'Google Maps: our office, Satellite'); await expect(on).toHaveCSS('opacity', '1'); expect(asked[1]).toMatch(/!5e1/);
  await views.getByRole('button', { name: 'Map' }).click(); await expect(on).toHaveAttribute('title', 'Google Maps: our office, Map'); expect(asked).toHaveLength(2); // each one stays ready
  await views.getByRole('button', { name: 'Model' }).click(); await expect(page.locator('.ct-live iframe').first()).toBeHidden(); await expect(page.locator('.ct-model')).toBeVisible();
});

test('without scripts, with less motion, and on every screen', async ({ browser, page, baseURL }) => {
  for (const [width, height] of [[320, 640], [390, 810], [820, 1100], [1280, 720], [1440, 810], [1920, 1000], [2560, 1300]]) {
    await page.setViewportSize({ width, height }); await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${width}`).toBeLessThanOrEqual(0); // once the phone menu has slid away
    const cut = await page.locator('.ct-about span, .ct-field label, .ct-office h2').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length); expect(cut, `${width}`).toBe(0);
  }
  await page.setViewportSize({ width: 1440, height: 810 }); await page.evaluate(() => scrollTo(0, 0)); await expect(page.getByRole('button', { name: 'Submit' })).toBeInViewport({ ratio: 1 }); // the whole form, without scrolling
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await expect(page.locator('.ct-place')).toHaveAttribute('data-here', '');
  const plain = await browser.newContext({ javaScriptEnabled: false, baseURL }), p = await plain.newPage(); await p.goto('/contact.html'); await expect(p.getByLabel('Message')).toBeVisible(); await expect(p.getByRole('button', { name: 'Submit' })).toBeVisible(); await plain.close();
});

test('accessibility, empty, with mistakes and after sending', async ({ page }) => {
  const clean = async (what) => { await page.waitForTimeout(1300); expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => `${what}: ${v.id} ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([]); };
  await clean('empty'); await submit(page); await clean('mistakes'); await page.route('https://api.web3forms.com/submit', (r) => r.fulfill({ json: { success: true } })); await withKey(page); await fill(page); await submit(page); await expect(page.locator('.ct-done')).toBeVisible(); await clean('sent');
});
