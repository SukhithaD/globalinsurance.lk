// Writes the HTML pages, sitemap.xml, robots.txt and island.js from src/.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
function build() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(path.join(root, 'src'))) delete require.cache[k];
  const { layout, site } = require('../src/layout'), pages = require('../src/pages');
  const write = (f, s) => fs.writeFileSync(path.join(root, f), s);
  for (const p of pages) write(p.file, layout(p));
  const listed = pages.filter((p) => !p.noindex).map((p) => `  <url><loc>${site.url}/${p.file === 'index.html' ? '' : p.file}</loc></url>`);
  write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${listed.join('\n')}\n</urlset>\n`);
  write('robots.txt', `User-agent: *\nDisallow: /src/\nDisallow: /tools/\nDisallow: /tests/\n\nSitemap: ${site.url}/sitemap.xml\n`);
  const map = JSON.stringify(require('../src/island.json'));
  write('island.js', fs.readFileSync(path.join(root, 'src/island.js'), 'utf8').replace('ISLAND_DATA', () => map));
  return pages.length;
}
module.exports = build;
if (require.main === module) console.log(`Built ${build()} pages.`);
