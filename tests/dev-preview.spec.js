// What `npm run dev:new` shows in a real browser. The other tests use the finished build, which behaves differently.
const { test, expect } = require('@playwright/test');

test('every page opens in the live preview, directly and by clicking', async ({ page }) => {
  for (const [address, title] of [['/', /GIBS/], ['/index.html', /GIBS/], ['/services.html', /Insurance Services/], ['/aboutus.html', /GIBS/], ['/contact.html', /GIBS/]]) {
    const response = await page.goto(address);
    expect(response.status(), address).toBe(200); await expect(page).toHaveTitle(title);
    expect(await page.locator('header').count(), address).toBe(1);
  }
  await page.goto('/'); await page.locator('.hero .btn').click();
  await expect(page).toHaveURL(/services\.html$/); await expect(page).toHaveTitle(/Insurance Services/);
  await page.goto('/'); await page.locator('.place[href$="#property"]').click();
  await expect(page.locator('[data-service="property"]')).toBeVisible();
  await page.locator('[data-service="property"] .btn').click(); await expect(page).toHaveURL(/contact\.html\?service=property#contact-form$/); await expect(page.locator('form')).toBeVisible();
});
