import { defineConfig } from 'astro/config';
import preact from '@astrojs/preact';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';

// Pages that haven't been rebuilt yet are still served from the original files,
// so every link works while the new site is being built.
// Checked each time, so adding a rebuilt page never needs a change here (or a restart of the preview).
const oldFiles = () => [...['services', 'aboutus', 'contact'].filter((p) => !fs.existsSync(`src/pages/${p}.astro`)).map((p) => `${p}.html`), 'styles.css', 'script.js', 'Assets'];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.woff2': 'font/woff2' };
const oldPages = {
  name: 'old-pages',
  hooks: {
    'astro:server:setup': ({ server }) => {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        const name = decodeURIComponent(url.pathname).slice(1);
        const isOld = !url.search && !name.includes('..') && oldFiles().some((f) => name === f || name.startsWith(`${f}/`));
        const file = path.resolve(name);
        if (!isOld || !fs.existsSync(file) || !fs.statSync(file).isFile()) return next();
        res.setHeader('Content-Type', TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream');
        fs.createReadStream(file).pipe(res);
      });
    },
    'astro:build:done': ({ dir }) => {
      for (const f of oldFiles()) fs.cpSync(f, new URL(f, dir), { recursive: true });
    },
  },
};

export default defineConfig({
  site: 'https://globalinsurance.lk',
  build: { format: 'file' },
  devToolbar: { enabled: false },
  integrations: [preact({ compat: true }), oldPages],
  vite: { build: { assetsInlineLimit: 0 }, plugins: [tailwindcss()] },
});
