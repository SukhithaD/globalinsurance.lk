const { defineConfig, devices } = require('@playwright/test');
const desktop = devices['Desktop Chrome'], mobile = devices['Pixel 7'];
const now = { testMatch: ['site.spec.js', 'home.spec.js'] }, next = { testMatch: ['new-home.spec.js', 'new-services.spec.js'] };

// "current" is the live design, "new" is the rebuilt site (build it first: npm run build).
module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  projects: [
    { name: 'current desktop', ...now, use: { ...desktop, baseURL: 'http://127.0.0.1:4173' } },
    { name: 'current mobile', ...now, use: { ...mobile, baseURL: 'http://127.0.0.1:4173' } },
    { name: 'new desktop', ...next, use: { ...desktop, baseURL: 'http://localhost:4174' } },
    { name: 'new mobile', ...next, use: { ...mobile, baseURL: 'http://localhost:4174' } },
  ],
  webServer: [
    { command: 'node tests/static-server.js', url: 'http://127.0.0.1:4173/index.html', reuseExistingServer: true },
    { command: 'npm run preview:new', url: 'http://localhost:4174/', reuseExistingServer: true },
  ],
});
