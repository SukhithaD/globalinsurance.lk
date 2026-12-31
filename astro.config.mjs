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
      // Astro's dev server refuses, to real browsers, any address that matches a file in this folder, and the live
      // site's pages are still here. So ask for a rebuilt page by its route, and mark an original page as wanted.
      server.httpServer?.prependListener('request', (req) => {
        const [, page, rest = ''] = req.url.match(/^\/(services|aboutus|contact|index)\.html(\?.*)?$/) ?? [];
        if (!page) return;
        if (page === 'index') req.url = `/${rest}`;
        else req.url = fs.existsSync(`src/pages/${page}.astro`) ? `/${page}${rest}` : `/${page}.html?original`;
      });
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        const name = decodeURIComponent(url.pathname).slice(1);
        const isOld = (!url.search || url.search === '?original') && !name.includes('..') && oldFiles().some((f) => name === f || name.startsWith(`${f}/`));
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
