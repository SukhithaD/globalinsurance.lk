const { test, expect } = require('@playwright/test');
const { AxeBuilder } = require('@axe-core/playwright');
const pages = require('../src/pages').map((p) => p.file);
const { formEndpoint } = require('../src/site');

for (const page of pages) {
  test(`${page}: files, links, layout and accessibility`, async ({ page: tab, baseURL }) => {
    const problems = [];
    tab.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
    tab.on('console', (m) => { if (m.type() === 'error') problems.push(`console: ${m.text()}`); });
    tab.on('request', (r) => { if (!r.url().startsWith(baseURL) && !r.url().startsWith('data:')) problems.push(`outside request: ${r.url()}`); });
    tab.on('response', (r) => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
    await tab.emulateMedia({ reducedMotion: 'reduce' });
    await tab.goto(`/${page}`);
    await expect(tab.locator('h1')).toHaveCount(1);
    const { hrefs, images, wide } = await tab.evaluate(async () => {
      for (const i of document.images) i.loading = 'eager';
      const images = [];
      await Promise.all([...document.images].map((i) => i.decode().catch(() => images.push(i.src))));
      return { images, wide: document.documentElement.scrollWidth - innerWidth, hrefs: [...new Set([...document.querySelectorAll('a')].map((a) => a.href))] };
    });
    if (images.length) problems.push(`broken images: ${images}`);
    if (wide > 0) problems.push(`page is ${wide}px too wide`);
    for (const href of hrefs.filter((h) => h.startsWith(baseURL))) {
      const res = await tab.request.get(href), id = new URL(href).hash.slice(1);
      if (res.status() !== 200) problems.push(`broken link: ${href}`);
      else if (id && !(await res.text()).includes(`id="${id}"`)) problems.push(`link to missing section: ${href}`);
    }
    const axe = await new AxeBuilder({ page: tab }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa']).analyze();
    problems.push(...axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(', ')}`));
    expect(problems).toEqual([]);
  });
}

test('quote link opens the form with the product chosen', async ({ page }) => {
  await page.goto('/motor-insurance.html');
  await page.locator('.page-head').getByRole('link', { name: 'Get a quote' }).click();
  await expect(page).toHaveURL(/product=motor#enquiry/);
  await expect(page.getByLabel('What is it about?')).toHaveValue('motor');
  await expect(page.locator('#enquiry')).toBeInViewport();
});

test('form explains missing details and keeps personal data out of the page address', async ({ page }) => {
  await page.goto('/contact.html');
  const send = page.locator('.enquiry [type=submit]');
  await send.click();
  await expect(page.getByText('Enter your name.')).toBeVisible();
  await expect(page.getByLabel('Name')).toBeFocused();
  await page.getByLabel('Name').fill('Test Person');
  await page.getByLabel('Email').fill('test@example.com');
  await page.getByLabel('Message').fill('Please quote for a van.');
  test.skip(!!formEndpoint, 'a form service is set up: do not send test enquiries');
  await send.click();
  await expect(page.getByRole('status')).toContainText('Press send there');
  expect(page.url()).not.toContain('Test');
});

test('form service: success, then failure keeps the text', async ({ page }) => {
  let ok = true, sent;
  await page.route('**/fake-form', (r) => { sent = r.request().postDataJSON(); return r.fulfill({ status: ok ? 200 : 500, body: '{}' }); });
  await page.goto('/contact.html');
  await page.locator('.enquiry').evaluate((f) => { f.action = '/fake-form'; f.setAttribute('data-endpoint', ''); });
  const fill = async () => {
    await page.getByLabel('Name').fill('Test Person');
    await page.getByLabel('Email').fill('test@example.com');
    await page.getByLabel('Message').fill('Hello');
    await page.locator('.enquiry [type=submit]').click();
  };
  await fill();
  await expect(page.getByRole('status')).toContainText('has been sent');
  expect(sent).toMatchObject({ name: 'Test Person', message: 'Hello' });
  ok = false;
  await fill();
  await expect(page.getByRole('status')).toContainText('was not sent');
  await expect(page.getByLabel('Message')).toHaveValue('Hello');
});

test('menu and product list work by keyboard', async ({ page, isMobile }) => {
  await page.goto('/index.html');
  if (isMobile) {
    const menu = page.getByRole('button', { name: 'Menu' });
    await expect(page.locator('.nav')).toBeHidden();
    await menu.press('Enter');
    await expect(page.locator('.nav')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.nav')).toBeHidden();
    await expect(menu).toBeFocused();
  }
  await page.locator('summary', { hasText: 'Engineering' }).press('Enter');
  await expect(page.getByRole('link', { name: 'See engineering insurance', exact: true }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: 'See motor insurance' })).toBeHidden();
});
