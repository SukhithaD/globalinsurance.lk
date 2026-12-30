const { test, expect } = require('@playwright/test');

for (const page of ['index.html', 'aboutus.html', 'services.html', 'contact.html']) {
  test(`${page} loads with no missing files or script errors`, async ({ page: tab, baseURL }) => {
    const problems = [];
    tab.on('pageerror', (e) => problems.push(`script error: ${e.message}`));
    tab.on('response', (r) => {
      if (r.url().startsWith(baseURL) && r.status() >= 400 && !r.url().endsWith('/favicon.ico')) problems.push(`${r.status()} ${r.url()}`);
    });
    // Third-party files (Tailwind CDN, Maps, stock photos) are left out so results don't depend on them.
    await tab.route((url) => url.origin !== baseURL, (route) => route.abort());
    await tab.goto(`/${page}`);
    await expect(tab.locator('.logo')).toBeVisible();
    for (const href of await tab.locator('a[href*=".html"]').evaluateAll((as) => [...new Set(as.map((a) => a.href))])) {
      if ((await tab.request.get(href)).status() !== 200) problems.push(`broken link: ${href}`);
    }
    expect(problems).toEqual([]);
  });
}
