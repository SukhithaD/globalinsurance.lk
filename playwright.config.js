const { defineConfig, devices } = require('@playwright/test');
const desktop = devices['Desktop Chrome'], mobile = devices['Pixel 7'];
const now = { testMatch: ['site.spec.js', 'home.spec.js'] }, next = { testMatch: ['new-home.spec.js', 'new-services.spec.js', 'new-about.spec.js', 'new-contact.spec.js'] };

// "current" is the live design, "new" is the rebuilt site (build it first: npm run build).
module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  projects: [
    { name: 'current desktop', ...now, use: { ...desktop, baseURL: 'http://127.0.0.1:4173' } },
    { name: 'current mobile', ...now, use: { ...mobile, baseURL: 'http://127.0.0.1:4173' } },
    { name: 'new desktop', ...next, use: { ...desktop, baseURL: 'http://localhost:4174' } },
    { name: 'new mobile', ...next, use: { ...mobile, baseURL: 'http://localhost:4174' } },
    { name: 'live preview', testMatch: 'dev-preview.spec.js', use: { ...desktop, baseURL: 'http://localhost:4175' } },
  ],
  webServer: [
    { command: 'node tests/static-server.js', url: 'http://127.0.0.1:4173/index.html', reuseExistingServer: true },
    { command: 'npm run preview:new', url: 'http://localhost:4174/', reuseExistingServer: true },
    { command: 'node node_modules/astro/bin/astro.mjs dev --port 4175', url: 'http://localhost:4175/', reuseExistingServer: true },
  ],
});
